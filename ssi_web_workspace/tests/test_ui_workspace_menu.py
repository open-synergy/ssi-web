# Copyright 2026 OpenSynergy Indonesia
# Copyright 2026 PT. Simetri Sinergi Indonesia
# License AGPL-3.0 or later (http://www.gnu.org/licenses/AGPL).

# HttpSavepointCase, not HttpCase: on 14.0 only the former has ``cls.env``.
from odoo.tests import HttpSavepointCase, tagged


@tagged("post_install", "-at_install")
class TestUiWorkspaceMenu(HttpSavepointCase):
    """Tour tests for the ``workspace_menu`` work instructions."""

    @classmethod
    def setUpClass(cls):
        """Create the menu the create tour assigns to the workspace.

        The tour picks this menu from the many2one dropdown, so its name
        must stay identical to the one typed in the tour. It opens an
        action, as the Menu field of ``workspace_menu`` requires.
        """
        super().setUpClass()
        action = cls.env.ref("ssi_web_workspace.action_workspace")
        cls.menu = cls.env["ir.ui.menu"].create(
            {
                "name": "Workspace Tour Menu",
                "parent_id": cls.env.ref("base.menu_users").id,
                "action": "%s,%s" % (action._name, action.id),
            }
        )

    def test_create(self):
        """Run the create tour for ``workspace_menu``.

        IK: docs/workspace_menu/01-create.md
        """
        self.start_tour(
            "/web", "ssi_web_workspace_workspace_menu_create", login="admin"
        )
