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
VALUE = re.compile(r"-?[0-9]+(\.[0-9]{1,4})?")  # the screen computes in 1/10000 % units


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
    return observations_from(data, item, start, end)


def observations_from(data, item, start, end):
    invalid = FetchError("ECOS_INVALID_RESPONSE")
    if isinstance(data.get("RESULT"), dict):
        result = data["RESULT"].get("CODE")
        if result == "INFO-200":
            return []
        if result == "INFO-100":
            raise FetchError("ECOS_KEY_REJECTED")
        raise FetchError("ECOS_" + re.sub(r"[^A-Z0-9-]", "", str(result))[:20])
    search = data.get("StatisticSearch")
    rows = search.get("row") if isinstance(search, dict) else None
    total = search.get("list_total_count") if isinstance(search, dict) else None
    if not isinstance(rows, list) or not isinstance(total, int) or isinstance(total, bool):
        raise invalid
    if total > len(rows):
        raise FetchError("ECOS_TRUNCATED")  # the newest days would be missing
    observations = {}
    for row in rows:
        if not isinstance(row, dict):
            raise invalid
        day, value = row.get("TIME"), row.get("DATA_VALUE")
        if row.get("ITEM_CODE1") != item or row.get("UNIT_NAME") != "연%" or not isinstance(day, str) \
                or not isinstance(value, str) or not re.fullmatch(r"[0-9]{8}", day) or not VALUE.fullmatch(value):
            raise invalid
        try:
            observed = date(int(day[:4]), int(day[4:6]), int(day[6:]))
        except ValueError:
            raise invalid from None
        if not start <= observed <= end or observed.isoformat() in observations:
            raise invalid  # outside the requested range or a repeated date
        observations[observed.isoformat()] = value
    return [{"date": day, "value": observations[day]} for day in sorted(observations)]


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
