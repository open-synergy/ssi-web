# Copyright 2026 OpenSynergy Indonesia
# Copyright 2026 PT. Simetri Sinergi Indonesia
# License AGPL-3.0 or later (http://www.gnu.org/licenses/AGPL).

from datetime import timedelta

from odoo_yaml_test import YamlTransactionCase

from odoo import fields
from odoo.tests import tagged


@tagged("post_install", "-at_install")
class TestWorkspaceActivities(YamlTransactionCase):
    """Cover ``workspace_menu.get_workspace_activities`` for a user.

    Every method here is pure Python — trigger P1 (L-01: the values
    under test are the return value of ``get_workspace_activities``, and
    ``action: call`` of the YAML runner discards return values). The
    activities are always read ``with_user`` an internal user who is not
    in ``base.group_system``, so the record rules of a real user apply.
    """

    def setUp(self):
        """Create the users, a partner and the activity type.

        ``user`` and ``other`` are internal users; both read the partner
        the activities are logged on.
        """
        super().setUp()
        group_user = self.env.ref("base.group_user")
        self.user = self.env["res.users"].create(
            {
                "name": "Workspace Activity User",
                "login": "workspace_activity_user",
                "tz": "UTC",
                "groups_id": [(6, 0, [group_user.id])],
            }
        )
        self.other = self.env["res.users"].create(
            {
                "name": "Workspace Activity Other",
                "login": "workspace_activity_other",
                "tz": "UTC",
                "groups_id": [(6, 0, [group_user.id])],
            }
        )
        self.partner = self.env["res.partner"].create({"name": "Workspace Partner"})
        self.activity_type = self.env.ref("mail.mail_activity_data_todo")
        self.model = self.env["workspace_menu"].with_user(self.user)

    def _today(self):
        """Return today as the method under test computes it.

        :return: the current date in the time zone of ``self.user``
        """
        return fields.Date.context_today(self.model.with_context(tz=self.user.tz))

    def _create_activity(self, offset, user=None, partner=None, summary="Task"):
        """Create an activity due ``offset`` days from today.

        :param offset: days from today, negative for the past
        :param user: ``res.users`` record the activity is assigned to
        :param partner: ``res.partner`` record the activity is logged on
        :param summary: summary of the activity
        :return: the created ``mail.activity`` record
        """
        partner = partner or self.partner
        return self.env["mail.activity"].create(
            {
                "res_model_id": self.env["ir.model"]._get("res.partner").id,
                "res_id": partner.id,
                "activity_type_id": self.activity_type.id,
                "user_id": (user or self.user).id,
                "summary": summary,
                "date_deadline": self._today() + timedelta(days=offset),
            }
        )

    def test_scope_order_and_limit(self):
        """Assert only own activities come, nearest first, ten at most.

        Pure Python, trigger P1 (L-01: the return value is the subject).

        Twelve activities of the user are created from the farthest to
        the nearest deadline, two of them sharing a deadline, plus one of
        another user. The result holds the ten nearest ones ordered by
        deadline then id, and never the activity of the other user.
        """
        created = self.env["mail.activity"]
        for offset in range(11, -1, -1):
            created |= self._create_activity(offset)
        tied = self._create_activity(0)
        foreign = self._create_activity(-5, user=self.other)
        result = self.model.get_workspace_activities()
        expected = (created | tied).sorted(lambda act: (act.date_deadline, act.id))
        self.assertEqual(len(result), 10)
        self.assertEqual([item["id"] for item in result], expected[:10].ids)
        self.assertNotIn(foreign.id, [item["id"] for item in result])

    def test_filters_by_state(self):
        """Assert each filter keeps the activities of one status.

        Pure Python, trigger P1 (L-01: the return value is the subject).

        One activity is due yesterday, one today and one tomorrow. The
        ``overdue``, ``today`` and ``planned`` filters each return the
        matching one only, while ``all`` returns the three in order.
        """
        past = self._create_activity(-1)
        now = self._create_activity(0)
        future = self._create_activity(1)
        for key, expected in (
            ("overdue", past),
            ("today", now),
            ("planned", future),
        ):
            result = self.model.get_workspace_activities(state_filter=key)
            self.assertEqual([item["id"] for item in result], expected.ids)
            self.assertEqual([item["state"] for item in result], [key])
        result = self.model.get_workspace_activities(state_filter="all")
        self.assertEqual([item["id"] for item in result], [past.id, now.id, future.id])

    def test_unknown_filter_raises(self):
        """Assert an unknown filter key is refused.

        Pure Python, trigger P1 (L-01: the exception comes from the call
        whose return value is the subject of this class).
        """
        with self.assertRaises(ValueError):
            self.model.get_workspace_activities(state_filter="bogus")

    def test_payload(self):
        """Assert an item carries the keys and values of its activity.

        Pure Python, trigger P1 (L-01: the return value is the subject).
        """
        activity = self._create_activity(2, summary="Call back")
        result = self.model.get_workspace_activities()
        self.assertEqual(len(result), 1)
        item = result[0]
        self.assertEqual(
            sorted(item),
            sorted(
                [
                    "id",
                    "activity_type",
                    "summary",
                    "res_name",
                    "res_model",
                    "res_id",
                    "date_deadline",
                    "state",
                ]
            ),
        )
        self.assertEqual(item["id"], activity.id)
        self.assertEqual(item["activity_type"], self.activity_type.name)
        self.assertEqual(item["summary"], "Call back")
        self.assertEqual(item["res_name"], self.partner.display_name)
        self.assertEqual(item["res_model"], "res.partner")
        self.assertEqual(item["res_id"], self.partner.id)
        self.assertEqual(item["date_deadline"], str(activity.date_deadline))
        self.assertEqual(item["state"], "planned")

    def test_unreadable_document_is_dropped(self):
        """Assert an activity on an unreadable document is left out.

        Pure Python, trigger P1 (L-01: the return value is the subject).

        The partner of the second activity moves to a company the user
        does not belong to, so the user can no longer read it. The call
        returns only the first activity and raises no ``AccessError``.
        """
        visible = self._create_activity(1)
        hidden_partner = self.env["res.partner"].create({"name": "Hidden Partner"})
        self._create_activity(0, partner=hidden_partner)
        company = self.env["res.company"].create({"name": "Workspace Other Company"})
        hidden_partner.write({"company_id": company.id})
        result = self.model.get_workspace_activities()
        self.assertEqual([item["id"] for item in result], visible.ids)
