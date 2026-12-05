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
        res_model_id: {
            string: "Document Model",
            type: "many2one",
            relation: "ir.model",
        },
        activity_type_id: {
            string: "Activity Type",
            type: "many2one",
            relation: "mail.activity.type",
        },
        icon: {string: "Icon", type: "char"},
    };

    const ACTIVITY_ARCHS = {
        "mail.activity,false,list":
            '<tree default_order="date_deadline" limit="10">' +
            '<field name="res_name" widget="ssi_workspace_activity_document"/>' +
            '<field name="res_model" invisible="1"/>' +
            '<field name="res_id" invisible="1"/>' +
            '<field name="res_model_id" invisible="1"/>' +
            '<field name="icon" invisible="1"/>' +
            '<field name="activity_type_id" ' +
            'widget="ssi_workspace_activity_type"/>' +
            '<field name="date_deadline" ' +
            'widget="ssi_workspace_activity_deadline"/>' +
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
                "ir.model": {
                    fields: {},
                    records: [{id: 1, display_name: "Contact"}],
                },
                "mail.activity.type": {
                    fields: {},
                    records: [{id: 1, display_name: "Call"}],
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
     * @param {Object} extra values that replace the defaults
     * @returns {Object} the record
     */
    function makeRecord(id, extra) {
        return Object.assign(
            {
                id: id,
                res_name: "Document " + id,
                res_model: "res.partner",
                res_id: 100 + id,
                res_model_id: 1,
                activity_type_id: 1,
                icon: "fa-phone",
                user_id: USER_ID,
                date_deadline: "2026-12-0" + id,
            },
            extra || {}
        );
    }

    /**
     * Format a day relative to today, built from ``moment()``.
     *
     * @param {Number} offset number of days from today
     * @returns {String} the day as ``YYYY-MM-DD``
     */
    function dayFromToday(offset) {
        return moment().add(offset, "days").format("YYYY-MM-DD");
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
                env.workspace.$(".o_data_row:first .o_data_cell:first")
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
                ["&", ["user_id", "=", USER_ID], ["date_deadline", "<", "2000-01-01"]],
                "the filter is added to the domain of the user"
            );
            assert.deepEqual(
                cpHelpers.getFacetTexts(env.workspace.$el),
                ["Overdue"],
                "the domain of the user is not a facet"
            );
            env.parent.destroy();
        });
        QUnit.test("the badge shows the number of activities", async function (assert) {
            assert.expect(3);
            const searches = [];
            const env = await createWorkspace({
                tiles: TILES,
                records: [makeRecord(1), makeRecord(2), makeRecord(3)],
                actions: [],
                searches: searches,
            });
            const $badge = env.workspace.$(".o_ssi_workspace_activities_count");

            assert.strictEqual($badge.text(), "3", "the badge counts the records");
            assert.strictEqual(searches.length, 1, "no extra request is sent");

            await cpHelpers.toggleFilterMenu(env.workspace.$el);
            await cpHelpers.toggleMenuItem(env.workspace.$el, "Overdue");

            assert.strictEqual(
                env.workspace.$(".o_ssi_workspace_activities_count").text(),
                "0",
                "the badge follows the filter"
            );
            env.parent.destroy();
        });

        QUnit.test(
            "the document cell shows the document and its model",
            async function (assert) {
                assert.expect(2);
                const env = await createWorkspace({
                    tiles: TILES,
                    records: [makeRecord(1)],
                    actions: [],
                    searches: [],
                });
                const $cell = env.workspace.$(".o_data_row:first .o_data_cell:first");

                assert.ok($cell.text().indexOf("Document 1") >= 0, "document name");
                assert.strictEqual(
                    $cell.find(".o_ssi_workspace_activity_model").text(),
                    "Contact",
                    "the model name is below the document name"
                );
                env.parent.destroy();
            }
        );

        QUnit.test("the type cell shows the icon, or a fallback", async function (
            assert
        ) {
            assert.expect(4);
            const env = await createWorkspace({
                tiles: TILES,
                records: [
                    makeRecord(1, {icon: "fa-phone"}),
                    makeRecord(2, {icon: false}),
                ],
                actions: [],
                searches: [],
            });
            const $rows = env.workspace.$(".o_data_row");
            const $first = $rows.eq(0).find(".o_ssi_workspace_activity_icon");
            const $second = $rows.eq(1).find(".o_ssi_workspace_activity_icon");

            assert.strictEqual($first.find("i.fa.fa-phone").length, 1, "the icon");
            assert.strictEqual(
                $second.find("i.fa.fa-circle-o").length,
                1,
                "the fallback icon"
            );
            assert.strictEqual(
                $rows.eq(0).find(".o_data_cell:eq(1)").text().trim(),
                "Call",
                "the name of the type follows the icon"
            );
            assert.strictEqual($rows.length, 2, "both rows are drawn");
            env.parent.destroy();
        });

        QUnit.test(
            "the deadline is a chip and the row is not coloured",
            async function (assert) {
                assert.expect(6);
                const env = await createWorkspace({
                    tiles: TILES,
                    records: [
                        makeRecord(1, {date_deadline: dayFromToday(-1)}),
                        makeRecord(2, {date_deadline: dayFromToday(0)}),
                        makeRecord(3, {date_deadline: dayFromToday(1)}),
                    ],
                    actions: [],
                    searches: [],
                });
                const $root = env.workspace.$el;

                assert.strictEqual(
                    $root.find(".o_ssi_workspace_chip_overdue").length,
                    1
                );
                assert.strictEqual(
                    $root.find(".o_ssi_workspace_chip_upcoming").length,
                    1
                );
                assert.strictEqual($root.find(".o_ssi_workspace_chip_today").length, 1);
                assert.strictEqual(
                    $root.find(".o_ssi_workspace_chip_today").text(),
                    "Due Today",
                    "today is written as a word"
                );
                assert.strictEqual(
                    $root.find(".o_ssi_workspace_chip_overdue").text(),
                    $root.find(".o_ssi_workspace_chip_overdue").attr("title"),
                    "a date is written as a date"
                );
                assert.strictEqual(
                    $root.find(".o_data_row.text-danger, .o_data_row.text-success")
                        .length,
                    0,
                    "no row is coloured"
                );
                env.parent.destroy();
            }
        );

        QUnit.test("the title sits on the first row, above the table", async function (
            assert
        ) {
            assert.expect(4);
            const env = await createWorkspace({
                tiles: TILES,
                records: [makeRecord(1)],
                actions: [],
                searches: [],
            });
            const $panel = env.workspace.$(".o_ssi_workspace_activities");
            const $controller = $panel.find(".o_view_controller");
            const $header = $panel.find(".o_ssi_workspace_activities_header");
            const $search = $panel.find(".o_cp_top_right");
            const $content = $panel.find(".o_content");

            assert.strictEqual(
                window.getComputedStyle($controller[0]).display,
                "contents",
                "the controller takes part in the grid of the panel"
            );
            assert.ok(
                Math.abs(
                    $header[0].getBoundingClientRect().top -
                        $search[0].getBoundingClientRect().top
                ) < 24,
                "the title is on the row of the search box"
            );
            assert.ok(
                $content[0].getBoundingClientRect().top >=
                    $header[0].getBoundingClientRect().bottom,
                "the table is below the title"
            );

            const $outside = $("<div class='o_view_controller'/>").appendTo(
                "#qunit-fixture"
            );
            assert.strictEqual(
                window.getComputedStyle($outside[0]).display,
                "block",
                "a controller outside the panel is left alone"
            );
            $outside.remove();
            env.parent.destroy();
        });
    });
});
