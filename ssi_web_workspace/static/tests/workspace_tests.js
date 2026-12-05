odoo.define("ssi_web_workspace.workspace_tests", function (require) {
    "use strict";
    /* global QUnit*/

    const Workspace = require("ssi_web_workspace.Workspace");
    const testUtils = require("web.test_utils");

    const TILES = [
        {
            menu_id: 1,
            action_id: 2,
            root_menu_id: 3,
            name: "Tile",
            web_icon_data: false,
        },
    ];

    /**
     * Build one activity payload as returned by the server.
     *
     * @param {Number} id activity id
     * @param {String} state activity status
     * @returns {Object} the activity dict
     */
    function makeActivity(id, state) {
        return {
            id: id,
            activity_type: "To Do",
            summary: "Summary " + id,
            res_name: "Document " + id,
            res_model: "res.partner",
            res_id: 100 + id,
            date_deadline: "2026-12-0" + id,
            state: state,
        };
    }

    /**
     * Build the My Workspace screen with mocked server calls.
     *
     * @param {Object} params
     * @param {Array} params.tiles tiles returned by the server
     * @param {Array} params.activities activities returned by the server
     * @param {Array} params.calls collects the calls to the mocked methods
     * @param {Array} params.actions collects the intercepted actions
     * @returns {Promise} resolved with the parent and the widget
     */
    async function createWorkspace(params) {
        const state = {activities: params.activities};
        const parent = await testUtils.createParent({
            data: {},
            intercepts: {
                do_action: function (ev) {
                    params.actions.push(ev.data.action);
                },
            },
            mockRPC: function (route, args) {
                if (args.method === "get_workspace_tiles") {
                    return Promise.resolve(params.tiles);
                }
                if (args.method === "get_workspace_activities") {
                    params.calls.push({method: args.method, kwargs: args.kwargs});
                    return Promise.resolve(state.activities);
                }
                if (args.method === "action_done") {
                    params.calls.push({method: args.method, args: args.args});
                    state.activities = [];
                    return Promise.resolve(true);
                }
                return this._super.apply(this, arguments);
            },
        });
        const workspace = new Workspace(parent, {});
        await workspace.appendTo($("#qunit-fixture"));
        return {parent: parent, workspace: workspace};
    }

    QUnit.module("ssi_web_workspace", {}, function () {
        QUnit.test("the activity panel sits above the tiles", async function (assert) {
            assert.expect(3);
            const env = await createWorkspace({
                tiles: TILES,
                activities: [makeActivity(1, "overdue")],
                calls: [],
                actions: [],
            });
            const $root = env.workspace.$el;

            assert.strictEqual(
                $root.children().first().attr("class"),
                "o_ssi_workspace_activities",
                "the panel is the first child of the screen"
            );
            assert.strictEqual(
                $root.find(".o_ssi_workspace_tile").length,
                1,
                "the tile is still drawn"
            );
            assert.strictEqual(
                $root.find(".o_ssi_workspace_activity_row").length,
                1,
                "the activity is listed"
            );
            env.parent.destroy();
        });

        QUnit.test(
            "the panel and its empty message show without tiles",
            async function (assert) {
                assert.expect(3);
                const env = await createWorkspace({
                    tiles: [],
                    activities: [],
                    calls: [],
                    actions: [],
                });
                const $root = env.workspace.$el;

                assert.strictEqual(
                    $root.find(".o_ssi_workspace_activities").length,
                    1,
                    "the panel is drawn"
                );
                assert.strictEqual(
                    $root.find(".o_ssi_workspace_activity_empty").length,
                    1,
                    "the empty message is shown"
                );
                assert.strictEqual(
                    $root.find(".o_ssi_workspace_tile").length,
                    0,
                    "no tile is drawn"
                );
                env.parent.destroy();
            }
        );

        QUnit.test("the status badge follows the activity state", async function (
            assert
        ) {
            assert.expect(3);
            const env = await createWorkspace({
                tiles: TILES,
                activities: [
                    makeActivity(1, "overdue"),
                    makeActivity(2, "today"),
                    makeActivity(3, "planned"),
                ],
                calls: [],
                actions: [],
            });
            const $rows = env.workspace.$(".o_ssi_workspace_activity_row");

            assert.ok($rows.eq(0).find(".badge-danger").length, "overdue is red");
            assert.ok($rows.eq(1).find(".badge-warning").length, "today is yellow");
            assert.ok($rows.eq(2).find(".badge-success").length, "upcoming is green");
            env.parent.destroy();
        });

        QUnit.test("a filter button sends its key to the server", async function (
            assert
        ) {
            assert.expect(3);
            const calls = [];
            const env = await createWorkspace({
                tiles: TILES,
                activities: [makeActivity(1, "overdue")],
                calls: calls,
                actions: [],
            });

            await testUtils.dom.click(
                env.workspace.$(".o_ssi_workspace_activity_filter[data-filter=today]")
            );

            assert.strictEqual(calls.length, 2, "the list is fetched again");
            assert.strictEqual(
                calls[1].kwargs.state_filter,
                "today",
                "the chosen filter is sent"
            );
            assert.ok(
                env.workspace
                    .$(".o_ssi_workspace_activity_filter[data-filter=today]")
                    .hasClass("active"),
                "the chosen button is active"
            );
            env.parent.destroy();
        });

        QUnit.test("a row opens the form of its document", async function (assert) {
            assert.expect(3);
            const actions = [];
            const env = await createWorkspace({
                tiles: TILES,
                activities: [makeActivity(1, "overdue")],
                calls: [],
                actions: actions,
            });

            await testUtils.dom.click(env.workspace.$(".o_ssi_workspace_activity_row"));

            assert.strictEqual(actions.length, 1, "one action is opened");
            assert.strictEqual(actions[0].res_model, "res.partner", "model is sent");
            assert.strictEqual(actions[0].res_id, 101, "record id is sent");
            env.parent.destroy();
        });

        QUnit.test(
            "Mark as Done closes the activity and reloads the panel",
            async function (assert) {
                assert.expect(6);
                const calls = [];
                const actions = [];
                const env = await createWorkspace({
                    tiles: TILES,
                    activities: [makeActivity(1, "overdue")],
                    calls: calls,
                    actions: actions,
                });

                await testUtils.dom.click(
                    env.workspace.$(".o_ssi_workspace_activity_done")
                );

                const done = calls.filter((call) => call.method === "action_done");
                assert.strictEqual(done.length, 1, "action_done is called once");
                assert.deepEqual(done[0].args, [[1]], "with the id of the activity");
                assert.strictEqual(
                    calls[calls.length - 1].method,
                    "get_workspace_activities",
                    "the list is fetched again"
                );
                assert.strictEqual(
                    env.workspace.$(".o_ssi_workspace_activity_row").length,
                    0,
                    "the row is gone"
                );
                assert.strictEqual(actions.length, 0, "no form is opened");
                assert.strictEqual(
                    env.workspace.$(".o_ssi_workspace_tile").length,
                    1,
                    "the tile is kept after the panel is drawn again"
                );
                env.parent.destroy();
            }
        );
    });
});
