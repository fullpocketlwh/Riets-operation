"""OpenDART fixtures below are synthetic and exercise the supplement's matching rules."""
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from zipfile import ZipFile

from reit_poc import dart_assets


class DartAssetsTest(TestCase):
    quarter = {"start": "2026-07-01", "end": "2026-09-30"}
    account = {"corp_code": "00000001", "fs_div": "OFS", "sj_div": "BS", "account_nm": "자산총계",
               "currency": "KRW", "thstrm_dt": "2026.09.30 현재", "thstrm_amount": "120,000",
               "rcept_no": "20261111000001"}

    def test_dart_values_require_separate_krw_assets_in_the_target_quarter(self):
        result = dart_assets.matching_statement(self.account, self.quarter)
        self.assertEqual(result["assetsSum"], "120000")
        self.assertEqual(result["asof"], "2026-09-30")
        self.assertTrue(result["sourceUrl"].endswith("20261111000001"))
        for match in ({"fs_div": "CFS"}, {"currency": "USD"}, {"thstrm_amount": "12,00"},
                      {"thstrm_dt": "2026.12.31 현재"}, {"thstrm_dt": "2026.09.31"},
                      {"account_nm": "유동자산"}, {"rcept_no": "unknown"}):
            with self.subTest(match=match):
                self.assertIsNone(dart_assets.matching_statement({**self.account, **match}, self.quarter))

    def test_only_unambiguous_companies_missing_official_assets_are_queried(self):
        archive = BytesIO()
        with ZipFile(archive, "w") as zipped:
            zipped.writestr("CORPCODE.xml", """<result>
                <list><corp_code>00000001</corp_code><corp_name>(주) 누락리츠</corp_name></list>
                <list><corp_code>00000002</corp_code><corp_name>기존리츠</corp_name></list>
                <list><corp_code>00000003</corp_code><corp_name>동명리츠</corp_name></list>
                <list><corp_code>00000004</corp_code><corp_name>주식회사 동명리츠</corp_name></list>
                </result>""")
        companies = [
            {"reitsNo": 1, "reitsNm": "주식회사 누락리츠"},
            {"reitsNo": 2, "reitsNm": "기존리츠"},
            {"reitsNo": 3, "reitsNm": "동명리츠"},
        ]
        quarter = {**self.quarter, "records": {"2": {"asof": "2026-09-30", "assetsSum": "0"}}}
        with (
            TemporaryDirectory() as directory,
            patch.object(dart_assets, "CACHE_PATH", Path(directory) / "assets.json"),
            patch.object(dart_assets, "DartClient") as factory,
        ):
            client = factory.return_value
            client.get.side_effect = [archive.getvalue(), [self.account], [], [], []]
            dart_assets.collect(companies, quarter)
            for call in client.get.call_args_list[1:]:
                self.assertEqual(call.args[1]["corp_code"], "00000001")
            records = dart_assets.snapshot(quarter)["records"]
            self.assertEqual(records["1"]["status"], "VERIFIED")
            self.assertEqual(records["1"]["assetsSum"], "120000")
            self.assertEqual(records["3"]["status"], "NO_COMPANY_MATCH")
            self.assertNotIn("2", records)
