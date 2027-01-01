# Copyright 2027 OpenSynergy Indonesia
# Copyright 2027 PT. Simetri Sinergi Indonesia
# License AGPL-3.0 or later (http://www.gnu.org/licenses/agpl).

# HttpSavepointCase, not HttpCase: on 14.0 only the former has ``cls.env``.
from odoo.tests import HttpSavepointCase, tagged


@tagged("post_install", "-at_install")
class TestUiChatwootConfiguration(HttpSavepointCase):
    """Tour tests for the ``chatwoot_configuration`` work instructions."""

    @classmethod
    def setUpClass(cls):
        """Create the records used by the edit and delete tours.

        Each record belongs to its own company: it stays active (visible in
        the list) without enabling the systray of the admin user, which
        would load the remote Chatwoot SDK, and without blocking the create
        tour. The spare record keeps the form open after the delete tour
        removes its target, so the tour can return by breadcrumb.
        """
        super().setUpClass()
        for name in ("Tour Spare Config", "Tour Edit Config", "Tour Delete Config"):
            company = cls.env["res.company"].create({"name": "%s Company" % name})
            cls.env["chatwoot_configuration"].create(
                {
                    "name": name,
                    "code": "/",
                    "base_url": "https://chat.example.com",
                    "website_token": "tour-website-token",
                    "company_id": company.id,
                }
            )

    def test_create(self):
        """Run the create tour for ``chatwoot_configuration``.

        IK: docs/chatwoot_configuration/01-create.md
        """
        self.start_tour(
            "/web?debug=1",
            "ssi_web_chatwoot_chatwoot_configuration_create",
            login="admin",
        )

    def test_edit(self):
        """Run the edit tour for ``chatwoot_configuration``.

        IK: docs/chatwoot_configuration/02-edit.md
        """
        self.start_tour(
            "/web?debug=1",
            "ssi_web_chatwoot_chatwoot_configuration_edit",
            login="admin",
        )

    def test_delete(self):
        """Run the delete tour for ``chatwoot_configuration``.

        IK: docs/chatwoot_configuration/03-delete.md
        """
        self.start_tour(
            "/web?debug=1",
            "ssi_web_chatwoot_chatwoot_configuration_delete",
            login="admin",
        )
