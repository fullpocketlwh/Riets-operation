"""Conservative evidence extraction, not a verified semantic financial parser."""
from pathlib import Path
import hashlib,re
from decimal import Decimal,InvalidOperation
import fitz
import pdfplumber
from .documents import verify_pdf
from .schema import Extraction

ACCOUNT_MAPPING={
 '자산총계':'total_assets','부채총계':'total_liabilities','자본총계':'total_equity',
 '현금및현금성자산':'cash_and_equivalents','투자부동산':'investment_property',
 '장기차입금':'long_term_borrowings','단기차입금':'short_term_borrowings',
 '영업수익':'operating_revenue','영업이익':'operating_profit','당기순이익':'net_income',
 '이자비용':'interest_expense','영업활동현금흐름':'operating_cash_flow',
}

def parse_number(raw):
    raw=raw.strip().replace(',','').replace(' ','').replace('−','-')
    if raw in ('','-','—','미확인'):return None
    if raw.startswith('(') and raw.endswith(')'):raw='-'+raw[1:-1]
    try:return str(Decimal(raw))
    except InvalidOperation:return None

def extract_pdf(path):
    body=Path(path).read_bytes();verify_pdf(body)
    pages=[];candidates=[];sections=[]
    with fitz.open(stream=body,filetype='pdf') as doc, pdfplumber.open(path) as tables_doc:
        for n,page in enumerate(doc):
            text=page.get_text(sort=True)
            blocks=[{'bbox':list(b[:4]),'text':b[4]} for b in page.get_text('blocks') if len(b)>4 and isinstance(b[4],str)]
            tables=[]
            for table in tables_doc.pages[n].find_tables():
                tables.append({'bbox':list(table.bbox),'rows':table.extract()})
            pages.append({'page':n+1,'text':text,'blocks':blocks,'tables':tables,'ocr_required':not bool(text.strip())})
            for line in text.splitlines():
                compact=re.sub(r'\s','',line)
                for account,standard in ACCOUNT_MAPPING.items():
                    if account in compact:
                        # No number is assigned automatically: columns/period/unit require reconciliation.
                        candidates.append({'original_account':account,'standard_account':standard,'value':None,
                            'period':None,'unit':None,'fs_scope':'UNKNOWN','page':n+1,'quote':line,
                            'method':'rule_candidate','extraction_method':'PDF_TEXT','validation_status':'REVIEW_REQUIRED'})
                if any(key in line for key in ('차입','대출','위탁계약','임대차','운용보수')):
                    sections.append({'page':n+1,'quote':line,'extraction_method':'PDF_TEXT','validation_status':'REVIEW_REQUIRED'})
    return Extraction.model_validate({'document_sha256':hashlib.sha256(body).hexdigest(),'parser_version':'poc-evidence-1',
        'status':'PARTIAL','semantic_accuracy':'UNVERIFIED','pages':pages,
        'financial_candidates':candidates,'loan_and_contract_evidence':sections,
        'missing_values_policy':'NULL; candidate evidence is never a verified financial fact',
        'ocr_required':any(p['ocr_required'] for p in pages)}).model_dump()

EVENTS={'부동산 취득':'property_acquisition','부동산 매각':'property_disposal','차입':'borrowing',
 '배당':'dividend','임대차':'lease','정관':'articles_amendment','소송':'litigation'}

def extract_event_candidates(parsed):
    events=[]
    for page in parsed['pages']:
        # Agenda markers only; do not split arbitrary paragraphs into "verified events".
        parts=re.split(r'(?=제\s*\d+\s*호\s*(?:의안|안건))',page['text'])
        for part in parts:
            marker=re.match(r'제\s*(\d+)\s*호\s*(?:의안|안건)',part.strip())
            if not marker:continue
            for label,kind in EVENTS.items():
                if label in part:
                    events.append({'agenda_number':marker[1],'event_type':kind,'page':page['page'],
                        'quote':part[:2000],'transaction_status':'UNCONFIRMED','amount':None,
                        'event_date':None,'correction_of':None,'validation_status':'REVIEW_REQUIRED',
                        'method':'rule_candidate'})
                    break
    return {'document_sha256':parsed['document_sha256'],'status':'UNVERIFIED','candidates':events,
        'note':'Candidate agendas only. A board approval is never treated as an executed/completed transaction. Cross-page agendas require review.'}
