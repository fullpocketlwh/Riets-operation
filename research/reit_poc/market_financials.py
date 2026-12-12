"""Disclosure-dated balance sheets from the archived public report samples."""
from datetime import date
import re

ACCOUNTS = {
    "total_assets": "assetsSum",
    "total_liabilities": "debtSum",
    "total_equity": "caplSum",
}


def published_balances(samples):
    records = []
    for number, sample in samples.items():
        document, structured = sample["document"], sample["structured"]
        published, notice_url = document.get("disclosure_date"), document.get("disclosure_url")
        asof = document.get("period_end")
        try:
            if date.fromisoformat(asof) > date.fromisoformat(published) or not notice_url:
                continue
        except (ValueError, TypeError):
            continue

        if document["sha256"] != structured.get("document_sha256") or not any(
            check.get("type") == "balance_sheet_arithmetic_same_table" and check.get("status") == "VERIFIED"
            for check in structured.get("checks", [])
        ):
            continue
        rows = [fact for fact in structured["financial_facts"] if fact.get("asof") == asof
                and fact.get("unit") == "KRW" and fact.get("standard_account") in ACCOUNTS]
        if len(rows) != len(ACCOUNTS) or len({fact["standard_account"] for fact in rows}) != len(ACCOUNTS):
            continue
        if len({(fact["page"], fact["table_index"]) for fact in rows}) != 1:
            continue
        amounts = {ACCOUNTS[fact["standard_account"]]: fact.get("value") for fact in rows}
        if not all(isinstance(value, str) and re.fullmatch(r"-?[0-9]+", value) for value in amounts.values()):
            continue
        if int(amounts["assetsSum"]) < 0 or int(amounts["assetsSum"]) != int(amounts["debtSum"]) + int(amounts["caplSum"]):
            continue
        scopes = {fact.get("fs_scope") or fact.get("statement_scope") for fact in rows}
        scope = next(iter(scopes)) if len(scopes) == 1 else None
        records.append({
            "reitsNo": int(number), "asof": asof, "publishedAt": published, **amounts,
            "noticeUrl": notice_url, "sourceUrl": document["source_page"], "sourcePage": rows[0]["page"],
            "sourceSha256": document["sha256"], "collectedAt": document["downloaded_at"],
            "unit": "KRW", "fs_scope": scope if scope in ("CONSOLIDATED", "SEPARATE") else "UNKNOWN",
        })
    return records
