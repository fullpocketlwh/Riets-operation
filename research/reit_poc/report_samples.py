"""Manually verified public reports available in the financial views."""
import json

from .probe import EVIDENCE

REPORT_FILES = {"697": "retail-document.json", "141": "homaesil-document.json"}


def report_sample(reit_number):
    filename = REPORT_FILES.get(str(reit_number))
    if filename is None:
        return None
    path = EVIDENCE / filename
    if not path.is_file():
        return None
    sample = json.loads(path.read_text())
    if sample["document"]["source_listing_company_number"] != str(reit_number):
        raise ValueError("Archived report company does not match the selected REIT")
    return sample


def report_samples():
    return {number: sample for number in REPORT_FILES if (sample := report_sample(number))}
