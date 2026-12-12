from decimal import Decimal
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

LOAN_MISSABLE=Literal['tranche','committed_amount','drawn_on','maturity_on','rank','rate_percent']

class LoanFacility(BaseModel):
    """docs/06 8.2: one facility (약정) per lender row; the reported balance is not the committed or drawn amount."""
    model_config=ConfigDict(extra='forbid')
    facility_id:str
    reit_listing_no:str
    lender_raw:str  # original wording, footnote marks included
    lender_name:str  # footnote marks and spacing removed; no other renaming
    tranche:str|None
    committed_amount:Decimal|None
    balance:Decimal
    balance_unit:Literal['KRW_million']
    balance_asof:date
    rate_type:Literal['FIXED','FLOATING','UNKNOWN']
    rate_percent:Decimal|None
    all_in_rate_percent:Decimal|None
    rate_condition_raw:str
    drawn_on:date|None
    maturity_on:date|None
    maturity_window:str|None  # range wording when the report gives no date
    rank:str|None
    collateral_raw:str
    refinances_facility_id:str|None=None
    missing:dict[LOAN_MISSABLE,MISSING_REASONS]
    source_kind:Literal['PARSE']
    source_url:str
    source_location:str
    quote:str
    collected_at:str
    extraction_method:Literal['PDF_TABLE','OCR','MANUAL']
    verification_status:Literal['RAW','VERIFIED']
    is_correction:bool|None=None

    @model_validator(mode='after')
    def every_empty_field_has_a_reason(self):
        for name in LOAN_MISSABLE.__args__:
            if (getattr(self,name) is None)!=(name in self.missing):
                raise ValueError(f'{name}: missing reason required exactly when the value is empty')
        if self.maturity_on is None and not self.maturity_window:
            raise ValueError('maturity needs a date or the reported window')
        return self

class LoanEvent(BaseModel):
    """docs/06 8.2: history rows of a facility. Only events with a date printed in the source are recorded."""
    model_config=ConfigDict(extra='forbid')
    event_id:str
    facility_id:str
    event_type:Literal['DRAWDOWN','INCREASE','REPAYMENT','EXTENSION','REFINANCE','RATE_RESET']
    event_on:date
    amount:Decimal|None
    missing:dict[Literal['amount'],MISSING_REASONS]
    disclosure_event_id:str|None=None  # link to DisclosureEvent when a resolution is found
    source_location:str
    note:str

    @model_validator(mode='after')
    def amount_has_a_reason(self):
        if (self.amount is None)!=('amount' in self.missing):raise ValueError('amount: missing reason required exactly when empty')
        return self
