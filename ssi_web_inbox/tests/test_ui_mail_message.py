# Copyright 2027 OpenSynergy Indonesia
# Copyright 2027 PT. Simetri Sinergi Indonesia
# License AGPL-3.0 or later (http://www.gnu.org/licenses/AGPL).

# HttpSavepointCase, not HttpCase: on 14.0 only the former has ``cls.env``.
from odoo.tests import HttpSavepointCase, tagged


@tagged("post_install", "-at_install")
class TestUiMailMessage(HttpSavepointCase):
    """Tour tests for the ``mail.message`` work instructions."""

    @classmethod
    def setUpClass(cls):
        """Put an unread message in the Inbox of the tour user.

        The message notifies ``base.user_admin`` through an ``inbox``
        notification, which is what lists it in the Inbox mailbox. Its
        body is the text the tour looks the row up with.
        """
        super().setUpClass()
        admin = cls.env.ref("base.user_admin")
        partner = cls.env["res.partner"].create({"name": "Inbox Tour Partner"})
        cls.env["mail.message"].create(
            {
                "model": "res.partner",
                "res_id": partner.id,
                "author_id": partner.id,
                "message_type": "comment",
                "subtype_id": cls.env.ref("mail.mt_comment").id,
                "body": "<p>Inbox tour message</p>",
                "notification_ids": [
                    (
                        0,
                        0,
                        {
                            "res_partner_id": admin.partner_id.id,
                            "notification_type": "inbox",
                        },
                    )
                ],
            }
        )

    def test_read_inbox(self):
        """Run the read inbox tour for ``mail.message``.

        IK: docs/mail_message/01-read-inbox.md
        """
        self.start_tour(
            "/web#action=base.action_res_users",
            "ssi_web_inbox_mail_message_read_inbox",
            login="admin",
        )
