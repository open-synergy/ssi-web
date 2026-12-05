# Copyright 2026 OpenSynergy Indonesia
# Copyright 2026 PT. Simetri Sinergi Indonesia
# License AGPL-3.0 or later (http://www.gnu.org/licenses/AGPL).

from odoo import _, api, fields, models
from odoo.exceptions import ValidationError


class WorkspaceMenu(models.Model):
    """Assign one menu to the users and groups that see it as a tile.

    The "My Workspace" screen shows one tile per record of this model.
    A record points to a single menu and lists the users and the groups
    it is assigned to; a user sees the tile when the user is listed
    directly or belongs to one of the listed groups.

    Records are configuration data kept under the Settings menu, so
    every internal user can read them and only the administrator can
    change them.
    """

    _name = "workspace_menu"
    _description = "Workspace Menu"
    _rec_name = "menu_id"
    _order = "sequence, id"

    menu_id = fields.Many2one(
        comodel_name="ir.ui.menu",
        string="Menu",
        required=True,
        ondelete="cascade",
        domain=[("action", "!=", False)],
        help="Menu shown as a tile. Only menus that open an action can be "
        "assigned, because the tile opens that action.",
    )
    user_ids = fields.Many2many(
        comodel_name="res.users",
        relation="rel_workspace_menu_2_user",
        column1="workspace_menu_id",
        column2="user_id",
        string="Users",
        help="Users who get this menu as a tile in their workspace.",
    )
    group_ids = fields.Many2many(
        comodel_name="res.groups",
        relation="rel_workspace_menu_2_group",
        column1="workspace_menu_id",
        column2="group_id",
        string="Groups",
        help="Every member of these groups gets this menu as a tile in "
        "their workspace, in addition to the users listed above.",
    )
    sequence = fields.Integer(
        string="Sequence",
        default=10,
        help="Order of the tile on the workspace screen. Lower values " "come first.",
    )

    @api.constrains("menu_id")
    def _check_menu_id_action(self):
        """Reject a menu that does not open an action.

        The domain of ``menu_id`` is not enforced by the server, so the
        rule is checked here.

        :raises ValidationError: when the menu has no action
        """
        for record in self.sudo():
            if not record._check_menu_id_action_condition():
                error_message = """
Context: Assign a menu to the workspace
Database ID: %s
Problem: Menu %s does not open an action
Solution: Choose a menu that opens an action
""" % (
                    record.id,
                    record.menu_id.display_name,
                )
                raise ValidationError(_(error_message))

    def _check_menu_id_action_condition(self):
        """Tell whether the menu of this record opens an action.

        Extension point: override to relax or tighten the rule without
        touching the error message.

        :return: True when valid; never raises
        """
        self.ensure_one()
        if not self.menu_id:
            return True
        return bool(self.menu_id.action)

    @api.constrains("menu_id")
    def _check_menu_id_unique(self):
        """Reject a menu that is already assigned by another record.

        The rule is an ORM constraint instead of an SQL constraint so
        that glue modules can override its condition.

        :raises ValidationError: when another record holds the same menu
        """
        for record in self.sudo():
            if not record._check_menu_id_unique_condition():
                error_message = """
Context: Assign a menu to the workspace
Database ID: %s
Problem: Menu %s is already assigned in another record
Solution: Edit the existing record instead of creating a new one
""" % (
                    record.id,
                    record.menu_id.display_name,
                )
                raise ValidationError(_(error_message))

    def _check_menu_id_unique_condition(self):
        """Tell whether no other record holds the menu of this record.

        Extension point: override to relax or tighten the rule without
        touching the error message.

        :return: True when valid; never raises
        """
        self.ensure_one()
        if not self.menu_id:
            return True
        other_count = self.search_count(
            [
                ("menu_id", "=", self.menu_id.id),
                ("id", "!=", self.id),
            ]
        )
        return other_count == 0

    @api.model
    def get_workspace_tiles(self):
        """Return the tiles of the workspace screen for the current user.

        A record is taken when the current user is listed in ``user_ids``
        or when ``group_ids`` intersects the groups of the user. Records
        come in ``sequence, id`` order, and each menu appears once. A
        menu is kept only when the menu and every ancestor in its
        ``parent_path`` are visible to the user, and the menu still has
        an action: core only checks the ancestors of a menu that has no
        action itself.

        The icon of a tile is the ``web_icon_data`` of the menu, falling
        back to the one of the root menu of its tree, and to ``False``
        when both are empty; the client then draws a placeholder icon.

        :return: list of dicts with the keys ``menu_id``, ``name``,
            ``action_id``, ``root_menu_id`` and ``web_icon_data``
        """
        user = self.env.user
        assignments = self.search(
            [
                "|",
                ("user_ids", "in", user.id),
                ("group_ids", "in", user.groups_id.ids),
            ]
        )
        menus = assignments.mapped("menu_id")
        menu_model = self.env["ir.ui.menu"]
        path_ids = set()
        for menu in menus:
            path_ids.update(self._get_menu_path_ids(menu))
        visible_ids = set(menu_model.browse(path_ids)._filter_visible_menus().ids)
        result = []
        for menu in menus:
            path = self._get_menu_path_ids(menu)
            if not menu.action or not set(path) <= visible_ids:
                continue
            root = menu_model.browse(path[0])
            result.append(
                {
                    "menu_id": menu.id,
                    "name": menu.name,
                    "action_id": menu.action.id,
                    "root_menu_id": root.id,
                    "web_icon_data": self._get_menu_icon(menu, root),
                }
            )
        return result

    @api.model
    def _get_menu_path_ids(self, menu):
        """Return the ids of a menu and of its ancestors, root first.

        :param menu: an ``ir.ui.menu`` record
        :return: list of menu ids ending with the id of ``menu``
        """
        return [int(menu_id) for menu_id in menu.parent_path.split("/") if menu_id]

    @api.model
    def _get_menu_icon(self, menu, root):
        """Pick the icon of a tile.

        :param menu: the ``ir.ui.menu`` record shown by the tile
        :param root: the root ``ir.ui.menu`` record of its tree
        :return: the icon as a base64 string, or ``False`` when neither
            the menu nor its root has one
        """
        icon = menu.web_icon_data or root.web_icon_data
        if not icon:
            return False
        if isinstance(icon, bytes):
            icon = icon.decode("ascii")
        return icon
