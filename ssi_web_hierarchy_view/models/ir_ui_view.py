# Copyright 2026 OpenSynergy Indonesia
# Copyright 2026 PT. Simetri Sinergi Indonesia
# License AGPL-3.0 or later (http://www.gnu.org/licenses/agpl).

from lxml import etree

from odoo import _, fields, models
from odoo.tools.view_validation import get_variable_names

from odoo.addons.base.models.ir_ui_view import NameManager

from .base import HIERARCHY_AGGREGATABLE_TYPES

# Attribute of a <field> child asking for the subtree total of that column
# to be shown on every parent row. Its value is the label of the grand
# total row, spelled exactly like the list view's own aggregate attribute.
AGGREGATE_ATTRIBUTE = "sum"

# Arch attributes naming a field of the view's own model. Both are
# registered on the name manager exactly like a <field> child, so the
# generic field-existence check already rejects an arch pointing at a field
# that does not exist, without any extra code in this module.
FIELD_ATTRIBUTES = [
    "child_field",
    "parent_field",
]

# Prefix of the row decoration attributes, the same one a list view uses.
DECORATION_PREFIX = "decoration-"

# Tag of a child layer: the records of ANOTHER model hanging under the
# rows of the layer above, through one x2many field of that layer.
LEVEL_TAG = "level"

# Field types a ``relation_field`` may have: the ones holding several
# records of the child layer for a single record of the layer above.
LEVEL_RELATION_TYPES = [
    "one2many",
    "many2many",
]

# Decoration suffixes the hierarchy tag accepts, exactly the ones
# ssi_web_gantt accepts. The order is the order the row classes are applied
# in, so a suffix listed later wins over an earlier one whenever several
# decorations light up on the same row.
DECORATION_SUFFIXES = [
    "danger",
    "warning",
    "info",
    "success",
    "primary",
    "secondary",
    "muted",
]


