"""Official REIT balance-sheet figures for the latest completed calendar quarter."""
import argparse
from datetime import date, datetime, timedelta
from fcntl import LOCK_EX, LOCK_NB, flock
from functools import lru_cache
import json
import re
from threading import Lock
import time
from zoneinfo import ZoneInfo

from .market_detail import market_detail
from .probe import EVIDENCE, timestamp, write_json
from .public_catalog import PUBLIC_CATALOG_PATH, collect as collect_public_catalog
from .public_web import BASE, PublicWeb
from .report_samples import report_sample
from .transport import FetchError

SNAPSHOT_PATH = EVIDENCE / "quarterly-financials.json"
COLLECTION_LOCK = EVIDENCE.parent / "data" / "quarterly-financials.lock"
REPORTS_PAGE = BASE + "/reits/pblntf/invtReprt/pblntfInvtReprtSearch?pmn=38"
CHART = "/reits/prmpc/searchPrmpcOperTab01_02"
INCOME_CHART = "/reits/prmpc/searchPrmpcOperTab01_03"
BALANCE_FIELDS = ("assetsSum", "debtSum", "caplSum")
INCOME_FIELDS = ("ernSum", "profitSum")
FISCAL_PERIOD = re.compile(r"(?<!\d)(\d+)\s*기\s*([1-4]\s*분기|결산기)")
REPORT_ACCOUNTS = {
    "영업비용": "operatingCosts",
    "영업외수익": "nonOperatingRevenue",
    "영업외비용": "nonOperatingCosts",
    "이자비용": "interestCosts",
    "법인세비용차감전순이익(손실)": "pretaxIncome",
    "당기순이익(손실)": "netIncome",
}
_query_lock = Lock()
_client = PublicWeb()


