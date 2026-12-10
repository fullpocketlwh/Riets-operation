"""Catalog snapshots from the national REIT information system."""
import argparse
import json
from math import ceil
from .probe import EVIDENCE, timestamp, write_json
from .public_web import BASE, PublicWeb

PUBLIC_CATALOG_PATH = EVIDENCE / "public-catalog.json"
PAGE_SIZE = 10
LISTINGS = (
    (
        "reits", "리츠 기본정보", "/reits/prmpc/searchPrmpcOper",
        "/reits/prmpc/prmpcOperSearch?pmn=71",
        dict.fromkeys((
            "reitsNm", "mberNm", "invtTrgetCode", "pssrpCode", "totAssets1",
            "totAssets2", "ratio1", "ratio2", "reitsTyCode", "confmDe1", "confmDe2",
            "reitsNo",
        ), ""),
        ("reitsNo", "reitsNm", "mberNm", "reitsTyNm", "invtTrgetNm", "confmDe",
         "cnfmAtNm", "fondDe", "lstDe", "pssrpNm", "cxfc", "telno", "addr", "ratio",
         "prjctReitsAt", "bsnsReprtAt", "totAssets"),
    ),
    (
        "amc", "AMC 기본정보", "/reits/cmpny/searchCmpnyAncpr",
        "/reits/cmpny/cmpnyAncprSearch?pmn=41",
        {"dummy": "", "mberNm": "", "cnfmCode": "", "bsnmTyCode": "RT01100002"},
        ("mberNo", "mberNm", "cnfmNm", "cnfmDt"),
    ),
)


def read_listing(client, spec, full):
    kind, title, endpoint, page, filters, fields = spec
    page_size = 50 if full else PAGE_SIZE
    records = []
    seen = set()
    expected_total = None
    page_count = 1
    page_number = 1
    while page_number <= page_count:
        params = {**filters, "pageSize": page_size, "pageNum": page_number}
        data = client.query(endpoint, params)["data"]
        rows = data["list"]
        total = data.get("total")
        if not isinstance(rows, list) or len(rows) > page_size:
            raise ValueError(f"{kind}: unexpected page {page_number}")
        if full:
            if type(total) not in (int, float) or not 0 <= total <= 5000 or int(total) != total:
                raise ValueError(f"{kind}: unexpected official count")
            if data.get("pageNum") != page_number or data.get("pageSize") != page_size:
                raise ValueError("Official page parameters did not match the request")
            if page_number == 1:
                expected_total = int(total)
                page_count = max(1, ceil(expected_total / page_size))
            if total != expected_total or len(rows) != min(page_size, expected_total - len(records)):
                raise ValueError("Official list changed during collection")
        for row in rows:
            if not isinstance(row, dict) or row.get(fields[0]) is None or not row.get(fields[1]):
                raise ValueError("Public catalog row has no identity")
            record_id = row[fields[0]]
            if full and record_id in seen:
                raise ValueError(f"{kind}: duplicate company number in official pages")
            seen.add(record_id)
            records.append({name: row.get(name) for name in fields})
        page_number += 1
    if full and len(records) != expected_total:
        raise ValueError(f"{kind}: full count did not match the official count")
    return {"kind": kind, "title": title, "source_url": BASE + page,
            "total": total, "records": records, "complete": full}


def collect(full_reits=False):
    previous = json.loads(PUBLIC_CATALOG_PATH.read_text()) if PUBLIC_CATALOG_PATH.exists() else {}
    prior_full = next((listing for listing in previous.get("lists", [])
                       if listing["kind"] == "reits" and listing.get("complete")), None)
    if prior_full and not full_reits:
        raise ValueError("A full REIT snapshot already exists. Use --all-reits to refresh it.")
    client = PublicWeb()
    lists = [read_listing(client, spec, full_reits) for spec in LISTINGS]
    examples = []
    if not full_reits:
        _, _, endpoint, _, filters, fields = LISTINGS[0]
        result = client.query(endpoint, {
            **filters, "reitsNm": "케이비용인아산리테일", "pageSize": PAGE_SIZE, "pageNum": 1,
        })["data"]["list"]
        examples = [{name: row.get(name) for name in fields} for row in result
                    if row.get("reitsNo") == 697 and row.get("reitsNm")]
    write_json(PUBLIC_CATALOG_PATH, {
        "checked_at": timestamp(), "page_size": PAGE_SIZE, "lists": lists, "examples": examples,
    })
    for listing in lists:
        print(listing["kind"], len(listing["records"]), "rows; source total:", listing["total"],
              "complete:", listing["complete"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--all-reits", action="store_true", help="Collect and verify all REIT and AMC list pages.")
    collect(full_reits=parser.parse_args().all_reits)
