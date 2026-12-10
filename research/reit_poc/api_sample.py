"""Retrieve and save one official record per service, with redacted diagnostics."""
import json

from .official_api import APIError, OfficialAPI
from .probe import EVIDENCE, timestamp, write_json

API_SAMPLE_PATH = EVIDENCE / "official-api-sample.json"

SERVICES = (
    ("reits_api_docs", "getReitsCmpnyList", "리츠 기본정보",
     ("reitsNo", "reitsNm", "amcNm", "reitsTyNm", "assetsTotalAmount", "ratio")),
    ("amc_api_docs", "getAmcCmpnyList", "AMC 기본정보",
     ("amcNo", "amcNm", "confmCodeNm", "confmDe", "caplAmount")),
)


def sample_records(payload, fields):
    body = payload.get("response", payload)["body"]
    items = body.get("items")
    if isinstance(items, dict):
        if "item" not in items:
            raise APIError("API_INVALID_ITEMS", 200)
        items = items.get("item")
    if items is None or items == "":
        if body.get("totalCount") not in (0, "0"):
            raise APIError("API_INVALID_ITEMS", 200)
        items = []
    if isinstance(items, dict):
        items = [items]
    if not isinstance(items, list) or len(items) > 1:
        raise APIError("API_UNEXPECTED_SAMPLE_SIZE", 200)
    records = []
    for item in items:
        if not isinstance(item, dict) or item.get(fields[0]) is None or not item.get(fields[1]):
            raise APIError("API_INVALID_ITEM", 200)
        records.append({k: item[k] for k in fields if type(item.get(k)) in (str, int, float)})
    total = body.get("totalCount")
    return records, total if type(total) in (int, str) else None


def run_api_sample(client=None, output=API_SAMPLE_PATH):
    client = client or OfficialAPI()
    results = []
    for service, operation, name, fields in SERVICES:
        entry = {"operation": operation, "name": name, "status": "FAILED"}
        try:
            response = client.get_page(service, operation)
            records, total = sample_records(response["response"], fields)
            entry.update(status="VERIFIED", http_status=200, records=records, total_count=total)
        except APIError as exc:
            entry.update(error_code=exc.code, http_status=exc.status, result_code=exc.result_code)
        results.append(entry)
    report = {"checked_at": timestamp(), "page_no": 1, "rows_per_service": 1, "services": results}
    write_json(output, report)
    return report


def main():
    report = run_api_sample()
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return int(any(item["status"] == "FAILED" for item in report["services"]))


if __name__ == "__main__":
    raise SystemExit(main())
