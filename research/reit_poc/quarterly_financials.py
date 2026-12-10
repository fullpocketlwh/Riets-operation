"""Official REIT balance-sheet figures for the latest completed calendar quarter."""
import argparse
from datetime import date, datetime, timedelta
from fcntl import LOCK_EX, LOCK_NB, flock
from functools import lru_cache
import json
from threading import Lock
import time
from zoneinfo import ZoneInfo

from .probe import EVIDENCE, timestamp, write_json
from .public_catalog import PUBLIC_CATALOG_PATH, collect as collect_public_catalog
from .public_web import BASE, PublicWeb
from .transport import FetchError

SNAPSHOT_PATH = EVIDENCE / "quarterly-financials.json"
COLLECTION_LOCK = EVIDENCE.parent / "data" / "quarterly-financials.lock"
REPORTS_PAGE = BASE + "/reits/pblntf/invtReprt/pblntfInvtReprtSearch?pmn=38"
CHART = "/reits/prmpc/searchPrmpcOperTab01_02"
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


def matching_balance_sheet(rows, start, end):
    if not isinstance(rows, list) or len(rows) > 6:
        raise ValueError("Unexpected financial series")
    periods = {}
    for row in rows:
        if not row.get("stacntRelmDe"):
            continue
        asof = date.fromisoformat(row["stacntRelmDe"])
        if not start <= asof <= end:
            continue
        values = {field: row.get(field) for field in ("assetsSum", "debtSum", "caplSum")}
        if asof in periods and periods[asof] != values:
            raise ValueError("Conflicting balance sheets for the same date")
        periods[asof] = values
    if not periods:
        return None
    asof = max(periods)
    balance_sheet = {"asof": asof.isoformat()}
    for field, amount in periods[asof].items():
        if isinstance(amount, str) and amount.removeprefix("-").isascii() and amount.removeprefix("-").isdecimal():
            balance_sheet[field] = amount
    return balance_sheet


@lru_cache(maxsize=512)
def _quarterly_detail(reit_number, start, end, time_bucket):
    rows = _client.query(CHART, {"reitsNo": str(reit_number)})["data"]
    balance = matching_balance_sheet(rows, start, end)
    return {**(balance or {}), "chartChecked": True}


def quarterly_detail(reit_number):
    snapshot = current_quarterly_snapshot()
    catalog = json.loads(PUBLIC_CATALOG_PATH.read_text())
    listing = next(entry for entry in catalog["lists"] if entry["kind"] == "reits")
    if not any(row["reitsNo"] == reit_number for row in listing["records"]):
        raise LookupError("REIT outside the current catalog")
    start, end = (date.fromisoformat(snapshot[part]) for part in ("start", "end"))
    record = snapshot["records"].get(str(reit_number), {})
    if not record.get("queryFailed") and (record.get("asof") or record.get("chartChecked")):
        return {"end": end.isoformat(), "record": record}
    with _query_lock:
        result = _quarterly_detail(reit_number, start, end, int(time.monotonic() // 3600))
    return {"end": end.isoformat(), "record": result}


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
