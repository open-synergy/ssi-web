# Copyright 2024 OpenSynergy Indonesia
# Copyright 2024 PT. Simetri Sinergi Indonesia
# License LGPL-3.0 or later (http://www.gnu.org/licenses/lgpl).

from odoo_yaml_test import YamlTransactionCase

from odoo.tests import tagged


@tagged("post_install", "-at_install")
class TestSsiWebEditAttachmentName(YamlTransactionCase):
    """Cover the installation of ``ssi_web_edit_attachment_name``."""

    def test_ssi_web_edit_attachment_name(self):
        """Run the scenario checking that the module is installed."""
        self.run_yaml_scenario("test_data_ssi_web_edit_attachment_name.yaml")
