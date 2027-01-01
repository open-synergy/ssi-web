# Copyright 2026 OpenSynergy Indonesia
# Copyright 2026 PT. Simetri Sinergi Indonesia
# License AGPL-3.0 or later (http://www.gnu.org/licenses/agpl).

from odoo.tests import HttpCase, tagged


@tagged("post_install", "-at_install")
class TestSsiWebWidgetAceGitJs(HttpCase):
    """Load the backend web client in debug mode in a headless browser.

    Only in debug mode does the Odoo module loader reject a service that
    is defined twice, so this case is what keeps the widget's single
    ``odoo.define`` honest.
    """

    def test_debug_assets_load_without_error(self):
        """Boot ``/web?debug=1`` and wait for the widget module to load.

        Pure Python -- trigger P7 (L-19: ``HttpCase`` browser
        automation is out of reach of the YAML DSL, whose base class is
        locked to ``TransactionCase``). Any uncaught JavaScript error
        raised while the assets load fails the test. Skips by itself
        when no Chrome binary is available on the runner.
        """
        self.browser_js(
            "/web?debug=1",
            "console.log('test successful')",
            "odoo.__DEBUG__.services['web.web_client'] && "
            "document.querySelector('.o_main_navbar') !== null && "
            "'ssi_web_widget_ace_git.AceGitWidget' in odoo.__DEBUG__.services",
            login="admin",
        )
