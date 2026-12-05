odoo.define("ssi_web_workspace_muk_theme.workspace_tests", function (require) {
    "use strict";
    /* global QUnit*/

    const Workspace = require("ssi_web_workspace.Workspace");
    const session = require("web.session");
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
     * Build the My Workspace screen with a single mocked tile, an empty
     * activity list and an empty ``mail.activity`` model with its list
     * and search views, so an embedded activity list can load.
     *
     * @returns {Promise} resolved with an object holding the parent and
     *     the rendered widget.
     */
    async function createWorkspace() {
        const parent = await testUtils.createParent({
            data: {
                "mail.activity": {
                    fields: {
                        res_name: {string: "Document Name", type: "char"},
                        res_model: {string: "Model", type: "char"},
                        res_id: {string: "Resource ID", type: "integer"},
                        user_id: {
                            string: "Assigned to",
                            type: "many2one",
                            relation: "res.users",
                        },
                        date_deadline: {string: "Due Date", type: "date"},
                    },
                    records: [],
                },
            },
            archs: {
                "mail.activity,false,list":
                    '<tree default_order="date_deadline" limit="10">' +
                    '<field name="res_name"/>' +
                    '<field name="date_deadline"/>' +
                    '<field name="res_model" invisible="1"/>' +
                    '<field name="res_id" invisible="1"/>' +
                    "</tree>",
                "mail.activity,false,search":
                    "<search>" +
                    '<filter name="date_deadline" string="Due Date" ' +
                    "domain=\"[('date_deadline', '!=', False)]\"/>" +
                    "</search>",
            },
            mockRPC: function (route, args) {
                if (args.method === "get_workspace_tiles") {
                    return Promise.resolve(TILES);
                }
                if (args.method === "get_workspace_activities") {
                    return Promise.resolve([]);
                }
                return this._super.apply(this, arguments);
            },
        });
        const workspace = new Workspace(parent, {});
        await workspace.appendTo($("#qunit-fixture"));
        return {parent: parent, workspace: workspace};
    }

    QUnit.module(
        "ssi_web_workspace_muk_theme",
        {
            beforeEach: function () {
                this.saved = {
                    company_id: session.company_id,
                    blend: session.muk_web_theme_background_blend_mode,
                };
                session.company_id = 7;
            },
            afterEach: function () {
                session.company_id = this.saved.company_id;
                session.muk_web_theme_background_blend_mode = this.saved.blend;
            },
        },
        function () {
            QUnit.test("the company background image is applied", async function (
                assert
            ) {
                assert.expect(5);
                session.muk_web_theme_background_blend_mode = "normal";

                const env = await createWorkspace();
                const root = env.workspace.$el;
                const style = root[0].style;

                assert.ok(
                    root.hasClass("o_ssi_workspace_muk"),
                    "the root carries the glue class"
                );
                assert.ok(
                    style.backgroundImage.indexOf("model=res.company") !== -1,
                    "the image comes from res.company"
                );
                assert.ok(
                    style.backgroundImage.indexOf("field=background_image") !== -1,
                    "the image comes from the background_image field"
                );
                assert.ok(
                    style.backgroundImage.indexOf("id=7") !== -1,
                    "the image is the one of the session company"
                );
                assert.strictEqual(
                    style.backgroundSize,
                    "cover",
                    "the image covers the whole screen"
                );

                env.parent.destroy();
            });

            QUnit.test("the blend mode of the MuK settings is applied", async function (
                assert
            ) {
                assert.expect(1);
                session.muk_web_theme_background_blend_mode = "multiply";

                const env = await createWorkspace();

                assert.strictEqual(
                    env.workspace.$(".o_ssi_workspace_name")[0].style.mixBlendMode,
                    "multiply",
                    "the tile name takes the blend mode"
                );

                env.parent.destroy();
            });

            QUnit.test(
                "an empty blend mode sets no blend on the names",
                async function (assert) {
                    assert.expect(1);
                    session.muk_web_theme_background_blend_mode = "";

                    const env = await createWorkspace();

                    assert.strictEqual(
                        env.workspace.$(".o_ssi_workspace_name")[0].style.mixBlendMode,
                        "",
                        "the tile name has no inline mix-blend-mode"
                    );

                    env.parent.destroy();
                }
            );
        }
    );
});
