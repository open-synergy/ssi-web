odoo.define("ssi_web_chatwoot.chatwoot_configuration_tour", function (require) {
    "use strict";

    const tour = require("web_tour.tour");

    // IK: docs/chatwoot_configuration/01-create.md
    tour.register(
        "ssi_web_chatwoot_chatwoot_configuration_create",
        {
            test: true,
            url: "/web?debug=1",
        },
        [
            tour.stepUtils.showAppsMenuItem(),
            {
                content: "Open the Settings app",
                trigger: '.o_app[data-menu-xmlid="base.menu_administration"]',
            },
            {
                content: "Open the Technical menu",
                trigger: '.o_menu_sections [data-menu-xmlid="base.menu_custom"]',
            },
            {
                content: "Open the Chatwoot Configuration menu",
                trigger:
                    '.o_menu_sections [data-menu-xmlid="ssi_web_chatwoot.chatwoot_configuration_menu"]',
            },
            {
                content: "Chatwoot Configuration list is displayed",
                trigger:
                    ".o_control_panel .breadcrumb-item.active:contains(Chatwoot Configuration)",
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
                content: "Fill in the Name",
                trigger: ".o_field_widget[name='name']",
                extra_trigger: ".o_form_view.o_form_editable",
                run: "text Tour New Config",
            },
            {
                content: "Fill in the Code",
                trigger: ".o_field_widget[name='code']",
                extra_trigger: ".o_form_view.o_form_editable",
                run: "text /",
            },
            {
                content: "Open the Connection tab",
                trigger: ".o_notebook .nav-link:contains(Connection)",
            },
            {
                content: "Fill in the Base URL",
                trigger: ".o_field_widget[name='base_url']",
                extra_trigger: ".o_form_view.o_form_editable",
                run: "text https://chat.example.com",
            },
            {
                content: "Fill in the Website Token",
                trigger: ".o_field_widget[name='website_token']",
                extra_trigger: ".o_form_view.o_form_editable",
                run: "text tour-new-token",
            },
            {
                content: "Open the Widget tab",
                trigger: ".o_notebook .nav-link:contains(Widget)",
            },
            {
                content: "Widget settings are displayed",
                trigger: ".o_field_widget[name='widget_position']",
                run: function () {
                    // Assertion only; do not trigger the default click action.
                },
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

    // IK: docs/chatwoot_configuration/02-edit.md
    tour.register(
        "ssi_web_chatwoot_chatwoot_configuration_edit",
        {
            test: true,
            url: "/web?debug=1",
        },
        [
            tour.stepUtils.showAppsMenuItem(),
            {
                content: "Open the Settings app",
                trigger: '.o_app[data-menu-xmlid="base.menu_administration"]',
            },
            {
                content: "Open the Technical menu",
                trigger: '.o_menu_sections [data-menu-xmlid="base.menu_custom"]',
            },
            {
                content: "Open the Chatwoot Configuration menu",
                trigger:
                    '.o_menu_sections [data-menu-xmlid="ssi_web_chatwoot.chatwoot_configuration_menu"]',
            },
            {
                content: "Chatwoot Configuration list is displayed",
                trigger:
                    ".o_control_panel .breadcrumb-item.active:contains(Chatwoot Configuration)",
                extra_trigger: ".o_list_view",
                run: function () {
                    // Assertion only; do not trigger the default click action.
                },
            },
            {
                content: "Open the record",
                trigger: ".o_data_row .o_data_cell:contains(Tour Edit Config)",
                extra_trigger: ".o_list_view",
            },
            {
                content: "Click Edit",
                trigger: ".o_form_button_edit",
                extra_trigger: ".o_form_view.o_form_readonly",
            },
            {
                content: "Open the Widget tab",
                trigger: ".o_notebook .nav-link:contains(Widget)",
                extra_trigger: ".o_form_view.o_form_editable",
            },
            {
                content: "Change the Launcher Title",
                trigger: ".o_field_widget[name='launcher_title']",
                extra_trigger: ".o_form_view.o_form_editable",
                run: "text Tour Edited Title",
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

    // IK: docs/chatwoot_configuration/03-delete.md
    tour.register(
        "ssi_web_chatwoot_chatwoot_configuration_delete",
        {
            test: true,
            url: "/web?debug=1",
        },
        [
            tour.stepUtils.showAppsMenuItem(),
            {
                content: "Open the Settings app",
                trigger: '.o_app[data-menu-xmlid="base.menu_administration"]',
            },
            {
                content: "Open the Technical menu",
                trigger: '.o_menu_sections [data-menu-xmlid="base.menu_custom"]',
            },
            {
                content: "Open the Chatwoot Configuration menu",
                trigger:
                    '.o_menu_sections [data-menu-xmlid="ssi_web_chatwoot.chatwoot_configuration_menu"]',
            },
            {
                content: "Chatwoot Configuration list is displayed",
                trigger:
                    ".o_control_panel .breadcrumb-item.active:contains(Chatwoot Configuration)",
                extra_trigger: ".o_list_view",
                run: function () {
                    // Assertion only; do not trigger the default click action.
                },
            },
            {
                content: "Open the record",
                trigger: ".o_data_row .o_data_cell:contains(Tour Delete Config)",
                extra_trigger: ".o_list_view",
            },
            {
                content: "Open the Action menu",
                trigger: ".o_cp_action_menus button:contains(Action)",
                extra_trigger: ".o_form_view.o_form_readonly",
            },
            {
                content: "Click Delete",
                trigger: ".o_cp_action_menus .o_menu_item a",
                run: function () {
                    // Match the exact label among the Action menu items.
                    $(".o_cp_action_menus .o_menu_item a")
                        .filter(function () {
                            return $(this).text().trim() === "Delete";
                        })[0]
                        .click();
                },
            },
            {
                content: "Confirm the deletion",
                trigger: ".modal-footer button.btn-primary",
            },
            {
                content: "Go back to the list",
                trigger:
                    ".breadcrumb-item.o_back_button a:contains(Chatwoot Configuration)",
                extra_trigger:
                    "body:not(:has(.modal:visible)) .breadcrumb-item.active:not(:contains(Tour Delete Config))",
            },
            {
                content: "The record is no longer listed",
                trigger:
                    ".o_list_view:not(:has(.o_data_cell:contains(Tour Delete Config)))",
                extra_trigger:
                    ".o_control_panel .breadcrumb-item.active:contains(Chatwoot Configuration)",
                run: function () {
                    // Assertion only; do not trigger the default click action.
                },
            },
        ]
    );
});
