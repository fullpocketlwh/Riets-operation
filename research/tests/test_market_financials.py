from copy import deepcopy
from unittest import TestCase

from reit_poc.market_financials import published_balances
from reit_poc.report_samples import report_samples


class PublishedBalancesTest(TestCase):
    def test_archived_reports_use_current_statement_and_verified_disclosure_date(self):
        rows = {row["reitsNo"]: row for row in published_balances(report_samples())}
        self.assertEqual(
            (rows[697]["asof"], rows[697]["publishedAt"], rows[697]["assetsSum"]),
            ("2026-09-30", "2026-10-29", "126226017312"),
        )
        self.assertEqual(
            (rows[141]["asof"], rows[141]["publishedAt"], rows[141]["sourcePage"]),
            ("2025-09-30", "2025-12-17", 39),
        )
        self.assertEqual(rows[697]["fs_scope"], "UNKNOWN")
        self.assertNotIn("scope", rows[697])

    def test_statement_scope_requires_matching_account_scopes(self):
        sample = deepcopy(report_samples()["697"])
        facts = sample["structured"]["financial_facts"]
        for fact in facts:
            fact["fs_scope"] = "SEPARATE"
        self.assertEqual(published_balances({"697": sample})[0]["fs_scope"], "SEPARATE")
        selected = next(fact for fact in facts if fact["asof"] == sample["document"]["period_end"]
                        and fact["standard_account"] == "total_assets")
        selected["fs_scope"] = "CONSOLIDATED"
        self.assertEqual(published_balances({"697": sample})[0]["fs_scope"], "UNKNOWN")

    def test_missing_disclosure_date_or_inconsistent_balance_is_excluded(self):
        sample = report_samples()["697"]
        undated = deepcopy(sample)
        del undated["document"]["disclosure_date"]
        self.assertEqual(published_balances({"697": undated}), [])
        assets = next(fact for fact in sample["structured"]["financial_facts"]
                      if fact["standard_account"] == "total_assets")
        assets["value"] = "0"
        self.assertEqual(published_balances({"697": sample}), [])
