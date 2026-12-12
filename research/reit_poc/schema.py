from datetime import date
from typing import Literal
from pydantic import BaseModel,ConfigDict,Field,model_validator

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

EVENT_TYPES=Literal['ASSET_ACQUISITION','ASSET_DISPOSAL','LOAN_NEW','LOAN_REFINANCE','CAPITAL_INCREASE','CAPITAL_DECREASE',
    'DIVIDEND','CONTRACT_CHANGE','AMC_CHANGE','ARTICLES_AMENDMENT','OFFICER_CHANGE','OTHER']
MISSING_REASONS=Literal['NOT_DISCLOSED','NOT_IN_SOURCE','PARSE_FAILED','SOURCE_BLOCKED','OUT_OF_SCOPE']

class DisclosureEvent(BaseModel):
    """docs/06 8.1: one disclosure -> N agenda events; resolution and execution are separate stages."""
    model_config=ConfigDict(extra='forbid')
    event_id:str
    disclosure_id:int
    agenda_no:int|None
    agenda_title:str  # original wording, kept even when event_type is OTHER
    event_type:EVENT_TYPES
    stage:Literal['RESOLVED','EXECUTED','CANCELLED','UNCONFIRMED']
    published_on:date
    resolved_on:date|None
    executed_on:date|None
    linked_event_id:str|None=None
    missing:dict[Literal['agenda_no','resolved_on','executed_on'],MISSING_REASONS]
    source_kind:Literal['WEB','PARSE']
    source_url:str
    source_location:str
    collected_at:str
    extraction_method:Literal['JSON_FIELD','PDF_TEXT','PDF_TABLE','OCR','MANUAL']
    verification_status:Literal['RAW']
    is_correction:bool|None=None

    @model_validator(mode='after')
    def every_empty_field_has_a_reason(self):
        for name in ('agenda_no','resolved_on','executed_on'):
            if (getattr(self,name) is None)!=(name in self.missing):
                raise ValueError(f'{name}: missing reason required exactly when the value is empty')
        if self.stage=='EXECUTED' and self.executed_on is None:
            raise ValueError('EXECUTED requires executed_on')
        return self
