# Copyright 2026 OpenSynergy Indonesia
# Copyright 2026 PT. Simetri Sinergi Indonesia
# License AGPL-3.0 or later (http://www.gnu.org/licenses/AGPL).

import re

from odoo_yaml_test import YamlTransactionCase

from odoo.tests import tagged

SCSS_URL = "/muk_web_theme/static/src/scss/colors.scss"
XML_ID = "muk_web_theme._assets_primary_variables"
TEXT_COLOR = "#123456"
BASE_COLOR = "#654321"


@tagged("post_install", "-at_install")
class TestWorkspaceScss(YamlTransactionCase):
    """Check that the MuK color settings reach the My Workspace stylesheet.

    Pure Python -- triggers P1 (L-01: the value under test is the
    return value of the bundle compilation, which ``action: call`` of
    the YAML runner discards) and P4 (L-08: the compiled CSS is matched
    with a regular expression).
    """

    def _compile_backend_css(self):
        """Compile the backend bundle without storing any attachment.

        :return: the flat CSS text of ``web.assets_backend``.
        :rtype: str
        """
        qweb = self.env["ir.qweb"]
        files, _remains = qweb._get_asset_content("web.assets_backend", {})
        bundle = qweb.get_asset_bundle("web.assets_backend", files, env=self.env)
        css = bundle.preprocess_css()
        self.assertFalse(bundle.css_errors, "The backend bundle must compile")
        return css

    def _has_rule(self, css, declaration):
        """Tell whether a workspace rule carries a declaration.

        :param str css: compiled CSS text.
        :param str declaration: property and value, as compiled.
        :return: ``True`` when a rule scoped to both workspace classes
            holds the declaration.
        :rtype: bool
        """
        pattern = (
            r"\.o_ssi_workspace\.o_ssi_workspace_muk[^{}]*\{[^{}]*"
            r"(?<![-\w])" + re.escape(declaration)
        )
        return bool(re.search(pattern, css))

    def test_muk_colors_reach_workspace(self):
        """Colors saved by the MuK editor show up in the workspace rules.

        Pure Python -- triggers P1 (L-01) and P4 (L-08).
        """
        self.env["muk_web_theme.scss_editor"].replace_values(
            SCSS_URL,
            XML_ID,
            [
                {"name": "mk-apps-color", "value": TEXT_COLOR},
                {"name": "o-brand-odoo", "value": BASE_COLOR},
            ],
        )
        css = self._compile_backend_css()
        self.assertTrue(
            self._has_rule(css, "color:%s" % TEXT_COLOR)
            or self._has_rule(css, "color: %s" % TEXT_COLOR),
            "The tile text color must follow mk-apps-color",
        )
        self.assertTrue(
            self._has_rule(css, "background-color:%s" % BASE_COLOR)
            or self._has_rule(css, "background-color: %s" % BASE_COLOR),
            "The screen base color must follow o-brand-odoo",
        )
