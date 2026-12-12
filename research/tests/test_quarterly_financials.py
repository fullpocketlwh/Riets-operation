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

    def test_history_joins_a_filing_by_issuer_and_fiscal_period(self):
        # Synthetic inputs isolate matching and ensure a date embedded in the title is ignored.
        asof, missing = '2026-09-30', '2026-06-30'
        balance = [
            {'stacntRelmDe': missing, 'psacntQuNo': '16기 결산기', 'assetsSum': '50'},
            {'stacntRelmDe': asof, 'psacntQuNo': r'\n17기 1분기', 'assetsSum': '40'},
        ]
        income = [{'stacntRelmDe': asof, 'psacntQuNo': '17기1분기', 'profitSum': '-8'}]
        filing = {'cmpnyNm': '(주) 예시리츠', 'changeCn': '보고서_17기_1분기_20261022',
                  'notice_url': 'https://reits.molit.go.kr/example', 'pblntfDe': '2026-10-29'}
        notices = {'records': [
            {**filing, 'cmpnyNm': '다른 리츠', 'pblntfDe': '2026-11-20'},
            {**filing, 'changeCn': r'정정 사유\n16기 결산기'},
            filing,
        ]}
        with (patch.object(quarterly_financials, 'listed_reit', return_value={'reitsNm': '주식회사 예시리츠'}),
              patch.object(quarterly_financials, '_financial_chart', side_effect=[balance, income]),
              patch.object(quarterly_financials, 'market_detail', return_value=notices)):
            first, recent = quarterly_financials.financial_history(1)['records']
        self.assertNotIn('publishedAt', first)
        self.assertEqual(recent['publishedAt'], '2026-10-29')
        self.assertEqual(recent['profitSum'], '-8')
        self.assertEqual(recent['assetsSum'], '40')

    def test_homaesil_report_keeps_three_month_values_separate_from_ytd(self):
        asof = '2025-09-30'
        records = {asof: {'asof': asof}}
        quarterly_financials._add_report_income(141, records)
        row = records[asof]
        self.assertEqual(row['publishedAt'], '2025-12-17')
        self.assertTrue(row['noticeUrl'].endswith('no=102515'))
        income = row['reportIncome']
        self.assertEqual(income['periodStart'], '2025-07-01')
        self.assertEqual(income['page'], 40)
        self.assertEqual(income['values']['netIncome'], '-1018324793')
        self.assertEqual(income['values']['interestCosts'], '1184765672')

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
