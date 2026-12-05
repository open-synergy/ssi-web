odoo.define("ssi_web_workspace.Workspace", function (require) {
    "use strict";

    const AbstractAction = require("web.AbstractAction");
    const core = require("web.core");
    const fieldUtils = require("web.field_utils");

    /**
     * Client action drawing the "My Workspace" tile screen.
     *
     * Every tile stands for a menu assigned to the current user, directly
     * or through a group. The list is built by the server, which already
     * keeps only the menus the user is allowed to see.
     */
    const Workspace = AbstractAction.extend({
        template: "ssi_web_workspace.Workspace",
        events: {
            "click .o_ssi_workspace_tile": "_onTileClicked",
            "click .o_ssi_workspace_activity_filter": "_onActivityFilterClicked",
            "click .o_ssi_workspace_activity_row": "_onActivityRowClicked",
            "click .o_ssi_workspace_activity_done": "_onActivityDoneClicked",
        },

        /**
         * Start with the unfiltered activity list.
         *
         * @override {web.AbstractAction}
         */
        init: function () {
            this._super.apply(this, arguments);
            this.activityFilter = "all";
            this.activities = [];
        },

        /**
         * Load the tiles and the activities before the screen is rendered.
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
            const loadActivities = this._loadActivities();
            return Promise.all([
                this._super.apply(this, arguments),
                loadTiles,
                loadActivities,
            ]);
        },

        /**
         * Fetch the activities for the active filter.
         *
         * @private
         * @returns {Promise}
         */
        _loadActivities: function () {
            return this._rpc({
                model: "workspace_menu",
                method: "get_workspace_activities",
                args: [],
                kwargs: {state_filter: this.activityFilter},
            }).then((activities) => {
                this.activities = activities.map((activity) =>
                    Object.assign({}, activity, {
                        date_label: fieldUtils.format.date(
                            moment(activity.date_deadline, "YYYY-MM-DD"),
                            {},
                            {timezone: false}
                        ),
                    })
                );
            });
        },

        /**
         * Reload the activities and redraw only the activity panel.
         *
         * The whole screen is not rendered again, so the settings applied
         * once to the tiles at start are kept.
         *
         * @private
         * @returns {Promise}
         */
        _refreshActivities: function () {
            return this._loadActivities().then(() => {
                this.$(".o_ssi_workspace_activities").replaceWith(
                    core.qweb.render("ssi_web_workspace.WorkspaceActivities", {
                        widget: this,
                    })
                );
            });
        },

        /**
         * Apply the status filter chosen in the activity panel.
         *
         * @private
         * @param {MouseEvent} ev
         */
        _onActivityFilterClicked: function (ev) {
            this.activityFilter = $(ev.currentTarget).data("filter");
            this._refreshActivities();
        },

        /**
         * Open the document of the clicked activity.
         *
         * @private
         * @param {MouseEvent} ev
         */
        _onActivityRowClicked: function (ev) {
            const $row = $(ev.currentTarget);
            this.do_action({
                type: "ir.actions.act_window",
                res_model: $row.data("res-model"),
                res_id: parseInt($row.data("res-id"), 10),
                views: [[false, "form"]],
                target: "current",
            });
        },

        /**
         * Mark the clicked activity as done and reload the panel.
         *
         * @private
         * @param {MouseEvent} ev
         */
        _onActivityDoneClicked: function (ev) {
            ev.stopPropagation();
            const activityId = parseInt($(ev.currentTarget).data("activity-id"), 10);
            this._rpc({
                model: "mail.activity",
                method: "action_done",
                args: [[activityId]],
            }).then(() => this._refreshActivities());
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