def latest_completed_quarter(today):
    start_of_current = date(today.year, ((today.month - 1) // 3) * 3 + 1, 1)
    end = start_of_current - timedelta(days=1)
    return date(end.year, end.month - 2, 1), end


def current_quarterly_snapshot():
    start, end = latest_completed_quarter(datetime.now(ZoneInfo("Asia/Seoul")).date())
    if SNAPSHOT_PATH.exists():
        stored = json.loads(SNAPSHOT_PATH.read_text())
        if stored.get("start") == start.isoformat() and stored.get("end") == end.isoformat():
            return stored
    return {"checked_at": None, "start": start.isoformat(), "end": end.isoformat(),
            "source_url": REPORTS_PAGE, "records": {}}


def balance_sheet_series(rows, start=date.min, end=date.max):
    return _chart_series(rows, BALANCE_FIELDS, start, end)


def _chart_series(rows, fields, start=date.min, end=date.max):
    if not isinstance(rows, list) or len(rows) > 6:
        raise ValueError("Unexpected financial series")
    periods = {}
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError("Unexpected financial series row")
        if not row.get("stacntRelmDe"):
            continue
        asof = date.fromisoformat(row["stacntRelmDe"])
        if not start <= asof <= end:
            continue
        values = {field: row.get(field) for field in fields}
        if asof in periods and periods[asof] != values:
            raise ValueError("Conflicting financial figures for the same date")
        periods[asof] = values
    return [
        {"asof": asof.isoformat(), **{
            field: amount for field, amount in periods[asof].items()
            if isinstance(amount, str) and re.fullmatch(r"-?[0-9]+", amount)
        }}
        for asof in sorted(periods)
    ]


def matching_balance_sheet(rows, start, end):
    series = balance_sheet_series(rows, start, end)
    return series[-1] if series else None


@lru_cache(maxsize=512)
def _financial_chart(reit_number, time_bucket, endpoint):
    data = _client.query(endpoint, {"reitsNo": str(reit_number)}).get("data")
    if not isinstance(data, list):
        raise ValueError("Unexpected financial chart data")
    return data


def listed_reit(reit_number):
    catalog = json.loads(PUBLIC_CATALOG_PATH.read_text())
    listing = next(entry for entry in catalog["lists"] if entry["kind"] == "reits")
    record = next((row for row in listing["records"] if row["reitsNo"] == reit_number), None)
    if record is None:
        raise LookupError("REIT outside the current catalog")
    return record


def _fiscal_key(text):
    match = FISCAL_PERIOD.search(str(text).replace(r"\n", " ").replace("_", " "))
    return (match[1], "".join(match[2].split())) if match else None


def _issuer_name(text):
    return re.sub(r"\s+|주식회사|㈜|\(주\)", "", str(text))


def _link_notices(records, chart_rows, notices, issuer):
    dates_by_period = {}
    for row in chart_rows:
        key = _fiscal_key(row.get("psacntQuNo"))
        if key and row.get("stacntRelmDe") in records:
            dates_by_period.setdefault(key, set()).add(row["stacntRelmDe"])

    for notice in notices:
        if _issuer_name(notice.get("cmpnyNm")) != issuer:
            continue
        title = str(notice.get("changeCn", "")).replace(r"\n", "\n").split("\n", 1)[0]
        candidates = dates_by_period.get(_fiscal_key(title), set())
        published = notice.get("pblntfDe")
        try:
            published = date.fromisoformat(str(published)).isoformat()
        except ValueError:
            continue
        if len(candidates) != 1:
            continue
        asof = next(iter(candidates))
        if asof <= published and notice.get("notice_url"):
            filings = records[asof].setdefault("filings", [])
            filings.append({"publishedAt": published, "noticeUrl": notice["notice_url"]})

    for row in records.values():
        if filings := row.get("filings"):
            filings.sort(key=lambda filing: filing["publishedAt"], reverse=True)
            row.update(filings[0])


def _add_report_income(reit_number, records):
    sample = report_sample(reit_number)
    if sample is None:
        return
    document = sample["document"]
    statement = next((item for item in sample["structured"]["financial_statements"]
                      if item["type"] == "income_statement"), None)
    if not statement or statement["unit"] != "KRW":
        return
    dates = [value.replace(".", "-") for value in statement["date_context"]]
    if len(dates) != 4 or dates[:2] != [document["period_start"], document["period_end"]]:
        return
    headers = statement["raw_headers"][-1]
    if len(headers) != 5 or (headers[1], headers[3]) != ("최근3개월", "최근3개월"):
        return
    source_row = records.get(document["period_end"], {})
    source_published = document.get("disclosure_date")
    if source_row and source_published and document.get("disclosure_url"):
        filing = {"publishedAt": source_published, "noticeUrl": document["disclosure_url"]}
        filings = source_row.setdefault("filings", [])
        if filing not in filings:
            filings.append(filing)
            filings.sort(key=lambda item: item["publishedAt"], reverse=True)
            source_row.update(filings[0])
    source_published = source_published or next((
        item["publishedAt"] for item in source_row.get("filings", [])
        if document["original_filename"].endswith(f'_{item["publishedAt"].replace("-", "")}.pdf')
    ), None)
    starts = statement.get("recent_three_month_starts", dates[::2])
    for index, column in enumerate((1, 3)):
        start, end = starts[index], dates[index * 2 + 1]
        if end not in records:
            continue
        values = {}
        for account in statement["accounts"]:
            name = account["original_account"].split(maxsplit=1)[-1]
            field = REPORT_ACCOUNTS.get(name)
            if not field:
                continue
            cell = next((cell for cell in account["cells"] if cell["column_index"] == column), {})
            value = cell.get("value")
            if isinstance(value, str) and re.fullmatch(r"-?[0-9]+", value):
                values[field] = value
        if values:
            records[end]["reportIncome"] = {
                "values": values, "periodStart": start, "publishedAt": source_published,
                "sourceUrl": document["source_page"], "page": statement["page"],
            }


def financial_history(reit_number):
    issuer = _issuer_name(listed_reit(reit_number)["reitsNm"])
    bucket = int(time.monotonic() // 3600)
    records, charts, failed = {}, [], []
    for kind, endpoint, fields in (("balance", CHART, BALANCE_FIELDS), ("income", INCOME_CHART, INCOME_FIELDS)):
        try:
            with _query_lock:
                rows = _financial_chart(reit_number, bucket, endpoint)
            for row in _chart_series(rows, fields):
                records.setdefault(row["asof"], {}).update(row)
            charts.extend(rows)
        except (FetchError, ValueError, TypeError):
            failed.append(kind)
    if len(failed) == 2:
        raise ValueError("Official financial charts unavailable")
    if records:
        try:
            notices = market_detail(reit_number, "disclosures", notice_type="investment-report")
            _link_notices(records, charts, notices["records"], issuer)
        except (FetchError, ValueError, TypeError):
            failed.append("filings")
        _add_report_income(reit_number, records)
    return {
        "records": [records[asof] for asof in sorted(records)],
        "failed": failed, "unit": "KRW", "checkedAt": timestamp(),
    }


def quarterly_detail(reit_number):
    snapshot = current_quarterly_snapshot()
    listed_reit(reit_number)
    start, end = (date.fromisoformat(snapshot[part]) for part in ("start", "end"))
    record = snapshot["records"].get(str(reit_number), {})
    if not record.get("queryFailed") and (record.get("asof") or record.get("chartChecked")):
        return {"end": end.isoformat(), "record": record}
    with _query_lock:
        rows = _financial_chart(reit_number, int(time.monotonic() // 3600), CHART)
    result = matching_balance_sheet(rows, start, end)
    return {"end": end.isoformat(), "record": {**(result or {}), "chartChecked": True}}


def collection_in_progress():
    try:
        with COLLECTION_LOCK.open("r") as lock:
            flock(lock, LOCK_EX | LOCK_NB)
    except FileNotFoundError:
        return False
    except BlockingIOError:
        return True
    return False


def collect(refresh=False, refresh_catalog=False):
    COLLECTION_LOCK.parent.mkdir(parents=True, exist_ok=True)
    with COLLECTION_LOCK.open("a") as lock:
        flock(lock, LOCK_EX | LOCK_NB)
        if refresh_catalog:
            collect_public_catalog(full_reits=True)
        return collect_catalog(refresh)


def collect_catalog(refresh):
    catalog = json.loads(PUBLIC_CATALOG_PATH.read_text())
    reits = next(listing for listing in catalog["lists"] if listing["kind"] == "reits")
    if not reits.get("complete"):
        raise ValueError("Full REIT catalog is required")

    snapshot = current_quarterly_snapshot()
    start, end = (date.fromisoformat(snapshot[part]) for part in ("start", "end"))
    prior = snapshot["records"]
    ids = [str(int(reit["reitsNo"])) for reit in reits["records"]]
    records = {number: prior[number] for number in ids if number in prior}
    snapshot.update(records=records, catalog_checked_at=catalog["checked_at"], catalog_count=len(ids))
    client = PublicWeb()
    pending = [number for number in ids if refresh or not (
        records.get(number, {}).get("chartChecked") and not records[number].get("queryFailed")
    )]
    print(f"{start} to {end}: checking {len(pending)} of {len(ids)} catalog REITs", flush=True)

    def save():
        snapshot["checked_at"] = timestamp()
        write_json(SNAPSHOT_PATH, snapshot)

    try:
        for index, number in enumerate(pending, 1):
            try:
                rows = client.query(CHART, {"reitsNo": number})["data"]
                records[number] = {**(matching_balance_sheet(rows, start, end) or {}), "chartChecked": True}
            except FetchError as exc:
                if exc.code in {"RATE_LIMITED", "HTTP_DENIED", "NETWORK_DENIED", "TLS_VERIFICATION_FAILED", "PROXY_CONNECTION_FAILED"}:
                    raise
                records[number] = {**records.get(number, {}), "queryFailed": True}
            except (AttributeError, KeyError, TypeError, ValueError):
                records[number] = {**records.get(number, {}), "queryFailed": True}
            if index % 20 == 0:
                save()
                print(f"Checked {index} / {len(pending)}", flush=True)
    finally:
        save()

    failures = sum(row.get("queryFailed", False) for row in records.values())
    print(f"{len(records)} catalog records, "
          f"{sum('assetsSum' in row for row in records.values())} with published assets, "
          f"{failures} query failures", flush=True)
    return failures


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", action="store_true", help="Recheck the current quarter, including previous successful queries.")
    raise SystemExit(1 if collect(parser.parse_args().refresh) else 0)
