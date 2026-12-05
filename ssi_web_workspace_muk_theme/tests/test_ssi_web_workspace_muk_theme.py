# Copyright 2026 OpenSynergy Indonesia
# Copyright 2026 PT. Simetri Sinergi Indonesia
# License AGPL-3.0 or later (http://www.gnu.org/licenses/AGPL).

from odoo_yaml_test import YamlTransactionCase

from odoo.tests import tagged


@tagged("post_install", "-at_install")
class TestSsiWebWorkspaceMukTheme(YamlTransactionCase):
    """Cover the server side footprint of the MuK glue module.

    The module ships no model, so what is verifiable through the YAML
    runner is that it installs on its own and that its asset template
    extends the backend bundle.
    """

    def test_ssi_web_workspace_muk_theme(self):
        """Run the installation and asset registration scenarios."""
        self.run_yaml_scenario("test_data_ssi_web_workspace_muk_theme.yaml")
