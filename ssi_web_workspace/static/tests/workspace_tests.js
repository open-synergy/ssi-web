odoo.define("ssi_web_workspace.workspace_tests", function (require) {
    "use strict";
    /* global QUnit*/

    const Workspace = require("ssi_web_workspace.Workspace");
    const testUtils = require("web.test_utils");

    const cpHelpers = testUtils.controlPanel;
    const USER_ID = 7;

    const TILES = [
        {
            menu_id: 1,
            action_id: 2,
            root_menu_id: 3,
            name: "Tile",
            web_icon_data: false,
        },
    ];

    const ACTIVITY_FIELDS = {
        res_name: {string: "Document Name", type: "char"},
        res_model: {string: "Model", type: "char"},
        res_id: {string: "Resource ID", type: "integer"},
        user_id: {
            string: "Assigned to",
            type: "many2one",
            relation: "res.users",
        },
        date_deadline: {string: "Due Date", type: "date"},
    };

    const ACTIVITY_ARCHS = {
        "mail.activity,false,list":
            '<tree default_order="date_deadline" limit="10">' +
            '<field name="res_name"/>' +
            '<field name="res_model" invisible="1"/>' +
            '<field name="res_id" invisible="1"/>' +
            '<field name="date_deadline"/>' +
            "</tree>",
        "mail.activity,false,search":
            "<search>" +
            '<filter name="activities_overdue" string="Overdue" ' +
            "domain=\"[('date_deadline', '&lt;', '2000-01-01')]\"/>" +
            "</search>",
    };

    /**
     * Build the My Workspace screen with mocked server calls.
     *
     * @param {Object} params
     * @param {Array} params.tiles tiles returned by the server
     * @param {Array} params.records ``mail.activity`` records of the mock
     * @param {Array} params.actions collects the intercepted actions
     * @param {Array} params.searches collects the ``search_read`` payloads
     * @returns {Promise} resolved with the parent and the widget
     */
    async function createWorkspace(params) {
        const parent = await testUtils.createParent({
            data: {
                "mail.activity": {
                    fields: ACTIVITY_FIELDS,
                    records: params.records,
                },
                "res.users": {
                    fields: {},
                    records: [{id: USER_ID, display_name: "Test User"}],
                },
            },
            archs: ACTIVITY_ARCHS,
            session: {uid: USER_ID, user_context: {uid: USER_ID}},
            intercepts: {
                do_action: function (ev) {
                    params.actions.push(ev.data.action);
                },
            },
            mockRPC: function (route, args) {
                if (args.method === "get_workspace_tiles") {
                    return Promise.resolve(params.tiles);
                }
                if (route === "/web/dataset/search_read") {
                    params.searches.push(args);
                }
                return this._super.apply(this, arguments);
            },
        });
        const workspace = new Workspace(parent, {});
        await workspace.appendTo($("#qunit-fixture"));
        workspace.on_attach_callback();
        return {parent: parent, workspace: workspace};
    }

    /**
     * Build one ``mail.activity`` record of the mock.
     *
     * @param {Number} id activity id
     * @returns {Object} the record
     */
    function makeRecord(id) {
        return {
            id: id,
            res_name: "Document " + id,
            res_model: "res.partner",
            res_id: 100 + id,
            user_id: USER_ID,
            date_deadline: "2026-12-0" + id,
        };
    }

    QUnit.module("ssi_web_workspace", {}, function () {
        QUnit.test("the activity list sits above the tiles", async function (assert) {
            assert.expect(4);
            const env = await createWorkspace({
                tiles: TILES,
                records: [makeRecord(1)],
                actions: [],
                searches: [],
            });
            const $root = env.workspace.$el;

            assert.strictEqual(
                $root.children().first().attr("class"),
                "o_ssi_workspace_activities",
                "the panel is the first child of the screen"
            );
            assert.strictEqual(
                $root.find(".o_ssi_workspace_activities .o_list_view").length,
                1,
                "the list view is drawn in the panel"
            );
            assert.strictEqual(
                $root.find(".o_ssi_workspace_activities .o_control_panel").length,
                1,
                "the control panel is drawn in the panel"
            );
            assert.strictEqual(
                $root.find(".o_ssi_workspace_tile").length,
                1,
                "the tile is still drawn"
            );
            env.parent.destroy();
        });

        QUnit.test("the list is limited to the user and to ten rows", async function (
            assert
        ) {
            assert.expect(3);
            const searches = [];
            const env = await createWorkspace({
                tiles: TILES,
                records: [makeRecord(1)],
                actions: [],
                searches: searches,
            });

            assert.strictEqual(searches.length, 1, "the list is read once");
            assert.deepEqual(
                searches[0].domain,
                [["user_id", "=", USER_ID]],
                "only the activities of the user are asked"
            );
            assert.strictEqual(searches[0].limit, 10, "ten rows per page");
            env.parent.destroy();
        });

        QUnit.test("a row opens the document of the activity", async function (assert) {
            assert.expect(5);
            const actions = [];
            const env = await createWorkspace({
                tiles: TILES,
                records: [makeRecord(1)],
                actions: actions,
                searches: [],
            });

            await testUtils.dom.click(
                env.workspace.$(".o_data_row:first .o_data_cell")
            );

            assert.strictEqual(actions.length, 1, "one action is opened");
            assert.strictEqual(actions[0].res_model, "res.partner", "model is sent");
            assert.strictEqual(actions[0].res_id, 101, "record id is sent");
            assert.deepEqual(actions[0].views, [[false, "form"]], "a form is asked");
            assert.notOk(
                Object.prototype.hasOwnProperty.call(actions[0], "clear_breadcrumbs"),
                "the breadcrumbs are kept"
            );
            env.parent.destroy();
        });

        QUnit.test("the panel shows without tiles and without records", async function (
            assert
        ) {
            assert.expect(3);
            const env = await createWorkspace({
                tiles: [],
                records: [],
                actions: [],
                searches: [],
            });
            const $root = env.workspace.$el;

            assert.strictEqual(
                $root.find(".o_ssi_workspace_activities .o_list_view").length,
                1,
                "the list is drawn"
            );
            assert.strictEqual(
                $root.find(".o_ssi_workspace_empty").length,
                1,
                "the empty message of the tiles is shown"
            );
            assert.strictEqual(
                $root.find(".o_ssi_workspace_tile").length,
                0,
                "no tile is drawn"
            );
            env.parent.destroy();
        });

        QUnit.test("a filter of the control panel reloads the list", async function (
            assert
        ) {
            assert.expect(3);
            const searches = [];
            const env = await createWorkspace({
                tiles: TILES,
                records: [makeRecord(1)],
                actions: [],
                searches: searches,
            });

            await cpHelpers.toggleFilterMenu(env.workspace.$el);
            await cpHelpers.toggleMenuItem(env.workspace.$el, "Overdue");

            assert.strictEqual(searches.length, 2, "the list is read again");
            assert.deepEqual(
                searches[1].domain,
                [
                    ["user_id", "=", USER_ID],
                    ["date_deadline", "<", "2000-01-01"],
                ],
                "the filter is added to the domain of the user"
            );
            assert.deepEqual(
                cpHelpers.getFacetTexts(env.workspace.$el),
                ["Overdue"],
                "the domain of the user is not a facet"
            );
            env.parent.destroy();
        });
    });
});
