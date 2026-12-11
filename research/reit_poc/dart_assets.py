"""OpenDART supplement for missing REIT assets in the current catalog quarter."""
import io
import json
import os
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import date
from xml.etree import ElementTree
from zipfile import BadZipFile, ZipFile

import requests

from .official_api import read_response
from .probe import ROOT, timestamp, write_json
from .transport import FetchError

BASE = "https://opendart.fss.or.kr/api/"
SOURCE = "https://dart.fss.or.kr/dsaf001/main.do?rcpNo="
CACHE_PATH = ROOT / "research" / "data" / "dart-assets.json"
REPORT_CODES = ("11014", "11013", "11012", "11011")
BATCH_SIZE = 25
ZIP_LIMIT = 16 * 1024 * 1024
XML_LIMIT = 96 * 1024 * 1024


def configured():
    return bool(os.environ.get("OPENDART_API_KEY", "").strip())


def snapshot(quarter):
    empty = {"start": quarter["start"], "end": quarter["end"], "records": {}, "checked_at": None}
    if CACHE_PATH.is_file():
        data = json.loads(CACHE_PATH.read_text())
        if (data["start"], data["end"]) == (empty["start"], empty["end"]):
            return data
    return empty


class DartClient:
    def __init__(self, session):
        self.key = os.environ.get("OPENDART_API_KEY", "").strip()
        if not self.key:
            raise FetchError("DART_KEY_MISSING")
        self.session = session

    def get(self, operation, params):
        if operation not in {"corpCode.xml", "fnlttMultiAcnt.json"}:
            raise ValueError("Unsupported OpenDART operation")
        try:
            with self.session.get(BASE + operation, params={"crtfc_key": self.key, **params},
                                  timeout=(8, 20), allow_redirects=False, stream=True) as response:
                if response.status_code != 200:
                    raise FetchError("DART_HTTP_ERROR", response.status_code)
                if operation == "corpCode.xml":
                    content = bytearray()
                    for chunk in response.iter_content(65536):
                        content.extend(chunk)
                        if len(content) > ZIP_LIMIT:
                            raise FetchError("DART_INVALID_RESPONSE")
                    if content.startswith(b"PK"):
                        return content
                    # The corporate code endpoint reports errors as XML.
                    status = re.search(rb"<status>\s*([0-9]{3})\s*</status>", content[:8192])
                    raise_status(status[1].decode() if status else None)
                data = read_response(response)
                if data.get("status") == "013":
                    return []
                if data.get("status") != "000":
                    raise_status(data.get("status"))
                rows = data.get("list")
                if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
                    raise FetchError("DART_INVALID_RESPONSE")
                return rows
        except requests.RequestException:
            raise FetchError("DART_CONNECTION_FAILED") from None


def raise_status(status):
    status = status if isinstance(status, str) else None
    code = {
        "010": "DART_KEY_REJECTED",
        "011": "DART_KEY_REJECTED",
        "012": "DART_ACCESS_DENIED",
        "020": "DART_RATE_LIMITED",
        "901": "DART_ACCESS_DENIED",
    }.get(status, "DART_INVALID_RESPONSE")
    raise FetchError(code)


def company_key(name):
    normalized = re.sub(r"\s+", "", unicodedata.normalize("NFKC", name or "")).casefold()
    return re.sub(r"^(\(주\)|주식회사)|(\(주\)|주식회사)$", "", normalized)


def match_company_codes(archive, names):
    matches = defaultdict(set)
    try:
        with ZipFile(io.BytesIO(archive)) as zipped:
            xml = zipped.getinfo("CORPCODE.xml")
            if not 0 < xml.file_size <= XML_LIMIT:
                raise FetchError("DART_INVALID_CORP_CODES")
            with zipped.open(xml) as source:
                for _, node in ElementTree.iterparse(source, events=("end",)):
                    if node.tag != "list":
                        continue
                    name = company_key(node.findtext("corp_name"))
                    code = node.findtext("corp_code") or ""
                    if name in names and re.fullmatch(r"[0-9]{8}", code):
                        matches[name].add(code)
                    node.clear()
    except (BadZipFile, ElementTree.ParseError, KeyError, RuntimeError, ValueError):
        raise FetchError("DART_INVALID_CORP_CODES") from None
    return {name: next(iter(codes)) for name, codes in matches.items() if len(codes) == 1}


def matching_statement(row, quarter):
    if (row.get("fs_div"), row.get("sj_div"), row.get("account_nm"), row.get("currency")) != (
        "OFS", "BS", "자산총계", "KRW"
    ):
        return None
    closing = re.fullmatch(r"\s*(\d{4})[.-]\s*(\d{2})[.-]\s*(\d{2})(?:\s*현재)?\s*",
                           str(row.get("thstrm_dt", "")))
    amount = str(row.get("thstrm_amount", "")).strip()
    receipt = str(row.get("rcept_no", ""))
    if not closing or not re.fullmatch(r"[0-9]{14}", receipt):
        return None
    if not re.fullmatch(r"[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+", amount):
        return None
    try:
        asof = date(*map(int, closing.groups())).isoformat()
    except ValueError:
        return None
    if not quarter["start"] <= asof <= quarter["end"]:
        return None
    return {"asof": asof, "assetsSum": str(int(amount.replace(",", ""))),
            "rceptNo": receipt, "sourceUrl": SOURCE + receipt, "currency": "KRW",
            "scope": "별도", "verification": "MATCHED_STATEMENT"}


def official_asset_present(row, quarter):
    value = row.get("assetsSum")
    return (quarter["start"] <= str(row.get("asof") or "") <= quarter["end"]
            and isinstance(value, str) and bool(re.fullmatch(r"[0-9]+", value)))


def collect(listed_reits, quarter):
    reits = {str(int(row["reitsNo"])): company_key(row["reitsNm"]) for row in listed_reits}
    name_counts = Counter(reits.values())
    pending = {number: name for number, name in reits.items()
               if not official_asset_present(quarter["records"].get(number, {}), quarter)}
    checked_at = timestamp()
    records = {number: {"status": "NO_COMPANY_MATCH"} for number in pending}
    names = {name for name in pending.values() if name and name_counts[name] == 1}
    if names:
        with requests.Session() as session:
            client = DartClient(session)
            codes = match_company_codes(client.get("corpCode.xml", {}), names)
            code_counts = Counter(codes.values())
            by_code = {codes[name]: number for number, name in pending.items()
                       if name in codes and code_counts[codes[name]] == 1}
            for number in by_code.values():
                records[number] = {"status": "NO_STATEMENT"}
            results = defaultdict(list)
            code_list = sorted(by_code)
            for start in range(0, len(code_list), BATCH_SIZE):
                batch = code_list[start:start + BATCH_SIZE]
                for report in REPORT_CODES:
                    rows = client.get("fnlttMultiAcnt.json", {"corp_code": ",".join(batch),
                                      "bsns_year": quarter["end"][:4], "reprt_code": report})
                    for row in rows:
                        code = row.get("corp_code")
                        if code in batch and (statement := matching_statement(row, quarter)):
                            results[code].append(statement)
            for code, candidates in results.items():
                latest = max((row["asof"], row["rceptNo"]) for row in candidates)
                top = [row for row in candidates if (row["asof"], row["rceptNo"]) == latest]
                if len({row["assetsSum"] for row in top}) == 1:
                    records[by_code[code]] = {"status": "VERIFIED", "corpCode": code,
                                              "checkedAt": checked_at, **top[0]}
    write_json(CACHE_PATH, {"start": quarter["start"], "end": quarter["end"],
                           "checked_at": checked_at, "records": records})
