"""Bank of Korea ECOS daily market rates (statistic 817Y002), an auxiliary source independent of REIT data."""
import os
import re
from datetime import date, timedelta

import requests

from .official_api import read_response
from .probe import EVIDENCE, timestamp, write_json
from .transport import FetchError

BASE = "https://ecos.bok.or.kr/api/StatisticSearch/"
STAT = "817Y002"
ITEMS = {
    "010502000": "CD(91일)",
    "010503000": "CP(91일)",
    "010200000": "국고채(3년)",
    "010300000": "회사채(3년, AA-)",
}
OUTPUT = EVIDENCE / "market-rates.json"
SAMPLE_KEY = "sample"  # ECOS public test key: real responses, at most 10 rows per call
VALUE = re.compile(r"-?[0-9]+(\.[0-9]+)?")


def api_key():
    return os.environ.get("ECOS_API_KEY", "").strip() or SAMPLE_KEY


def series(session, key, item, start, end, rows):
    # The key sits in the URL path, so the URL itself is never logged or stored.
    url = f"{BASE}{key}/json/kr/1/{rows}/{STAT}/D/{start:%Y%m%d}/{end:%Y%m%d}/{item}"
    for attempt in range(2):  # one retry for a dropped connection
        try:
            with session.get(url, timeout=(8, 20), allow_redirects=False, stream=True) as response:
                if response.status_code != 200:
                    raise FetchError("ECOS_HTTP_ERROR", response.status_code)
                data = read_response(response)
            break
        except requests.RequestException:
            if attempt:
                raise FetchError("ECOS_CONNECTION_FAILED") from None
    result = data.get("RESULT", {}).get("CODE")
    if result == "INFO-200":
        return []
    if result:
        raise FetchError("ECOS_KEY_REJECTED" if result == "INFO-100" else "ECOS_" + re.sub(r"[^A-Z0-9-]", "", result)[:20])
    rows_seen = data.get("StatisticSearch", {}).get("row", [])
    if data.get("StatisticSearch", {}).get("list_total_count", 0) > len(rows_seen):
        raise FetchError("ECOS_TRUNCATED")  # the newest days would be missing
    observations = []
    for row in rows_seen:
        day, value = row.get("TIME", ""), row.get("DATA_VALUE", "")
        if row.get("ITEM_CODE1") != item or row.get("UNIT_NAME") != "연%" or not re.fullmatch(r"[0-9]{8}", day) \
                or not VALUE.fullmatch(value):
            raise FetchError("ECOS_INVALID_RESPONSE")
        observations.append({"date": f"{day[:4]}-{day[4:6]}-{day[6:]}", "value": value})
    return observations


def collect(session=None, today=None):
    session = session or requests.Session()
    key = api_key()
    end = today or date.today()
    # The sample key returns 10 rows, so ask for the latest 12 days only; a personal key covers 1-year changes.
    start, rows = (end - timedelta(days=12), 10) if key == SAMPLE_KEY else (end - timedelta(days=400), 400)
    output = {"source": "ECOS", "stat_code": STAT, "stat_name": "시장금리(일별)", "unit": "연%",
              "source_url": f"{BASE}{{KEY}}/json/kr/1/{rows}/{STAT}/D/{start:%Y%m%d}/{end:%Y%m%d}/{{ITEM}}",
              "source_page": "https://ecos.bok.or.kr/", "key_type": "sample" if key == SAMPLE_KEY else "personal",
              "collected_at": timestamp(), "series": [], "errors": []}
    for item, name in ITEMS.items():
        try:
            output["series"].append({"item_code": item, "name": name,
                                     "observations": series(session, key, item, start, end, rows)})
        except FetchError as error:
            output["errors"].append({"item_code": item, "name": name, "code": error.code})
    output["status"] = "FAILED" if not output["series"] else "PARTIAL" if output["errors"] else "VERIFIED"
    return output


def main():
    result = collect()
    write_json(OUTPUT, result)
    print(f"{result['status']} · {sum(len(s['observations']) for s in result['series'])} rows -> {OUTPUT.name}")


if __name__ == "__main__":
    main()
