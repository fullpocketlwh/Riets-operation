"""First-page detail queries used by the official REIT information site."""
import json
import time
from functools import lru_cache
from threading import Lock

from .probe import timestamp
from .public_catalog import PUBLIC_CATALOG_PATH
from .public_web import BASE, PublicWeb

COMPANY_DETAIL = "/reits/prmpc/searchPrmpcOperTab01_01"
COMPANY_FIELDS = (
    "reitsNm", "mberNm", "reitsTyNm", "invtTrgetNm", "cnfmAtNm", "confmDe", "fondDe",
    "lstDe", "pssrpNm", "cxfc", "telno", "addr", "ratio", "prjctReitsAt", "bsnsReprtAt",
    "totAssets", "cmpnyDebt", "cmpnyCaplSm", "cmpnyCapl", "baseYear", "psacntNo", "quNo",
)

LOOKUPS = {
    "assets": (
        "/reits/pblntf/invtTrgt/searchInvtTrgtPage01", "estateInvtCmpnyNo",
        ("nm", "typeNm", "invtTrget", "adres", "estatePlotAr", "estateGfa",
         "estateCompetDe", "ratio", "lstAtNm", "lstDe", "cnfmAtDe", "prjctReitsAt", "bsnsReprtAt"),
    ),
    "disclosures": (
        "/reits/pblntf/cmpny/searchPblntfCmpny", "cmpnyNo",
        ("matterNm", "pblntfDe", "progrsSttusNm", "changeCn", "pmUpdtAt"),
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


def market_detail(reit_number, kind):
    catalog = json.loads(PUBLIC_CATALOG_PATH.read_text())
    records = next(item["records"] for item in catalog["lists"] if item["kind"] == "reits")
    selected = next((row for row in [*records, *catalog.get("examples", [])]
                     if row["reitsNo"] == reit_number), None)
    if selected is None:
        raise LookupError("REIT outside the current catalog")
    with _query_lock:
        return _fetch_detail(reit_number, kind, selected.get("bsnsReprtAt") == "Y",
                             int(time.monotonic() // 900))


@lru_cache(maxsize=48)
def _fetch_detail(reit_number, kind, project_report, time_bucket):
    if kind == "companies":
        result = _client.query(COMPANY_DETAIL, {"reitsNo": str(reit_number)})
        data = result.get("data")
        if not isinstance(data, dict):
            raise ValueError("Unexpected company detail")
        return {field: data[field] for field in COMPANY_FIELDS if type(data.get(field)) in (str, int, float)}

    endpoint, id_field, fields = LOOKUPS[kind]
    result = _client.query(endpoint, {id_field: str(reit_number), "pageNum": 1, "pageSize": 10})
    data = result.get("data")
    if not isinstance(data, dict) or not isinstance(data.get("list"), list):
        raise ValueError("Unexpected detail response")
    raw = data["list"]
    if len(raw) > 10 or not all(isinstance(row, dict) for row in raw):
        raise ValueError("Unexpected detail list")
    records = []
    for row in raw:
        values = {field: row[field] for field in fields if type(row.get(field)) in (str, int, float)}
        if values.get("prjctReitsAt") == "Y" and values.get("bsnsReprtAt") == "Y":
            values.pop("ratio", None)
        records.append(values)
    report_flag = "Y" if project_report else "N"
    return {
        "records": records, "total": data.get("total"), "checked_at": timestamp(),
        "source_url": f"{BASE}/reits/prmpc/prmpcOperSearchTab?pmn=31&no={reit_number}&type={report_flag}",
    }
