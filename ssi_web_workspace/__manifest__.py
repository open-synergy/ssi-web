# Copyright 2026 OpenSynergy Indonesia
# Copyright 2026 PT. Simetri Sinergi Indonesia
# License AGPL-3.0 or later (http://www.gnu.org/licenses/AGPL).
{
    "name": "Web Workspace",
    "summary": "My Workspace: a tile screen of the menus assigned to a user",
    "category": "Web",
    "version": "14.0.1.1.1",
    "website": "https://simetri-sinergi.id",
    "author": "OpenSynergy Indonesia, PT. Simetri Sinergi Indonesia",
    "contributors": [
        "Andhitia Rama <andhitia.r@gmail.com>",
    ],
    "license": "AGPL-3",
    "installable": True,
    "application": False,
    "auto_install": False,
    "depends": [
        "mail",
        "web",
        "web_tour",
    ],
    "data": [
        "security/ir_model_access/workspace_menu.xml",
        "views/assets.xml",
        "views/mail_activity_views.xml",
        "views/workspace_action.xml",
        "views/workspace_menu.xml",
    ],
    "qweb": [
        "static/src/xml/workspace.xml",
    ],
    "demo": [],
}
