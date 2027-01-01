// Copyright 2026 OpenSynergy Indonesia
// Copyright 2026 PT. Simetri Sinergi Indonesia
// License AGPL-3.0 or later (http://www.gnu.org/licenses/agpl).

odoo.define("ssi_web_widget_ace_git.AceGitWidget", function (require) {
    "use strict";

    var core = require("web.core");
    var ajax = require("web.ajax");
    var Dialog = require("web.Dialog");
    var basic_fields = require("web.basic_fields");
    var _t = core._t;

    // In Odoo 14, the ACE widget is "AceEditor" (registered in field registry
    // as 'ace'). It is NOT called "FieldCode".
    var AceEditor = basic_fields.AceEditor;
    if (!AceEditor) {
        return;
    }

    /**
     * Extend AceEditor to add a "Fetch from GitHub" button below the editor
     * in edit mode.
     *
     * DOM structure after rendering:
     *   <div class="oe_form_field o_ace_view_editor o_field_widget">  ← $el
     *       <div class="ace-view-editor"/>     ← ACE editor lives here
     *       <button class="o_ace_git_fetch_btn"/>  ← our button (appended)
     *   </div>
     *
     * Lifecycle notes:
     *  - AceEditor.start() calls _startAce() then _super (Widget/AbstractField)
     *  - AbstractField.start() calls _render() inside .then() after DOM insert
     *  - AceEditor._render() does NOT call _super(), so AbstractField._render()
     *    (which dispatches _renderEdit/_renderReadonly) is never called.
     *  - We therefore override both start() AND _render() to ensure the button
     *    is always present in edit mode.
     *  - The button is appended INSIDE $el so it never needs a parent lookup.
     *
     * Flow:
     *  1. User clicks the button: _onClickFetchFromGitHub().
     *  2. A Dialog with inline HTML opens, holding the URL and token inputs
     *     (no separate QWeb template, so web.assets_qweb is not needed).
     *  3. User clicks "Fetch & Apply": _fetchAndInjectContent().
     *  4. ajax.jsonRpc calls /ssi_web_widget_ace_git/fetch_github (backend
     *     proxy).
     *  5a. Success: the ACE session value is set with setValue(), _setValue()
     *      commits it without waiting for the ACE 'change' debounce, then the
     *      dialog closes.
     *  5b. Failure: do_warn() shows the backend error message and the submit
     *      button is re-enabled.
     */
    AceEditor.include({
        // ------------------------------------------------------------------
        // Lifecycle overrides
        // ------------------------------------------------------------------

        /**
         * Called once after $el is inserted into the DOM.
         * Primary entry point for injecting the button.
         *
         * @override
         */
        start: function () {
            var self = this;
            return this._super.apply(this, arguments).then(function () {
                self._updateAceGitButton();
            });
        },

        /**
         * AceEditor._render() is called on every value update and on reset().
         * We call _updateAceGitButton() after super to keep the button in sync
         * with the current mode.
         *
         * @override
         */
        _render: function () {
            var result = this._super.apply(this, arguments);
            this._updateAceGitButton();
            return result;
        },

        /**
         * Clean up the button when the widget is destroyed.
         *
         * @override
         */
        destroy: function () {
            this.$(".o_ace_git_fetch_btn").remove();
            this._super.apply(this, arguments);
        },

        // ------------------------------------------------------------------
        // Private helpers
        // ------------------------------------------------------------------

        /**
         * Add the "Fetch from GitHub" button inside $el (after .ace-view-editor)
         * when mode === 'edit', remove it otherwise.
         * Idempotent — safe to call multiple times.
         */
        _updateAceGitButton: function () {
            var self = this;

            // Always clean up first to prevent duplicates.
            this.$(".o_ace_git_fetch_btn").remove();

            if (this.mode !== "edit") {
                return;
            }

            var $btn = $("<button>", {
                type: "button",
                class: "btn btn-sm btn-secondary o_ace_git_fetch_btn mt-1",
                html:
                    '<i class="fa fa-github" aria-hidden="true"></i> ' +
                    _t("Fetch from GitHub"),
                title: _t("Fetch file content from GitHub and insert into the editor"),
            })
                .css({
                    display: "block",
                })
                .on("click", function (ev) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    self._onClickFetchFromGitHub();
                });

            // Append inside $el, after the .ace-view-editor div.
            // This keeps the button within our own DOM and avoids any
            // dependency on the parent container.
            this.$el.append($btn);
        },

        // ------------------------------------------------------------------
        // Actions
        // ------------------------------------------------------------------

        /**
         * Opens the "Fetch from GitHub" dialog.
         */
        _onClickFetchFromGitHub: function () {
            var self = this;

            var $form = $(
                '<div class="o_ace_git_dialog_form">' +
                    '<div class="form-group mb-3">' +
                    '<label class="col-form-label font-weight-bold" for="ace_git_url">' +
                    _t("GitHub File URL") +
                    "</label>" +
                    '<input type="text" id="ace_git_url" name="ace_git_url"' +
                    ' class="form-control"' +
                    ' placeholder="https://github.com/user/repo/blob/main/path/to/file.py"' +
                    ' autocomplete="off" spellcheck="false"/>' +
                    '<small class="form-text text-muted">' +
                    _t(
                        "Supports GitHub web URL (/blob/) or raw URL (raw.githubusercontent.com)."
                    ) +
                    "</small>" +
                    "</div>" +
                    '<div class="form-group mb-1">' +
                    '<label class="col-form-label font-weight-bold" for="ace_git_token">' +
                    _t("GitHub Personal Access Token") +
                    ' <span class="text-muted font-weight-normal">' +
                    _t("(optional for public repos)") +
                    "</span>" +
                    "</label>" +
                    '<input type="password" id="ace_git_token" name="ace_git_token"' +
                    ' class="form-control"' +
                    ' placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"' +
                    ' autocomplete="new-password"/>' +
                    '<small class="form-text text-muted">' +
                    _t(
                        "Required for private repositories. Token is not stored on the server."
                    ) +
                    "</small>" +
                    "</div>" +
                    "</div>"
            );

            var dialog = new Dialog(self, {
                title: _t("Fetch File from GitHub"),
                size: "medium",
                $content: $form,
                buttons: [
                    {
                        text: _t("Fetch & Apply"),
                        classes: "btn-primary o_ace_git_submit_btn",
                        click: function () {
                            var url = $form.find("#ace_git_url").val().trim();
                            var token = $form.find("#ace_git_token").val().trim();
                            self._fetchAndInjectContent(url, token, dialog);
                        },
                    },
                    {
                        text: _t("Cancel"),
                        classes: "btn-secondary",
                        close: true,
                    },
                ],
            });

            dialog.open();

            $form.find("#ace_git_url").on("keydown", function (ev) {
                if (ev.which === 13) {
                    ev.preventDefault();
                    dialog.$footer.find(".o_ace_git_submit_btn").trigger("click");
                }
            });
        },

        /**
         * Fetches file content from GitHub via the backend proxy and injects
         * it into the ACE editor.
         *
         * @param {String} github_url
         * @param {String} github_token
         * @param {Dialog} dialog
         */
        _fetchAndInjectContent: function (github_url, github_token, dialog) {
            var self = this;

            if (!github_url) {
                self.do_warn(
                    _t("Warning"),
                    _t("Please enter a GitHub file URL first.")
                );
                return;
            }

            var $submitBtn = dialog.$footer.find(".o_ace_git_submit_btn");
            $submitBtn
                .prop("disabled", true)
                .html(
                    '<i class="fa fa-spinner fa-spin" aria-hidden="true"></i> ' +
                        _t("Fetching...")
                );

            ajax.jsonRpc("/ssi_web_widget_ace_git/fetch_github", "call", {
                github_url: github_url,
                github_token: github_token || "",
            })
                .then(function (result) {
                    if (
                        result &&
                        result.content !== null &&
                        result.content !== undefined &&
                        !result.error
                    ) {
                        // Update the ACE session (aceSession is set by _startAce).
                        if (self.aceSession) {
                            self.aceSession.setValue(result.content);
                        } else if (self.aceEditor) {
                            self.aceEditor.setValue(result.content, -1);
                        }

                        // Mark field as changed in Odoo without waiting for
                        // the ACE 'change' debounce.
                        self._setValue(result.content);

                        dialog.close();

                        self.do_notify(
                            _t("Success"),
                            _t("File content successfully fetched from GitHub.")
                        );
                    } else {
                        var errorMsg =
                            (result && result.error) ||
                            _t("An unknown error occurred.");
                        self.do_warn(_t("Failed to Fetch File"), errorMsg);
                        $submitBtn
                            .prop("disabled", false)
                            .html(
                                '<i class="fa fa-github" aria-hidden="true"></i> ' +
                                    _t("Fetch & Apply")
                            );
                    }
                })
                .guardedCatch(function () {
                    self.do_warn(
                        _t("Error"),
                        _t(
                            "Failed to reach the backend server. " +
                                "Please check the server logs and try again."
                        )
                    );
                    $submitBtn
                        .prop("disabled", false)
                        .html(
                            '<i class="fa fa-github" aria-hidden="true"></i> ' +
                                _t("Fetch & Apply")
                        );
                });
        },
    });
});
