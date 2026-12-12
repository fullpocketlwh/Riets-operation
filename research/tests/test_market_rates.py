import json
from datetime import date
from unittest import TestCase
from unittest.mock import patch

from reit_poc.market_rates import ITEMS, collect


class Response:
    def __init__(self, payload, status=200):
        self.status_code, self.body = status, json.dumps(payload).encode()

    def iter_content(self, size):
        yield self.body

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


def rows(item, values, total=None):
    row = [{"ITEM_CODE1": item, "UNIT_NAME": "연%", "TIME": day, "DATA_VALUE": value} for day, value in values]
    return {"StatisticSearch": {"list_total_count": total or len(row), "row": row}}


class Session:
    def __init__(self, answer):
        self.answer, self.urls = answer, []

    def get(self, url, **kwargs):
        self.urls.append(url)
        return Response(self.answer(url.rsplit("/", 1)[1]))


class MarketRatesTest(TestCase):
    def test_values_stay_strings_and_key_is_not_stored(self):
        session = Session(lambda item: rows(item, [("20261210", "3.42"), ("20261211", "3.555")]))
        with patch.dict("os.environ", {"ECOS_API_KEY": "secret-key-123"}):
            result = collect(session, date(2026, 12, 12))
        self.assertEqual(result["status"], "VERIFIED")
        self.assertEqual(result["key_type"], "personal")
        self.assertEqual(result["series"][0]["observations"][1], {"date": "2026-12-11", "value": "3.555"})
        self.assertEqual([s["item_code"] for s in result["series"]], list(ITEMS))
        self.assertIn("/400/817Y002/D/20251107/20261212/", session.urls[0])
        self.assertNotIn("secret-key-123", json.dumps(result))

    def test_sample_key_rejected_key_truncation_and_bad_values_are_recorded(self):
        answers = {
            "010502000": {"RESULT": {"CODE": "INFO-100", "MESSAGE": "invalid"}},
            "010503000": rows("010503000", [("20261211", "3.97")], total=11),
            "010200000": rows("010200000", [("20261211", "N/A")]),
            "010300000": {"RESULT": {"CODE": "INFO-200"}},
        }
        with patch.dict("os.environ", {"ECOS_API_KEY": ""}):
            result = collect(Session(answers.get), date(2026, 12, 12))
        self.assertEqual(result["key_type"], "sample")
        self.assertEqual(result["errors"], [
            {"item_code": "010502000", "name": "CD(91일)", "code": "ECOS_KEY_REJECTED"},
            {"item_code": "010503000", "name": "CP(91일)", "code": "ECOS_TRUNCATED"},
            {"item_code": "010200000", "name": "국고채(3년)", "code": "ECOS_INVALID_RESPONSE"},
        ])
        self.assertEqual(result["series"], [{"item_code": "010300000", "name": "회사채(3년, AA-)", "observations": []}])
        self.assertEqual(result["status"], "PARTIAL")

    def test_dates_are_sorted_checked_and_malformed_items_do_not_stop_others(self):
        answers = {
            "010502000": rows("010502000", [("20261211", "3.42"), ("20261210", "3.4")]),
            "010503000": rows("010503000", [("20261211", "3.97"), ("20261211", "3.97")]),
            "010200000": {"StatisticSearch": {"list_total_count": 1, "row": [
                {"ITEM_CODE1": "010200000", "UNIT_NAME": "연%", "TIME": "20261211", "DATA_VALUE": 3.555}]}},
            "010300000": rows("010300000", [("20261231", "4.2")]),
        }
        with patch.dict("os.environ", {"ECOS_API_KEY": "k"}):
            result = collect(Session(answers.get), date(2026, 12, 12))
        self.assertEqual(result["series"][0]["observations"],
                         [{"date": "2026-12-10", "value": "3.4"}, {"date": "2026-12-11", "value": "3.42"}])
        self.assertEqual([(e["item_code"], e["code"]) for e in result["errors"]], [
            ("010503000", "ECOS_INVALID_RESPONSE"),  # repeated date
            ("010200000", "ECOS_INVALID_RESPONSE"),  # numeric value
            ("010300000", "ECOS_INVALID_RESPONSE"),  # after the requested end date
        ])
        for bad in ({"StatisticSearch": {"list_total_count": "1", "row": []}},
                    rows("010502000", [("20260231", "3.4")]), rows("010502000", [("20261211", "3.12345")])):
            with patch.dict("os.environ", {"ECOS_API_KEY": "k"}):
                outcome = collect(Session(lambda item, bad=bad: bad), date(2026, 12, 12))
            self.assertEqual({e["code"] for e in outcome["errors"]}, {"ECOS_INVALID_RESPONSE"})
