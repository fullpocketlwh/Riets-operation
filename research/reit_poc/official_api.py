"""Bounded client for the two services documented by the public data portal."""
import json
import os
import re

import requests

from .probe import ROOT
from .transport import FetchError


class APIError(FetchError):
    def __init__(self, code, status=None, result_code=None):
        super().__init__(code, status)
        self.result_code = result_code


def result_code(value):
    if type(value) in (str, int) and re.fullmatch(r"[0-9]{1,4}", str(value)):
        return str(value)
    return None


def read_response(response):
    body = bytearray()
    for chunk in response.iter_content(65536):
        body.extend(chunk)
        if len(body) > 2 * 1024 * 1024:
            raise APIError("API_RESPONSE_TOO_LARGE", response.status_code)
    try:
        payload = json.loads(body)
    except (ValueError, UnicodeError):
        raise APIError("API_NON_JSON_RESPONSE", response.status_code) from None
    if not isinstance(payload, dict):
        raise APIError("API_INVALID_RESPONSE", response.status_code)
    return payload


class OfficialAPI:
    def __init__(self, session=None):
        self.session = session or requests.Session()

    def get_page(self, service, operation, identifiers=None):
        if service not in ("reits_api_docs", "amc_api_docs"):
            raise ValueError("Unknown service")
        spec = json.loads((ROOT / "docs" / "research" / (service + ".operations.json")).read_text())
        matches = [op for op in spec["operations"] if op["url"].endswith("/" + operation)]
        if len(matches) != 1:
            raise ValueError("Operation not in captured official specification")
        op = matches[0]
        url = op["url"]
        if not url.startswith("https://apis.data.go.kr/1613000/ReitsService/"):
            raise ValueError("Unexpected API destination")
        key = os.environ.get("DATA_GO_KR_SERVICE_KEY")
        if not key:
            raise APIError("MISSING_DATA_GO_KR_SERVICE_KEY")
        params = {"pageNo": 1, "numOfRows": 1, **(identifiers or {})}
        allowed = {p["name"] for p in op["request_parameters"]} - {"serviceKey"}
        if set(params) - allowed:
            raise ValueError("Unknown request parameter")
        for parameter in op["request_parameters"]:
            name = parameter["name"]
            if parameter.get("required") and name != "serviceKey" and params.get(name) is None:
                raise ValueError("Missing required identifier")
        if params["pageNo"] != 1 or params["numOfRows"] != 1:
            raise ValueError("PoC is limited to one sample result")

        try:
            with self.session.get(
                url, params={**params, "serviceKey": key}, timeout=(10, 25),
                allow_redirects=False, stream=True,
            ) as response:
                status = response.status_code
                if 300 <= status < 400:
                    raise APIError("API_UNEXPECTED_REDIRECT", status)
                try:
                    payload = read_response(response)
                except APIError as exc:
                    if status != 200 and exc.code == "API_NON_JSON_RESPONSE":
                        raise APIError("API_HTTP_ERROR", status) from None
                    raise
                if key in json.dumps(payload, ensure_ascii=False):
                    raise APIError("API_RESPONSE_CONTAINS_CREDENTIAL", status)
                envelope = payload.get("response", payload)
                if not isinstance(envelope, dict):
                    raise APIError("API_INVALID_RESPONSE", status)
                header = envelope.get("header") or {}
                gateway = payload.get("OpenAPI_ServiceResponse") or {}
                if isinstance(gateway, dict):
                    gateway = gateway.get("cmmMsgHeader") or {}
                code = result_code(header.get("resultCode")) if isinstance(header, dict) else None
                if code is None and isinstance(gateway, dict):
                    code = result_code(gateway.get("returnReasonCode"))
                if status != 200:
                    raise APIError("API_HTTP_ERROR", status, code)
                if code not in ("200", "00", "0"):
                    raise APIError("API_RESULT_NOT_SUCCESS", status, code)
                if not isinstance(envelope.get("body"), dict):
                    raise APIError("API_INVALID_RESPONSE", status, code)
                return {"operation": operation, "request": params, "response": payload, "status": "VERIFIED"}
        except requests.exceptions.RequestException:
            raise APIError("API_CONNECTION_FAILED") from None
