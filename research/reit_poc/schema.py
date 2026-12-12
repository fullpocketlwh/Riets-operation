from typing import Literal
from pydantic import BaseModel,ConfigDict,Field

class Evidence(BaseModel):
    model_config=ConfigDict(extra='forbid')
    page:int=Field(ge=1)
    quote:str
    validation_status:Literal['REVIEW_REQUIRED']
    # Required meta v0.2, docs/06_데이터항목정의서.md section 1.
    extraction_method:Literal['API_FIELD','JSON_FIELD','PDF_TEXT','PDF_TABLE','OCR','MANUAL']
    fs_scope:Literal['CONSOLIDATED','SEPARATE','UNKNOWN']|None=None
    missing_reason:Literal['NOT_DISCLOSED','NOT_IN_SOURCE','PARSE_FAILED','SOURCE_BLOCKED','OUT_OF_SCOPE']|None=None
    is_correction:bool|None=None  # None = not confirmed yet; fact records must set it from e.g. updtAt

class FinancialCandidate(Evidence):
    original_account:str
    standard_account:str
    value:None=None
    period:None=None
    unit:None=None
    fs_scope:Literal['UNKNOWN']='UNKNOWN'  # scope is not read from the page yet
    method:Literal['rule_candidate']

class Page(BaseModel):
    page:int=Field(ge=1)
    text:str
    blocks:list[dict]
    tables:list[dict]
    ocr_required:bool

class Extraction(BaseModel):
    model_config=ConfigDict(extra='forbid')
    document_sha256:str=Field(pattern=r'^[a-f0-9]{64}$')
    parser_version:str
    status:Literal['PARTIAL']
    semantic_accuracy:Literal['UNVERIFIED']
    pages:list[Page]
    financial_candidates:list[FinancialCandidate]
    loan_and_contract_evidence:list[Evidence]
    missing_values_policy:str
    ocr_required:bool
