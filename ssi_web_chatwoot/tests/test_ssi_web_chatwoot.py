# Copyright 2026 OpenSynergy Indonesia
# Copyright 2026 PT. Simetri Sinergi Indonesia
# License AGPL-3.0 or later (http://www.gnu.org/licenses/agpl).

from odoo_yaml_test import YamlTransactionCase

from odoo.tests import tagged


@tagged("post_install", "-at_install")
class TestSsiWebChatwoot(YamlTransactionCase):
    """Unit tests for the ``chatwoot_configuration`` model."""

    def test_ssi_web_chatwoot(self):
        """Run the YAML scenarios of the module."""
        self.run_yaml_scenario("test_data_ssi_web_chatwoot.yaml")

    def test_get_widget_settings_enabled(self):
        """Enable the widget without leaking the HMAC token.

        Pure Python (P1, L-01): the returned dict cannot be stored by a
        YAML ``call`` step.
        """
        self.env["chatwoot_configuration"].create(
            {
                "name": "Active Configuration",
                "code": "/",
                "base_url": "https://chat.example.com",
                "website_token": "active-website-token",
                "hmac_token": "super-secret-hmac",
                "identity_validation_ok": True,
                "active": True,
                "company_id": self.env.company.id,
            }
        )
        settings = self.env["chatwoot_configuration"].get_widget_settings()
        self.assertTrue(settings["enabled"])
        self.assertNotIn("hmac_token", settings)
        self.assertNotIn("hmac_token", settings["user"])
        self.assertTrue(settings["user"]["identifier_hash"])

    def test_get_widget_settings_disabled(self):
        """Disable the widget when no configuration is active.

        Pure Python (P1, L-01): the returned dict cannot be stored by a
        YAML ``call`` step.
        """
        settings = self.env["chatwoot_configuration"].get_widget_settings()
        self.assertFalse(settings["enabled"])
