odoo.define("ssi_web_workspace.Workspace", function (require) {
    "use strict";

    const AbstractAction = require("web.AbstractAction");
    const core = require("web.core");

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
        },

        /**
         * Load the tiles before the screen is rendered.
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
            return Promise.all([this._super.apply(this, arguments), loadTiles]);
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
