odoo.define("ssi_web_inbox.mail_message_tour", function (require) {
    "use strict";

    const tour = require("web_tour.tour");

    // Row of the message prepared by the Python test.
    const row = ".o_InboxAction .o_InboxMessageRow:contains(Inbox tour message)";

    // IK: docs/mail_message/01-read-inbox.md
    // No "url" option on purpose: in 14.0 it reloads the page to that address
    // and drops the "#action=..." hash opened by start_tour().
    tour.register(
        "ssi_web_inbox_mail_message_read_inbox",
        {
            test: true,
        },
        [
            // Flow 1 - Open the Discuss menu. The tour starts on another
            // screen, so that the inbox seen afterwards is the one opened by
            // this menu click and not the landing action of the user.
            Object.assign(
                {extra_trigger: ".o_list_view"},
                tour.stepUtils.showAppsMenuItem()
            ),
            {
                content: "Open the Discuss menu",
                trigger: '.o_app[data-menu-xmlid="mail.menu_root_discuss"]',
            },

            // Flow 2 - Find the unread message in the Inbox mailbox
            {
                content: "The unread message is listed in the Inbox",
                trigger: row + ".o-unread",
                run: function () {
                    // Assertion only; do not trigger the default click action.
                },
            },

            // Flow 3 - Click the message row
            {
                content: "Click the message row",
                trigger: row + ".o-unread .o_InboxMessageRow_summary",
            },

            // Post-Condition - The message is displayed and marked as read
            {
                content: "The full message is displayed and the row is read",
                trigger:
                    row +
                    ".o-open:not(.o-unread) .o_InboxMessageRow_content .o_Message",
                run: function () {
                    // Assertion only; do not trigger the default click action.
                },
            },
        ]
    );
});
