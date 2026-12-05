# Copyright 2026 OpenSynergy Indonesia
# Copyright 2026 PT. Simetri Sinergi Indonesia
# License AGPL-3.0 or later (http://www.gnu.org/licenses/AGPL).

from odoo.tests import HttpCase, tagged


@tagged("post_install", "-at_install")
class TestWorkspaceMukThemeJs(HttpCase):
    """Execute the module's QUnit suite in a headless browser.

    Registering the QUnit file in ``web.qunit_suite_tests`` only makes
    it available on ``/web/tests``; this case opens that page restricted
    to the module's own QUnit module so the browser assertions run in
    this repository's CI.
    """

    def test_qunit_workspace_muk_theme(self):
        """Run the ``ssi_web_workspace_muk_theme`` QUnit module.

        Pure Python -- trigger P7 (L-19: ``HttpCase`` browser
        automation is out of reach of the YAML DSL, whose base class is
        locked to ``TransactionCase``).
        """
        self.browser_js(
            "/web/tests?module=ssi_web_workspace_muk_theme&failfast",
            "",
            "",
            login="admin",
            timeout=1800,
        )
