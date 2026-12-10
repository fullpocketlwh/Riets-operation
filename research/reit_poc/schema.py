from typing import Literal
from pydantic import BaseModel,ConfigDict,Field

class Evidence(BaseModel):
    model_config=ConfigDict(extra='forbid')
    page:int=Field(ge=1)
    quote:str
    validation_status:Literal['REVIEW_REQUIRED']

class FinancialCandidate(Evidence):
    original_account:str
    standard_account:str
    value:None=None
    period:None=None
    unit:None=None
    statement_scope:None=None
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
