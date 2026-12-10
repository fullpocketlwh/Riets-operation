from datetime import date
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from reit_poc import quarterly_financials
from reit_poc.quarterly_financials import balance_sheet_series, latest_completed_quarter, matching_balance_sheet
from reit_poc.transport import FetchError


class QuarterlyFinancialsTest(unittest.TestCase):
    def test_quarter_rolls_back_across_new_year(self):
        self.assertEqual(latest_completed_quarter(date(2027, 1, 1)),
                         (date(2026, 10, 1), date(2026, 12, 31)))

    def test_selects_latest_dated_balance_sheet_inside_the_quarter(self):
        start, end = latest_completed_quarter(date(2026, 12, 10))
        rows = [
            {"stacntRelmDe": "2026-09-30", "assetsSum": "126226017312", "debtSum": "0", "caplSum": "-20"},
            {"stacntRelmDe": "2026-06-30", "assetsSum": "127757150472"},
            {"stacntRelmDe": "2026-10-31", "assetsSum": "140000000000"},
            {"stacntRelmDe": "2026-08-31", "assetsSum": "110000000000"},
        ]
        self.assertEqual(matching_balance_sheet(rows, start, end), {
            "asof": "2026-09-30", "assetsSum": "126226017312", "debtSum": "0", "caplSum": "-20",
        })
        self.assertIsNone(matching_balance_sheet(rows[1:3], start, end))
        series = balance_sheet_series(rows)
        self.assertEqual([row['asof'] for row in series], ['2026-06-30', '2026-08-31', '2026-09-30', '2026-10-31'])
        self.assertNotIn('debtSum', series[0])
        self.assertEqual(series[2]['caplSum'], '-20')

    def test_full_catalog_includes_reits_without_report_listing_and_can_resume(self):
        with TemporaryDirectory() as directory:
            catalog = Path(directory) / 'catalog.json'
            snapshot_path = Path(directory) / 'quarterly.json'
            catalog.write_text(json.dumps({'checked_at': 'test', 'lists': [
                {'kind': 'reits', 'complete': True, 'records': [{'reitsNo': i} for i in range(1, 5)]},
            ]}))
            snapshot = {'start': '2026-07-01', 'end': '2026-09-30', 'records': {'1': {'chartChecked': True}}}
            with (patch.object(quarterly_financials, 'PUBLIC_CATALOG_PATH', catalog),
                  patch.object(quarterly_financials, 'SNAPSHOT_PATH', snapshot_path),
                  patch.object(quarterly_financials, 'current_quarterly_snapshot', return_value=snapshot),
                  patch.object(quarterly_financials, 'PublicWeb') as public_web):
                query = public_web.return_value.query
                query.side_effect = [
                    {'data': [{'stacntRelmDe': '2026-09-30', 'assetsSum': '123'}]},
                    {'data': []},
                    FetchError('TIMEOUT'),
                ]
                self.assertEqual(quarterly_financials.collect_catalog(False), 1)
                self.assertEqual([item.args[1]['reitsNo'] for item in query.call_args_list], ['2', '3', '4'])
                stored = json.loads(snapshot_path.read_text())['records']
                self.assertEqual(stored['2']['assetsSum'], '123')
                self.assertEqual(stored['3'], {'chartChecked': True})
                self.assertEqual(stored['4'], {'queryFailed': True})

                query.reset_mock()
                query.side_effect = [{'data': []}]
                self.assertEqual(quarterly_financials.collect_catalog(False), 0)
                query.assert_called_once_with(quarterly_financials.CHART, {'reitsNo': '4'})