class IrUiView(models.Model):
    """
    Adds the ``hierarchy`` view type: a collapsible column tree that loads
    its children lazily, driven entirely by the ``child_field``/
    ``parent_field`` attributes of the arch rather than by a dedicated
    model.
    """

    _inherit = "ir.ui.view"

    type = fields.Selection(
        selection_add=[("hierarchy", "Hierarchy")],
        ondelete={"hierarchy": "cascade"},
    )

    def _postprocess_tag_hierarchy(self, node, name_manager, node_info):
        """Register the hierarchy tag's own attributes and validate its arch.

        ``child_field``/``parent_field`` name a field of the view's model,
        so both are registered on the name manager exactly like a
        ``<field>`` child: the generic field-existence check then rejects
        an arch that points at a field which does not exist, without any
        extra code here. The fields read by a ``decoration-*`` expression
        are registered the same way, so that they are fetched by the
        browser even when they are no column of the tree, and so is the
        currency field of a monetary column asking for a total.

        :param node: the ``<hierarchy>`` arch element
        :param name_manager: the view's ``NameManager``
        :param node_info: postprocessing info for this node
        """
        for attribute in FIELD_ATTRIBUTES:
            value = node.get(attribute)
            if value:
                name_manager.has_field(value, {})

        self._register_hierarchy_decoration_fields(node, name_manager)
        self._register_hierarchy_aggregate_fields(node, name_manager)

        if name_manager.validate:
            self._validate_hierarchy_fields(node, name_manager.Model)
            self._validate_hierarchy_decorations(node)
            self._validate_hierarchy_aggregates(node, name_manager.Model)

        self._prepare_hierarchy_levels(node, name_manager)

        node_info["editable"] = False

    def _prepare_hierarchy_levels(self, node, name_manager):
        """Get the ``<level>`` children of the tag ready to be processed.

        The number of columns of the tree is remembered on the name
        manager, since a level may not declare more fields than the tree
        has columns and a level is processed long after the arch of the
        tree was last looked at. It is also what tells a ``<level>`` of a
        hierarchy tag from any other tag of that name, which is left
        alone.

        Every ``<level>`` is moved behind the ``<field>`` children, so
        that it is processed last. A level registers its relation field
        on the name manager together with the sub-view it carries, and a
        ``<field>`` naming that very same field would otherwise register
        it afterwards, wiping the sub-view with an empty one.

        :param node: the ``<hierarchy>`` arch element
        :param name_manager: the view's ``NameManager``
        """
        columns = [
            child for child in node if child.tag == "field" and child.get("name")
        ]
        # A tree without any column still shows one: display_name.
        name_manager.hierarchy_columns = max(1, len(columns))
        for child in [item for item in node if item.tag == LEVEL_TAG]:
            node.append(child)

    def _postprocess_tag_level(self, node, name_manager, node_info):
        """Process a ``<level>`` and hand its sub-view to the layer above.

        The level is taken out of the arch of the layer above and its
        content processed against the model of the level, with a name
        manager of its own. The result is reported the way core reports
        the sub-view of an x2many field: under the ``views`` key of the
        relation field, here ``views["hierarchy"]``, so that a nested
        level lands under the relation field of the level it hangs in.

        At save time the level is validated. At read time a level that
        the user may not read is dropped together with everything it
        holds, so its arch never reaches that user.

        :param node: the ``<level>`` arch element
        :param name_manager: ``NameManager`` of the layer above
        :param node_info: postprocessing info for this node
        """
        parent = node.getparent()
        columns = getattr(name_manager, "hierarchy_columns", None)
        if parent is None or columns is None:
            # Not a level of a hierarchy tag, nothing to do with it.
            return
        # The content is processed below, against the model of the level.
        node_info["children"] = []

        if name_manager.validate:
            self._validate_hierarchy_level(node, name_manager, columns)
        elif not self._hierarchy_level_is_readable(node, name_manager):
            parent.remove(node)
            return

        sub_manager = NameManager(name_manager.validate, self.env[node.get("model")])
        sub_manager.hierarchy_columns = columns
        parent.remove(node)
        # The nested levels go last, for the very reason given in
        # _prepare_hierarchy_levels.
        for child in sorted(list(node), key=lambda item: item.tag == LEVEL_TAG):
            self.postprocess(child, ["hierarchy", LEVEL_TAG], False, sub_manager)
        sub_manager.check_view_fields(self)
        sub_manager.update_view_fields()
        name_manager.must_have_fields(sub_manager.mandatory_parent_fields)
        self._register_hierarchy_level(node, name_manager, sub_manager)

    def _register_hierarchy_level(self, node, name_manager, sub_manager):
        """Report the sub-view of a level on its relation field.

        Registering the relation field on the name manager of the layer
        above is also what makes ``fields_view_get`` report it, so the
        browser reads the ids of the children together with the record
        and knows whether a row has children without any further query.

        :param node: the ``<level>`` arch element, already processed
        :param name_manager: ``NameManager`` of the layer above
        :param sub_manager: ``NameManager`` of the level itself
        """
        relation_field = node.get("relation_field")
        known = name_manager.available_fields.get(relation_field, {})
        views = dict(known.get("views") or {})
        views["hierarchy"] = {
            "arch": etree.tostring(node, encoding="unicode").replace("\t", ""),
            "fields": sub_manager.available_fields,
        }
        name_manager.has_field(relation_field, {"views": views})

    def _hierarchy_level_problem(self, node, name_manager):
        """Tell what is wrong with the ``model``/``relation_field`` of a level.

        :param node: the ``<level>`` arch element
        :param name_manager: ``NameManager`` of the layer above
        :return: the problem as a sentence, empty when the level names an
            existing model and an x2many field of the layer above that
            points at it
        """
        model_name = node.get("model")
        if not model_name or model_name not in self.env:
            return "Attribute model %s of the level tag is not a model" % model_name
        relation_field = node.get("relation_field")
        field = name_manager.Model._fields.get(relation_field)
        if field is None:
            return "Attribute relation_field %s does not exist on model %s" % (
                relation_field,
                name_manager.Model._name,
            )
        if field.type not in LEVEL_RELATION_TYPES or field.comodel_name != model_name:
            return (
                "Attribute relation_field %s is not a one2many or many2many "
                "field of model %s pointing to %s"
            ) % (relation_field, name_manager.Model._name, model_name)
        return ""

    def _hierarchy_level_is_readable(self, node, name_manager):
        """Tell whether a level is well formed and readable by the user.

        :param node: the ``<level>`` arch element
        :param name_manager: ``NameManager`` of the layer above
        :return: ``False`` for a level that is malformed or whose model
            the current user has no read access to
        """
        if self._hierarchy_level_problem(node, name_manager):
            return False
        Model = self.env[node.get("model")].sudo(False)
        return Model.check_access_rights("read", raise_exception=False)

    def _validate_hierarchy_level(self, node, name_manager, columns):
        """Validate a ``<level>`` when the view is saved.

        The ``<field>`` children are validated against the model of the
        level by the name manager of that level, not here.

        :param node: the ``<level>`` arch element
        :param name_manager: ``NameManager`` of the layer above
        :param columns: number of columns of the tree
        """
        problem = self._hierarchy_level_problem(node, name_manager)
        if problem:
            self._raise_hierarchy_level_error(
                problem,
                "Set model to an existing model and relation_field to a "
                "one2many or many2many field of the layer above pointing to it",
            )

        for child in [node] + [item for item in node if item.tag == "field"]:
            for attribute in child.keys():
                if attribute == AGGREGATE_ATTRIBUTE or attribute.startswith(
                    DECORATION_PREFIX
                ):
                    self._raise_hierarchy_level_error(
                        "Attribute %s is not supported inside a level" % attribute,
                        "Remove %s from the level of model %s"
                        % (attribute, node.get("model")),
                    )

        count = len([item for item in node if item.tag == "field"])
        if count > columns:
            self._raise_hierarchy_level_error(
                "Level of model %s declares more fields (%s) than the "
                "hierarchy tag has columns (%s)" % (node.get("model"), count, columns),
                "Declare at most %s fields in the level, one per column" % columns,
            )

    def _raise_hierarchy_level_error(self, problem, solution):
        """Reject a ``<level>`` that cannot be shown.

        :param problem: what is wrong, as a sentence
        :param solution: how to fix it, as a sentence
        """
        error_message = _(
            """
Context: Validate hierarchy view architecture
Database ID: %s
Problem: %s
Solution: %s
"""
            % (self.id, problem, solution)
        )
        self.handle_view_error(error_message)

    def _hierarchy_aggregates(self, node):
        """Return the columns of the hierarchy tag asking for a total.

        :param node: the ``<hierarchy>`` arch element
        :return: dict ``{field_name: label}`` built from the ``<field>``
            children carrying a ``sum`` attribute, the field name being
            whatever ``name`` holds and not necessarily an existing field
        """
        aggregates = {}
        for child in node:
            if child.tag != "field":
                continue
            field_name = child.get("name")
            label = child.get(AGGREGATE_ATTRIBUTE)
            if field_name and label:
                aggregates[field_name] = label
        return aggregates

    def _register_hierarchy_aggregate_fields(self, node, name_manager):
        """Register the currency field of every monetary total column.

        A monetary value is formatted with the currency held by the
        ``currency_field`` the field itself declares, and that currency
        field is usually no column of the tree, so nothing else declares
        it. Registering it here makes ``fields_view_get`` report it, which
        is what the browser fetches.

        :param node: the ``<hierarchy>`` arch element
        :param name_manager: the view's ``NameManager``
        """
        model = name_manager.Model
        for field_name in self._hierarchy_aggregates(node):
            field = model._fields.get(field_name)
            if field is None or field.type != "monetary":
                continue
            currency_field = getattr(field, "currency_field", None)
            if currency_field and currency_field in model._fields:
                name_manager.has_field(currency_field, {})

    def _validate_hierarchy_aggregates(self, node, model):
        """Validate the ``sum`` attribute of the hierarchy columns.

        A total is computed server side by querying the column, so only a
        stored numeric field may carry ``sum``: a column of another type
        has no meaningful total and would silently show nothing at all,
        and a field that is not stored cannot be queried. A field that
        does not exist is left to the generic name manager check, which
        already reports "Field ... does not exist".

        :param node: the ``<hierarchy>`` arch element
        :param model: the recordset of the view's model
        """
        for field_name in self._hierarchy_aggregates(node):
            field = model._fields.get(field_name)
            if field is None:
                continue
            if field.type not in HIERARCHY_AGGREGATABLE_TYPES:
                self._raise_hierarchy_aggregate_type_error(field_name, model)
            elif not field.store:
                self._raise_hierarchy_aggregate_store_error(field_name, model)

    def _raise_hierarchy_aggregate_type_error(self, field_name, model):
        """Reject a ``sum`` asked for on a column that is not numeric.

        :param field_name: name of the field carrying ``sum``
        :param model: the recordset of the view's model
        """
        error_message = _(
            """
Context: Validate hierarchy view architecture
Database ID: %s
Problem: Attribute sum on field %s of model %s needs a numeric field
Solution: Set sum on a field of type %s
"""
            % (
                self.id,
                field_name,
                model._name,
                ", ".join(HIERARCHY_AGGREGATABLE_TYPES),
            )
        )
        self.handle_view_error(error_message)

    def _raise_hierarchy_aggregate_store_error(self, field_name, model):
        """Reject a ``sum`` asked for on a column that is not stored.

        :param field_name: name of the field carrying ``sum``
        :param model: the recordset of the view's model
        """
        error_message = _(
            """
Context: Validate hierarchy view architecture
Database ID: %s
Problem: Attribute sum on field %s of model %s needs a stored field
Solution: Set sum on a stored field, a total is queried server side
"""
            % (self.id, field_name, model._name)
        )
        self.handle_view_error(error_message)

    def _hierarchy_decorations(self, node):
        """Return the ``decoration-*`` attributes of the hierarchy tag.

        :param node: the ``<hierarchy>`` arch element
        :return: list of ``(suffix, expression)`` tuples, in arch order,
            the suffix being whatever follows ``decoration-`` and not
            necessarily a supported one
        """
        decorations = []
        for attribute, expression in node.items():
            if attribute.startswith(DECORATION_PREFIX):
                suffix = attribute[len(DECORATION_PREFIX) :]
                decorations.append((suffix, expression))
        return decorations

    def _register_hierarchy_decoration_fields(self, node, name_manager):
        """Register every field read by a ``decoration-*`` expression.

        A field only used by a decoration expression is no column of the
        tree, so nothing else declares it. Registering it here serves two
        purposes at once: the generic attribute validation of
        ``ir.ui.view`` requires every name a ``decoration-*`` expression
        reads to be a field available in the view, and
        ``fields_view_get`` reports exactly the registered fields, which
        is what the browser fetches.

        An expression that is not valid Python is skipped silently here
        and reported by :meth:`_validate_hierarchy_decorations`, the only
        place that is allowed to raise.

        :param node: the ``<hierarchy>`` arch element
        :param name_manager: the view's ``NameManager``
        """
        for suffix, expression in self._hierarchy_decorations(node):
            if suffix not in DECORATION_SUFFIXES:
                continue
            for field_name in self._hierarchy_decoration_field_names(expression):
                name_manager.has_field(field_name, {})

    def _hierarchy_decoration_field_names(self, expression):
        """Return the field names a decoration expression reads.

        Symbols of the evaluation context itself (``uid``, ``context``,
        ``datetime``, ...) are left out by the very same helper the list
        view relies on. A dotted name is left out too: it is no field of
        the model, and the generic attribute validation already rejects
        it as a composed field.

        :param expression: value of a ``decoration-*`` attribute
        :return: sorted list of field names, empty when the expression is
            not valid Python
        """
        try:
            names = get_variable_names(expression)
        except SyntaxError:
            return []
        return sorted(name for name in names if "." not in name)

    def _validate_hierarchy_decorations(self, node):
        """Validate the ``decoration-*`` attributes of the hierarchy tag.

        Only the suffixes of ``DECORATION_SUFFIXES`` are accepted, and
        the expression of each of them has to be valid Python. An unknown
        suffix is a typo that would otherwise colour nothing at all, and
        a broken expression would only ever fail in the browser, long
        after the view was saved.

        Which fields an expression may read is not checked here: the
        generic attribute validation of ``ir.ui.view`` already requires
        every name it reads to be a field available in the view.

        :param node: the ``<hierarchy>`` arch element
        """
        for suffix, expression in self._hierarchy_decorations(node):
            if suffix not in DECORATION_SUFFIXES:
                self._raise_hierarchy_decoration_suffix_error(suffix)
            self._validate_hierarchy_decoration_expression(suffix, expression)

    def _validate_hierarchy_decoration_expression(self, suffix, expression):
        """Reject a decoration expression that is not valid Python.

        :param suffix: the supported suffix the expression belongs to
        :param expression: value of the ``decoration-*`` attribute
        """
        try:
            get_variable_names(expression)
        except SyntaxError:
            error_message = _(
                """
Context: Validate hierarchy view architecture
Database ID: %s
Problem: Attribute decoration-%s is not a valid Python expression: %s
Solution: Write the value of decoration-%s as a Python expression
"""
                % (self.id, suffix, expression, suffix)
            )
            self.handle_view_error(error_message)

    def _raise_hierarchy_decoration_suffix_error(self, suffix):
        """Reject a ``decoration-*`` attribute with an unsupported suffix.

        :param suffix: whatever followed ``decoration-`` in the arch
        """
        error_message = _(
            """
Context: Validate hierarchy view architecture
Database ID: %s
Problem: Attribute decoration-%s is not a supported row decoration
Solution: Use one of the supported decorations: %s
"""
            % (self.id, suffix, ", ".join(DECORATION_SUFFIXES))
        )
        self.handle_view_error(error_message)

    def _validate_hierarchy_fields(self, node, model):
        """Validate the ``child_field``/``parent_field`` attributes.

        At least one of the two attributes is required. ``parent_field``
        must be a ``many2one`` to the view's own model; ``child_field``
        must be a ``one2many`` or ``many2many`` to the view's own model. A
        field that does not exist at all is left to the generic name
        manager check, which already reports "Field ... does not exist".

        :param node: the ``<hierarchy>`` arch element
        :param model: the recordset of the view's model
        """
        child_field = node.get("child_field")
        parent_field = node.get("parent_field")

        if not child_field and not parent_field:
            error_message = _(
                """
Context: Validate hierarchy view architecture
Database ID: %s
Problem: Neither child_field nor parent_field is set on the hierarchy tag
Solution: Add child_field, parent_field, or both to the hierarchy tag
"""
                % (self.id,)
            )
            self.handle_view_error(error_message)

        if parent_field:
            self._validate_hierarchy_parent_field(parent_field, model)

        if child_field:
            self._validate_hierarchy_child_field(child_field, model)

    def _validate_hierarchy_parent_field(self, field_name, model):
        """Validate that ``parent_field`` is a many2one to the same model.

        Silently returns when the field does not exist at all: the generic
        name manager check already reports that case.

        :param field_name: value of the ``parent_field`` attribute
        :param model: the recordset of the view's model
        """
        field = model._fields.get(field_name)
        if not field:
            return

        if field.type != "many2one" or field.comodel_name != model._name:
            error_message = _(
                """
Context: Validate hierarchy view architecture
Database ID: %s
Problem: Attribute parent_field %s is not a many2one field of model %s
Solution: Set parent_field to a many2one field pointing to %s
"""
                % (self.id, field_name, model._name, model._name)
            )
            self.handle_view_error(error_message)

    def _validate_hierarchy_child_field(self, field_name, model):
        """Validate ``child_field`` is a one2many/many2many to the model.

        Silently returns when the field does not exist at all: the generic
        name manager check already reports that case.

        :param field_name: value of the ``child_field`` attribute
        :param model: the recordset of the view's model
        """
        field = model._fields.get(field_name)
        if not field:
            return

        if field.type not in ("one2many", "many2many") or (
            field.comodel_name != model._name
        ):
            error_message = _(
                """
Context: Validate hierarchy view architecture
Database ID: %s
Problem: Attribute child_field %s is not a one2many or many2many field of model %s
Solution: Set child_field to a one2many or many2many field pointing to %s
"""
                % (self.id, field_name, model._name, model._name)
            )
            self.handle_view_error(error_message)
