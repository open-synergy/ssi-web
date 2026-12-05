# Copyright 2026 OpenSynergy Indonesia
# Copyright 2026 PT. Simetri Sinergi Indonesia
# License AGPL-3.0 or later (http://www.gnu.org/licenses/AGPL).

import json

from lxml import etree
from odoo_yaml_test import YamlTransactionCase

from odoo.tests import tagged

TREE_REF = "ssi_web_workspace.mail_activity_view_tree_workspace"
SEARCH_REF = "ssi_web_workspace.mail_activity_view_search_workspace"
FILTERS = {
    "activities_overdue": "Overdue",
    "activities_today": "Today",
    "activities_upcoming_all": "Upcoming",
}
WIDGETS = {
    "res_name": "ssi_workspace_activity_document",
    "activity_type_id": "ssi_workspace_activity_type",
    "date_deadline": "ssi_workspace_activity_deadline",
}


@tagged("post_install", "-at_install")
class TestWorkspaceActivityViews(YamlTransactionCase):
    """Cover the two ``mail.activity`` views of the My Workspace screen.

    Every method here is pure Python — trigger P1 (L-01: the values
    under test are the return value of ``fields_view_get`` and of
    ``default_view``, and ``action: call`` of the YAML runner discards
    return values) and P4 (L-08: the arch is matched against a pattern,
    which ``assert`` of the YAML runner cannot express).
    """

    def _get_view(self, view_type, ref_key=None, ref=None):
        """Load a ``mail.activity`` view the way the web client does.

        :param view_type: ``tree`` or ``search``
        :param ref_key: context key that selects the view, if any
        :param ref: xmlid given to ``ref_key``
        :return: the dict returned by ``fields_view_get``
        """
        model = self.env["mail.activity"]
        if ref_key:
            model = model.with_context(**{ref_key: ref})
        return model.fields_view_get(view_type=view_type)

    def _get_filter_nodes(self, view):
        """Return the activity filters of a search view.

        :param view: the dict returned by ``fields_view_get``
        :return: dict of the filter nodes, keyed by filter name
        """
        root = etree.fromstring(view["arch"])
        return {
            node.get("name"): node
            for node in root.iter("filter")
            if node.get("name") in FILTERS
        }

    def test_default_views_unchanged(self):
        """Keep the core views as the default views of the model.

        Pure Python -- trigger P1 (L-01: ``default_view`` returns the
        id that is asserted, and ``action: call`` discards it).
        """
        view_model = self.env["ir.ui.view"]
        self.assertEqual(
            view_model.default_view("mail.activity", "tree"),
            self.env.ref("mail.mail_activity_view_tree").id,
        )
        self.assertEqual(
            view_model.default_view("mail.activity", "search"),
            self.env.ref("mail.mail_activity_view_search").id,
        )

    def test_tree_view_ref(self):
        """Load the module's list view through ``tree_view_ref``.

        Pure Python -- trigger P4 (L-08: the arch is matched against
        a pattern, not compared to a value).
        """
        view = self._get_view("tree", "tree_view_ref", TREE_REF)
        self.assertEqual(view["view_id"], self.env.ref(TREE_REF).id)
        root = etree.fromstring(view["arch"])
        self.assertEqual(root.get("limit"), "10")
        for name in ("res_model", "res_id"):
            self.assertTrue(root.xpath("//field[@name='%s']" % name))

    def test_tree_has_no_row_decoration(self):
        """Drop the row colouring of the core list view.

        Pure Python -- trigger P4 (L-08: the arch is matched against
        a pattern, not compared to a value).
        """
        view = self._get_view("tree", "tree_view_ref", TREE_REF)
        root = etree.fromstring(view["arch"])
        self.assertIsNone(root.get("decoration-danger"))
        self.assertIsNone(root.get("decoration-success"))

    def test_tree_cell_widgets(self):
        """Set the three cell widgets on the list view.

        Pure Python -- trigger P4 (L-08: the arch is matched against
        a pattern, not compared to a value).
        """
        view = self._get_view("tree", "tree_view_ref", TREE_REF)
        root = etree.fromstring(view["arch"])
        for name, widget in WIDGETS.items():
            nodes = root.xpath("//field[@name='%s']" % name)
            self.assertEqual(len(nodes), 1)
            self.assertEqual(nodes[0].get("widget"), widget)

    def test_tree_widget_source_fields(self):
        """Keep the source fields of the widgets as hidden columns.

        Pure Python -- trigger P4 (L-08: the arch is matched against
        a pattern, not compared to a value).
        """
        view = self._get_view("tree", "tree_view_ref", TREE_REF)
        root = etree.fromstring(view["arch"])
        for name in ("res_model_id", "icon"):
            nodes = root.xpath("//field[@name='%s']" % name)
            self.assertEqual(len(nodes), 1)
            modifiers = json.loads(nodes[0].get("modifiers") or "{}")
            self.assertTrue(modifiers.get("column_invisible"))

    def test_core_tree_keeps_row_decoration(self):
        """Keep the row colouring in the core list view.

        Pure Python -- trigger P4 (L-08: the arch is matched against
        a pattern, not compared to a value).
        """
        view = self._get_view("tree")
        root = etree.fromstring(view["arch"])
        self.assertTrue(root.get("decoration-danger"))
        self.assertTrue(root.get("decoration-success"))

    def test_search_view_ref_shows_filters(self):
        """Show the three activity filters in the module's search view.

        Pure Python -- trigger P4 (L-08: the arch is matched against
        a pattern, not compared to a value).
        """
        view = self._get_view("search", "search_view_ref", SEARCH_REF)
        self.assertEqual(view["view_id"], self.env.ref(SEARCH_REF).id)
        nodes = self._get_filter_nodes(view)
        self.assertEqual(set(nodes), set(FILTERS))
        for name, label in FILTERS.items():
            self.assertEqual(nodes[name].get("string"), label)
            modifiers = json.loads(nodes[name].get("modifiers") or "{}")
            self.assertFalse(modifiers.get("invisible"))

    def test_core_search_view_keeps_hidden_filters(self):
        """Keep the activity filters hidden in the core search view.

        Pure Python -- trigger P4 (L-08: the arch is matched against
        a pattern, not compared to a value).
        """
        view = self._get_view("search")
        nodes = self._get_filter_nodes(view)
        self.assertEqual(set(nodes), set(FILTERS))
        for node in nodes.values():
            modifiers = json.loads(node.get("modifiers") or "{}")
            self.assertTrue(modifiers.get("invisible"))
