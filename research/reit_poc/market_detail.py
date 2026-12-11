"""Detail queries used by the official REIT information site."""
import json
import time
from functools import lru_cache
from threading import Lock

from .probe import timestamp
from .public_catalog import PUBLIC_CATALOG_PATH
from .public_web import BASE, LISTS, PublicWeb

COMPANY_DETAIL = "/reits/prmpc/searchPrmpcOperTab01_01"
NOTICE_TYPES = {"board": "RT02100010", "shareholders": "RT02100017", "investment-report": "RT02100025"}
COMPANY_FIELDS = (
    "reitsNm", "mberNm", "reitsTyNm", "invtTrgetNm", "cnfmAtNm", "confmDe", "fondDe",
    "lstDe", "pssrpNm", "cxfc", "telno", "addr", "ratio", "prjctReitsAt", "bsnsReprtAt",
    "totAssets", "cmpnyDebt", "cmpnyCaplSm", "cmpnyCapl", "baseYear", "psacntNo", "quNo",
)

LOOKUPS = {
    "reports": (
        LISTS["investment_reports"], "cmpnyNo",
        ("listYear", "endMt", "psacntNo", "quNo", "updtSttusNm", "reprtNo"),
    ),
    "assets": (
        "/reits/pblntf/invtTrgt/searchInvtTrgtPage01", "estateInvtCmpnyNo",
        ("nm", "typeNm", "invtTrget", "adres", "estatePlotAr", "estateGfa",
         "estateCompetDe", "ratio", "lstAtNm", "lstDe", "cnfmAtDe", "prjctReitsAt", "bsnsReprtAt"),
    ),
    "disclosures": (
        "/reits/pblntf/cmpny/searchPblntfCmpny", "cmpnyNo",
        ("pblntfNo", "cmpnyNm", "matterCode", "matterNm", "pblntfDe", "progrsSttusNm", "changeCn", "pmUpdtAt"),
    ),
    "offerings": (
        "/invt/pssrp/searchPssrpPage01", "mberNo",
        ("pssrpSeNm", "subscrptDe", "stockRcritAmount", "mngtCmpnyNm", "stockCo",
         "rcritAmount", "rcritMth", "payDe", "subscrptPlace", "hdofcLocplc",
         "invtEstateNm", "bsnsPlan"),
    ),
}

_query_lock = Lock()
_client = PublicWeb()


def market_detail(reit_number, kind, page=1, notice_type=""):
    catalog = json.loads(PUBLIC_CATALOG_PATH.read_text())
    records = next(item["records"] for item in catalog["lists"] if item["kind"] == "reits")
    selected = next((row for row in [*records, *catalog.get("examples", [])]
                     if row["reitsNo"] == reit_number), None)
    if selected is None:
        raise LookupError("REIT outside the current catalog")
    with _query_lock:
        return _fetch_detail(reit_number, kind, selected.get("bsnsReprtAt") == "Y",
                             int(time.monotonic() // 900), page, notice_type)


@lru_cache(maxsize=48)
def _fetch_detail(reit_number, kind, project_report, time_bucket, page, notice_type=""):
    if kind == "companies":
        result = _client.query(COMPANY_DETAIL, {"reitsNo": str(reit_number)})
        data = result.get("data")
        if not isinstance(data, dict):
            raise ValueError("Unexpected company detail")
        return {field: data[field] for field in COMPANY_FIELDS if type(data.get(field)) in (str, int, float)}

    endpoint, id_field, fields = LOOKUPS[kind]
    params = {id_field: str(reit_number), "pageNum": page, "pageSize": 10}
    if kind == "reports":
        params.update(listYear="", pblntfDe1="", pblntfDe2="")
    matter_code = NOTICE_TYPES[notice_type] if notice_type else ""
    if kind == "disclosures":
        params["matterCode"] = matter_code
    result = _client.query(endpoint, params)
    data = result.get("data")
    if not isinstance(data, dict):
        raise ValueError("Unexpected detail response")
    raw = data.get("list")
    if kind in {"reports", "disclosures"}:
        if data.get("total") == 0 and (raw is None or raw == []):
            raw = []  # The official empty response returns pageNum and pageSize as zero.
        elif data.get("pageNum") != page or data.get("pageSize") != 10:
            raise ValueError("Public list pagination did not match request")
    if not isinstance(raw, list) or len(raw) > 10 or not all(isinstance(row, dict) for row in raw):
        raise ValueError("Unexpected detail list")
    records = []
    for row in raw:
        if kind == "reports" and str(row.get(id_field)) != str(reit_number):
            raise ValueError("Investment report company does not match the selected REIT")
        if matter_code and row.get("matterCode") != matter_code:
            raise ValueError("Disclosure category did not match request")
        values = {field: row[field] for field in fields if type(row.get(field)) in (str, int, float)}
        if values.get("prjctReitsAt") == "Y" and values.get("bsnsReprtAt") == "Y":
            values.pop("ratio", None)
        if kind == "disclosures":
            number = values.pop("pblntfNo", None)
            if type(number) in (int, float) and 0 < number <= 999999999 and int(number) == number:
                values["notice_url"] = f"{BASE}/reits/pblntf/cmpny/pblntfCmpnySearch?pmn=36&no={int(number)}"
        records.append(values)
    report_flag = "Y" if project_report else "N"
    source = f"{BASE}/reits/prmpc/prmpcOperSearchTab?pmn=31&no={reit_number}&type={report_flag}"
    if kind == "reports":
        source = f"{BASE}/reits/pblntf/invtReprt/pblntfInvtReprtSearch?pmn=38&no={reit_number}"
    return {
        "records": records, "total": data.get("total"), "checked_at": timestamp(),
        "source_url": source,
    }
