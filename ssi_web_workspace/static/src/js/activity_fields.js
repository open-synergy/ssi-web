odoo.define("ssi_web_workspace.activity_fields", function (require) {
    "use strict";

    const AbstractField = require("web.AbstractField");
    const core = require("web.core");
    const field_registry = require("web.field_registry");
    const field_utils = require("web.field_utils");
    const session = require("web.session");

    const _t = core._t;
    const ICON_PATTERN = /^fa-[\w-]+$/;
    const ICON_FALLBACK = "fa-circle-o";

    /**
     * Cell of the document name, with the document type underneath.
     *
     * The type is the name of ``res_model_id``, translated by the server
     * in the language of the user.
     */
    const ActivityDocument = AbstractField.extend({
        supportedFieldTypes: ["char"],

        /**
         * Draw the document name and, below it, the model name.
         *
         * @override {web.AbstractField}
         * @private
         */
        _render: function () {
            this.$el.empty();
            this.$el.append($("<span/>").text(this.value || ""));
            const modelName = field_utils.format.many2one(this.recordData.res_model_id);
            if (modelName) {
                this.$el.append(
                    $("<span/>")
                        .addClass("o_ssi_workspace_activity_model")
                        .text(modelName)
                );
            }
        },
    });

    /**
     * Cell of the activity type, led by the icon of the type.
     */
    const ActivityType = AbstractField.extend({
        supportedFieldTypes: ["many2one"],

        /**
         * Draw the icon of the type, then the name of the type.
         *
         * The icon comes from a free text field, so it is used only when
         * it looks like a Font Awesome class.
         *
         * @override {web.AbstractField}
         * @private
         */
        _render: function () {
            this.$el.empty();
            const icon = this.recordData.icon;
            const iconClass =
                typeof icon === "string" && ICON_PATTERN.test(icon)
                    ? icon
                    : ICON_FALLBACK;
            this.$el.append(
                $("<span/>")
                    .addClass("o_ssi_workspace_activity_icon")
                    .append($("<i/>").addClass("fa " + iconClass))
            );
            this.$el.append($("<span/>").text(field_utils.format.many2one(this.value)));
        },
    });

    /**
     * Cell of the deadline, drawn as a coloured chip.
     *
     * The delta in days is computed like the core ``remaining_days``
     * widget, against today in the time zone of the user.
     */
    const ActivityDeadline = AbstractField.extend({
        supportedFieldTypes: ["date"],

        /**
         * Draw the chip: overdue, today or upcoming.
         *
         * @override {web.AbstractField}
         * @private
         */
        _render: function () {
            this.$el.empty();
            if (!this.value) {
                return;
            }
            const nowUTC = moment().utc();
            const nowUserTZ = nowUTC
                .clone()
                .add(session.getTZOffset(nowUTC), "minutes");
            const diffDays = this.value
                .clone()
                .startOf("day")
                .diff(nowUserTZ.startOf("day"), "days");
            const formatted = this._formatValue(this.value, "date");
            let state = "upcoming";
            if (diffDays < 0) {
                state = "overdue";
            } else if (diffDays === 0) {
                state = "today";
            }
            this.$el.append(
                $("<span/>")
                    .addClass("o_ssi_workspace_chip")
                    .addClass("o_ssi_workspace_chip_" + state)
                    .attr("title", formatted)
                    .text(state === "today" ? _t("Due Today") : formatted)
            );
        },
    });

    field_registry
        .add("ssi_workspace_activity_document", ActivityDocument)
        .add("ssi_workspace_activity_type", ActivityType)
        .add("ssi_workspace_activity_deadline", ActivityDeadline);

    return {
        ActivityDocument: ActivityDocument,
        ActivityType: ActivityType,
        ActivityDeadline: ActivityDeadline,
    };
});
