odoo.define("ssi_web_workspace.Workspace", function (require) {
    "use strict";

    const AbstractAction = require("web.AbstractAction");
    const ListController = require("web.ListController");
    const ListView = require("web.ListView");
    const core = require("web.core");
    const session = require("web.session");

    const VIEW_TREE = "ssi_web_workspace.mail_activity_view_tree_workspace";
    const VIEW_SEARCH = "ssi_web_workspace.mail_activity_view_search_workspace";

    /**
     * List controller of the activities shown on the My Workspace screen.
     *
     * A click on a row opens the document the activity is logged on,
     * instead of the form of the activity itself. After every load or
     * reload, the total number of records is sent up to the screen, so
     * the badge needs no extra request.
     */
    const ActivityListController = ListController.extend({
        /**
         * Send the total count of the list to the screen.
         *
         * @override {web.ListController}
         * @param {Object} state state of the list
         * @returns {Promise}
         */
        _update: function (state) {
            return this._super.apply(this, arguments).then((result) => {
                this.trigger_up("workspace_activity_count", {count: state.count});
                return result;
            });
        },

        /**
         * Open the source document of the clicked activity.
         *
         * The breadcrumbs are kept, so the user can come back to the
         * screen.
         *
         * @override {web.ListController}
         * @private
         * @param {OdooEvent} ev
         */
        _onOpenRecord: function (ev) {
            ev.stopPropagation();
            const record = this.model.get(ev.data.id, {raw: true}).data;
            this.do_action({
                type: "ir.actions.act_window",
                res_model: record.res_model,
                res_id: record.res_id,
                views: [[false, "form"]],
                target: "current",
            });
        },
    });

    /**
     * Client action drawing the "My Workspace" screen.
     *
     * Every tile stands for a menu assigned to the current user, directly
     * or through a group. The list is built by the server, which already
     * keeps only the menus the user is allowed to see. Above the tiles
     * sits the standard list view of the open activities of the user,
     * with its control panel.
     */
    const Workspace = AbstractAction.extend({
        template: "ssi_web_workspace.Workspace",
        events: {
            "click .o_ssi_workspace_tile": "_onTileClicked",
        },
        custom_events: _.extend({}, AbstractAction.prototype.custom_events, {
            workspace_activity_count: "_onActivityCount",
        }),

        /**
         * Load the tiles and build the activity list before the screen is
         * rendered.
         *
         * @override {web.AbstractAction}
         * @returns {Promise}
         */
        willStart: function () {
            const loadTiles = this._rpc({
                model: "workspace_menu",
                method: "get_workspace_tiles",
                args: [],
            }).then((tiles) => {
                this.tiles = tiles;
            });
            return Promise.all([
                this._super.apply(this, arguments),
                loadTiles,
                this._createActivityController(),
            ]);
        },

        /**
         * Put the activity list in its panel once the screen is rendered.
         *
         * @override {web.AbstractAction}
         * @returns {Promise}
         */
        start: function () {
            const superDef = this._super.apply(this, arguments);
            const listDef = this.activityController.appendTo(
                this.$(".o_ssi_workspace_activity_view")
            );
            return Promise.all([superDef, listDef]);
        },

        /**
         * Forward the attach event to the embedded list, so that its
         * control panel starts listening to the search.
         *
         * @override {web.AbstractAction}
         */
        on_attach_callback: function () {
            this._super.apply(this, arguments);
            if (this.activityController) {
                this.activityController.on_attach_callback();
            }
        },

        /**
         * Forward the detach event to the embedded list.
         *
         * @override {web.AbstractAction}
         */
        on_detach_callback: function () {
            this._super.apply(this, arguments);
            if (this.activityController) {
                this.activityController.on_detach_callback();
            }
        },

        /**
         * Build the controller of the activity list.
         *
         * The list is limited to the activities assigned to the current
         * user. This domain is the one of the view, so it cannot be
         * removed from the search. The favorites menu is left out: a
         * favorite saved without an action would become a global filter
         * of the model.
         *
         * @private
         * @returns {Promise}
         */
        _createActivityController: function () {
            const userContext = Object.assign({}, session.user_context);
            const viewContext = Object.assign({}, userContext, {
                tree_view_ref: VIEW_TREE,
                search_view_ref: VIEW_SEARCH,
            });
            return this.loadViews("mail.activity", viewContext, [
                [false, "list"],
                [false, "search"],
            ])
                .then((fieldsViews) => {
                    const view = new ListView(fieldsViews.list, {
                        action: {controlPanelFieldsView: fieldsViews.search},
                        modelName: "mail.activity",
                        domain: [["user_id", "=", session.uid]],
                        context: userContext,
                        withBreadcrumbs: false,
                        withSearchPanel: false,
                        searchMenuTypes: ["filter", "groupBy"],
                        hasSelectors: false,
                    });
                    view.setController(ActivityListController);
                    return view.getController(this);
                })
                .then((controller) => {
                    this.activityController = controller;
                });
        },

        /**
         * Show the number of activities in the badge of the panel title.
         *
         * @private
         * @param {OdooEvent} ev
         */
        _onActivityCount: function (ev) {
            ev.stopPropagation();
            this.$(".o_ssi_workspace_activities_count").text(ev.data.count);
        },

        /**
         * Open the action of a tile and move the navbar to its app.
         *
         * Clicks that ask for another tab or window (middle button, or a
         * modifier key) are left to the browser, which follows the link.
         *
         * @private
         * @param {MouseEvent} ev
         */
        _onTileClicked: function (ev) {
            if (ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey) {
                return;
            }
            ev.preventDefault();
            const $tile = $(ev.currentTarget);
            const actionId = parseInt($tile.data("action-id"), 10);
            const rootMenuId = parseInt($tile.data("root-menu-id"), 10);
            this.do_action(actionId, {clear_breadcrumbs: true}).then(() => {
                core.bus.trigger("change_menu_section", rootMenuId);
            });
        },
    });

    core.action_registry.add("ssi_web_workspace.workspace", Workspace);

    return Workspace;
});
