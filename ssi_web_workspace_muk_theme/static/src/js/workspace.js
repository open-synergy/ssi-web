odoo.define("ssi_web_workspace_muk_theme.Workspace", function (require) {
    "use strict";

    const Workspace = require("ssi_web_workspace.Workspace");
    const session = require("web.session");

    Workspace.include({
        /**
         * Apply the MuK theme once the screen is rendered.
         *
         * @override {ssi_web_workspace.Workspace}
         * @returns {Promise}
         */
        start: function () {
            return Promise.resolve(this._super.apply(this, arguments)).then(() => {
                this._applyMukTheme();
            });
        },

        /**
         * Give the screen the company background image and blend mode.
         *
         * Same source and arguments as the Apps menu of the MuK theme.
         * The colors are not set here: they come from the stylesheet.
         *
         * @private
         */
        _applyMukTheme: function () {
            const url = session.url("/web/image", {
                model: "res.company",
                id: session.company_id,
                field: "background_image",
            });
            this.$el.addClass("o_ssi_workspace_muk").css({
                "background-size": "cover",
                "background-image": "url(" + url + ")",
            });
            if (session.muk_web_theme_background_blend_mode) {
                this.$(".o_ssi_workspace_name").css({
                    "mix-blend-mode": session.muk_web_theme_background_blend_mode,
                });
            }
        },
    });

    return Workspace;
});
