odoo.define("ssi_web_workspace.workspace_menu_tour", function (require) {
    "use strict";

    const tour = require("web_tour.tour");

    // IK: docs/workspace_menu/01-create.md
    tour.register(
        "ssi_web_workspace_workspace_menu_create",
        {
            test: true,
            url: "/web",
        },
        [
            tour.stepUtils.showAppsMenuItem(),
            {
                content: "Open the Settings app",
                trigger: '.o_app[data-menu-xmlid="base.menu_administration"]',
            },
            {
                content: "Open the Users & Companies menu",
                trigger: '.o_menu_sections [data-menu-xmlid="base.menu_users"]',
            },
            {
                content: "Open the Workspace Menus menu",
                trigger:
                    '.o_menu_sections [data-menu-xmlid="ssi_web_workspace.workspace_menu_menu"]',
            },
            {
                content: "Workspace Menus list is displayed",
                trigger:
                    ".o_control_panel .breadcrumb-item.active:contains(Workspace Menus)",
                extra_trigger: ".o_list_view",
                run: function () {
                    // Assertion only; do not trigger the default click action.
                },
            },
            {
                content: "Click Create",
                trigger: ".o_list_button_add",
                extra_trigger: ".o_list_view",
            },
            {
                content: "Form is open in edit mode",
                trigger: ".o_form_view.o_form_editable",
                run: function () {
                    // Assertion only; do not trigger the default click action.
                },
            },
            {
                content: "Fill in the Menu",
                trigger: ".o_field_many2one[name='menu_id'] input",
                extra_trigger: ".o_form_view.o_form_editable",
                run: "text Workspace Tour Menu",
            },
            {
                content: "Pick the menu from the dropdown",
                trigger:
                    ".ui-autocomplete .ui-menu-item a:contains(Workspace Tour Menu)",
                in_modal: false,
            },
            {
                content: "Save the record",
                trigger: ".o_form_button_save",
            },
            {
                content: "Record is saved",
                trigger: ".o_form_view.o_form_readonly",
                run: function () {
                    // Assertion only; do not trigger the default click action.
                },
            },
        ]
    );
});
