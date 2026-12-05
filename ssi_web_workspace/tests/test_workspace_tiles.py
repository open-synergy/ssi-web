# Copyright 2026 OpenSynergy Indonesia
# Copyright 2026 PT. Simetri Sinergi Indonesia
# License AGPL-3.0 or later (http://www.gnu.org/licenses/AGPL).

import base64

from odoo_yaml_test import YamlTransactionCase

from odoo.tests import tagged


@tagged("post_install", "-at_install")
class TestWorkspaceTiles(YamlTransactionCase):
    """Cover ``workspace_menu.get_workspace_tiles`` for a regular user.

    Every method here is pure Python — trigger P1 (L-01: the values
    under test are the return value of ``get_workspace_tiles``, and
    ``action: call`` of the YAML runner discards return values). The
    tiles are always read ``with_user`` an internal user who is not in
    ``base.group_system``, so the record rules and the menu visibility
    of a real user apply.
    """

    def setUp(self):
        """Create the user, the groups and a menu tree to assign.

        The tree is a root folder with four leaf menus, all opening the
        workspace client action. ``user`` belongs to ``group`` and to no
        other group created here.
        """
        super().setUp()
        self.action = self.env.ref("ssi_web_workspace.action_workspace")
        self.group_user = self.env.ref("base.group_user")
        self.group = self.env["res.groups"].create({"name": "Workspace Test Group"})
        self.group_other = self.env["res.groups"].create(
            {"name": "Workspace Other Group"}
        )
        self.group_secret = self.env["res.groups"].create(
            {"name": "Workspace Secret Group"}
        )
        self.user = self.env["res.users"].create(
            {
                "name": "Workspace Test User",
                "login": "workspace_test_user",
                "groups_id": [(6, 0, [self.group_user.id, self.group.id])],
            }
        )
        self.root = self._create_menu("Workspace Test Root", action=False)
        self.menu_1 = self._create_menu("Workspace Test M1", parent=self.root)
        self.menu_2 = self._create_menu("Workspace Test M2", parent=self.root)
        self.menu_3 = self._create_menu("Workspace Test M3", parent=self.root)
        self.menu_4 = self._create_menu("Workspace Test M4", parent=self.root)

    def _create_menu(self, name, parent=None, action=True, **values):
        """Create a test menu.

        :param name: name of the menu
        :param parent: parent ``ir.ui.menu`` record, none for a root
        :param action: whether the menu opens the workspace action
        :param values: extra values for ``ir.ui.menu.create``
        :return: the created ``ir.ui.menu`` record
        """
        vals = {"name": name, "parent_id": parent.id if parent else False}
        if action:
            vals["action"] = "%s,%s" % (self.action._name, self.action.id)
        vals.update(values)
        return self.env["ir.ui.menu"].create(vals)

    def _assign(self, menu, sequence=10, users=None, groups=None):
        """Create a ``workspace_menu`` assignment.

        :param menu: the ``ir.ui.menu`` record to assign
        :param sequence: sequence of the assignment
        :param users: ``res.users`` records the menu is assigned to
        :param groups: ``res.groups`` records the menu is assigned to
        :return: the created ``workspace_menu`` record
        """
        users = users or self.env["res.users"]
        groups = groups or self.env["res.groups"]
        return self.env["workspace_menu"].create(
            {
                "menu_id": menu.id,
                "sequence": sequence,
                "user_ids": [(6, 0, users.ids)],
                "group_ids": [(6, 0, groups.ids)],
            }
        )

    def _get_tiles(self):
        """Return the tiles of ``self.user``.

        :return: the list returned by ``get_workspace_tiles``
        """
        return self.env["workspace_menu"].with_user(self.user).get_workspace_tiles()

    def test_tiles_union_order_and_uniqueness(self):
        """Assert the tiles merge user and group assignments in order.

        Pure Python, trigger P1 (L-01: the return value is the subject).

        The user holds M1 directly (sequence 20), M2 through the group
        (sequence 10) and M3 both ways (sequence 30), so the tiles are
        ``[M2, M1, M3]`` without duplicates. M4 is assigned to a group
        the user does not belong to and must not appear.
        """
        self._assign(self.menu_1, sequence=20, users=self.user)
        self._assign(self.menu_2, sequence=10, groups=self.group)
        self._assign(self.menu_3, sequence=30, users=self.user, groups=self.group)
        self._assign(self.menu_4, sequence=5, groups=self.group_other)
        tiles = self._get_tiles()
        self.assertEqual(
            [tile["menu_id"] for tile in tiles],
            [self.menu_2.id, self.menu_1.id, self.menu_3.id],
        )

    def test_tile_payload(self):
        """Assert a tile carries the name, action and root of its menu.

        Pure Python, trigger P1 (L-01: the return value is the subject).
        """
        self._assign(self.menu_1, users=self.user)
        tiles = self._get_tiles()
        self.assertEqual(len(tiles), 1)
        tile = tiles[0]
        self.assertEqual(tile["menu_id"], self.menu_1.id)
        self.assertEqual(tile["name"], "Workspace Test M1")
        self.assertEqual(tile["action_id"], self.action.id)
        self.assertEqual(tile["root_menu_id"], self.root.id)

    def test_menu_with_unseen_group_is_hidden(self):
        """Assert a menu restricted to a group of the user is hidden.

        Pure Python, trigger P1 (L-01: the return value is the subject).

        M1 is limited to a group the user does not hold. M2 stays
        visible, so the tile list proves that only M1 was dropped.
        """
        self.menu_1.write({"groups_id": [(6, 0, [self.group_secret.id])]})
        self._assign(self.menu_1, users=self.user)
        self._assign(self.menu_2, users=self.user)
        tiles = self._get_tiles()
        self.assertEqual([tile["menu_id"] for tile in tiles], [self.menu_2.id])

    def test_menu_under_hidden_folder_is_hidden(self):
        """Assert a menu whose folder is hidden is hidden as well.

        Pure Python, trigger P1 (L-01: the return value is the subject).

        Core does not check the folders above a menu that has an action,
        so the leaf is visible by itself; the tile list must still drop
        it because its folder is restricted to a group the user lacks.
        """
        folder = self._create_menu(
            "Workspace Test Folder",
            parent=self.root,
            action=False,
            groups_id=[(6, 0, [self.group_secret.id])],
        )
        leaf = self._create_menu("Workspace Test Leaf", parent=folder)
        self._assign(leaf, users=self.user)
        self._assign(self.menu_1, users=self.user)
        tiles = self._get_tiles()
        self.assertEqual([tile["menu_id"] for tile in tiles], [self.menu_1.id])

    def test_icon_of_submenu_falls_back_to_root(self):
        """Assert icons come from the menu, then its root, then ``False``.

        Pure Python, trigger P1 (L-01: the return value is the subject).

        M1 has no icon and its root has one, so M1 takes the icon of the
        root. M2 has an icon of its own. A second tree without any icon
        gives ``False``.
        """
        root_icon = base64.b64encode(b"root-icon").decode()
        own_icon = base64.b64encode(b"own-icon").decode()
        self.root.write({"web_icon_data": root_icon})
        self.menu_2.write({"web_icon_data": own_icon})
        plain_root = self._create_menu("Workspace Plain Root", action=False)
        plain_leaf = self._create_menu("Workspace Plain Leaf", parent=plain_root)
        self._assign(self.menu_1, sequence=1, users=self.user)
        self._assign(self.menu_2, sequence=2, users=self.user)
        self._assign(plain_leaf, sequence=3, users=self.user)
        tiles = {tile["menu_id"]: tile for tile in self._get_tiles()}
        self.assertEqual(tiles[self.menu_1.id]["web_icon_data"], root_icon)
        self.assertEqual(tiles[self.menu_1.id]["root_menu_id"], self.root.id)
        self.assertEqual(tiles[self.menu_2.id]["web_icon_data"], own_icon)
        self.assertFalse(tiles[plain_leaf.id]["web_icon_data"])
        self.assertEqual(tiles[plain_leaf.id]["root_menu_id"], plain_root.id)

    def test_root_menu_keeps_its_own_icon(self):
        """Assert a root menu with an icon shows that icon.

        Pure Python, trigger P1 (L-01: the return value is the subject).

        The assigned menu is itself the root of its tree, so the tile
        icon is its own and ``root_menu_id`` is its own id.
        """
        icon = base64.b64encode(b"self-icon").decode()
        root = self._create_menu("Workspace Own Root", web_icon_data=icon)
        self._assign(root, users=self.user)
        tiles = self._get_tiles()
        self.assertEqual(len(tiles), 1)
        self.assertEqual(tiles[0]["web_icon_data"], icon)
        self.assertEqual(tiles[0]["root_menu_id"], root.id)
