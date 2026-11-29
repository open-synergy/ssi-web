odoo.define("ssi_web_hierarchy_view.hierarchy_level_tests", function (require) {
    "use strict";
    /* global QUnit*/

    const testUtils = require("web.test_utils");

    const LEVEL_ROW = ".o_hierarchy_level_row";

    /**
     * Build the ``hierarchy`` sub-view the server reports for a relation
     * field, i.e. what ``fields_view_get`` puts in
     * ``fields[<relation_field>]["views"]["hierarchy"]``.
     *
     * @param {String} model the model of the level.
     * @param {String} label the ``string`` of the level.
     * @param {Object} fields the fields of the level.
     * @returns {Object} the sub-view, ``{arch, fields}``.
     */
    function buildSubview(model, label, fields) {
        return {
            arch:
                '<hierarchy model="' +
                model +
                '" string="' +
                label +
                '"><field name="name"/></hierarchy>',
            fields: fields,
        };
    }

    /**
     * Mount the ``hierarchy`` view of the ``root`` model in an action
     * manager.
     *
     * The mocked data manager swaps ``fields`` and ``viewFields`` exactly
     * like the real one (``web.DataManager.load_views``): ``fields`` is
     * the ``fields_get`` of the model, without any ``views`` key, and the
     * ``fields_view_get`` fields, ``views`` included, move to
     * ``viewFields``. Only ``withLevels`` decides whether the server
     * reports the ``<level>`` sub-views at all.
     *
     * @param {Object} data the mock data of the test.
     * @param {Boolean} withLevels whether the view declares ``<level>``.
     * @returns {Promise<Object>} the action manager.
     */
    async function mountHierarchy(data, withLevels) {
        const params = {
            data: data,
            archs: {
                "root,false,hierarchy":
                    '<hierarchy child_field="child_ids">' +
                    '<field name="name"/></hierarchy>',
                "root,false,search": "<search/>",
            },
            actions: [
                {
                    id: 1,
                    name: "Roots",
                    res_model: "root",
                    type: "ir.actions.act_window",
                    views: [[false, "hierarchy"]],
                },
            ],
        };
        const nameField = {type: "char", string: "Name"};
        const itemSubview = buildSubview("item", "Items", {name: nameField});
        const lineSubview = buildSubview("line", "Lines", {
            name: nameField,
            item_ids: Object.assign({}, data.line.fields.item_ids, {
                views: {hierarchy: itemSubview},
            }),
        });
        params.env = {
            dataManager: {
                load_views: async function (loadParams, options) {
                    const views = await params.server.performRpc(
                        "/web/dataset/call_kw/" + loadParams.model,
                        {
                            args: [],
                            kwargs: {
                                context: loadParams.context,
                                options: options,
                                views: loadParams.views_descr,
                            },
                            method: "load_views",
                            model: loadParams.model,
                        }
                    );
                    const result = {};
                    for (const type of Object.keys(views)) {
                        result[type] = testUtils.mock.fieldsViewGet(
                            params.server,
                            views[type]
                        );
                    }
                    if (withLevels && result.hierarchy) {
                        result.hierarchy.viewFields.line_ids = Object.assign(
                            {},
                            data.root.fields.line_ids,
                            {views: {hierarchy: lineSubview}}
                        );
                    }
                    return result;
                },
            },
        };
        const actionManager = await testUtils.createActionManager(params);
        await actionManager.doAction(1);
        await testUtils.nextTick();
        return actionManager;
    }

    /**
     * Click the toggle of a row and wait until the tree is redrawn.
     *
     * @param {Object} actionManager the action manager.
     * @param {String} key the ``data-key`` of the row.
     * @returns {Promise} resolved once the rows are loaded and rendered.
     */
    async function toggle(actionManager, key) {
        await testUtils.dom.click(
            actionManager.$(
                ".o_hierarchy_row[data-key='" + key + "'] .o_hierarchy_toggle"
            )
        );
        await testUtils.nextTick();
        await testUtils.nextTick();
    }

    QUnit.module("ssi_web_hierarchy_view", {
        beforeEach: function () {
            this.data = {
                root: {
                    fields: {
                        name: {string: "Name", type: "char"},
                        child_ids: {
                            string: "Children",
                            type: "one2many",
                            relation: "root",
                        },
                        line_ids: {
                            string: "Lines",
                            type: "one2many",
                            relation: "line",
                        },
                    },
                    records: [
                        {id: 1, name: "Objective", child_ids: [], line_ids: [1, 2]},
                    ],
                },
                line: {
                    fields: {
                        name: {string: "Name", type: "char"},
                        item_ids: {
                            string: "Items",
                            type: "one2many",
                            relation: "item",
                        },
                    },
                    records: [
                        {id: 1, name: "Outcome A", item_ids: [1]},
                        {id: 2, name: "Outcome B", item_ids: []},
                    ],
                },
                item: {
                    fields: {name: {string: "Name", type: "char"}},
                    records: [{id: 1, name: "KPI X"}],
                },
            };
        },
    });

    QUnit.test("level rows are rendered under an opened root", async function (assert) {
        assert.expect(4);
        const am = await mountHierarchy(this.data, true);
        assert.containsOnce(am, ".o_hierarchy_row", "only the root row at first");
        await toggle(am, "root/1");
        assert.containsN(
            am,
            LEVEL_ROW + "[data-res-model='line']",
            2,
            "one level row per record of the o2m"
        );
        assert.strictEqual(
            am.$(LEVEL_ROW + "[data-res-model='line']:first .o_hierarchy_label").text(),
            "Outcome A",
            "the level row shows the record of the level"
        );
        assert.strictEqual(
            am.$(".o_hierarchy_header_main").text().trim(),
            "Name",
            "the column header stays the one of the root"
        );
        am.destroy();
    });

    QUnit.test("a nested level opens and closes", async function (assert) {
        assert.expect(3);
        const am = await mountHierarchy(this.data, true);
        await toggle(am, "root/1");
        assert.containsNone(
            am,
            LEVEL_ROW + "[data-res-model='item']",
            "the third model is not shown before the toggle"
        );
        await toggle(am, "line,1");
        assert.containsOnce(
            am,
            LEVEL_ROW + "[data-res-model='item']",
            "the toggle of the second level opens the third model"
        );
        await toggle(am, "line,1");
        assert.containsNone(
            am,
            LEVEL_ROW + "[data-res-model='item']",
            "a second toggle hides it again"
        );
        am.destroy();
    });

    QUnit.test("a view without level draws no level row", async function (assert) {
        assert.expect(3);
        const am = await mountHierarchy(this.data, false);
        assert.containsOnce(am, ".o_hierarchy_row", "the root row is shown");
        assert.containsNone(am, ".o_hierarchy_toggle", "nothing hangs under it");
        assert.containsNone(am, LEVEL_ROW, "no level row at all");
        am.destroy();
    });
});
