# Copyright 2026 OpenSynergy Indonesia
# Copyright 2026 PT. Simetri Sinergi Indonesia
# License AGPL-3.0 or later (http://www.gnu.org/licenses/AGPL).

from odoo_yaml_test import YamlTransactionCase

from odoo.tests import tagged


@tagged("post_install", "-at_install")
class TestWorkspaceMenu(YamlTransactionCase):
    """Cover the ``workspace_menu`` model and the menu data of the module."""

    def test_workspace_menu(self):
        """Run the assignment, constraint and menu data scenarios."""
        self.run_yaml_scenario("test_data_workspace_menu.yaml")
