"""Structure loan rows already extracted from the two stored investment reports into LoanFacility / LoanEvent (docs/06 8.2).

Reads only stored evidence JSON; it fetches nothing and does not reopen the PDFs.
"""
import json,re
from .probe import EVIDENCE
from .report_samples import REPORT_FILES
from .schema import LoanFacility,LoanEvent

OUTPUT=EVIDENCE/'loan-facilities.json'

def rate_type(raw):
    if compact(raw)=='고정':return 'FIXED'
    return 'FLOATING' if '기준금리' in raw else 'UNKNOWN'

def compact(s):return re.sub(r'\s','',s or '')

def structure(samples):
    facilities=[];events=[]
    for number,sample in samples.items():
        doc=sample['document']
        for loan in sample['structured']['loans']:
            fid=f"{number}-{doc['report_number']}-p{loan['page']}r{loan['row_index']}"
            location=f"p{loan['page']} table{loan['table_index']} row{loan['row_index']}"
            missing={'tranche':'NOT_IN_SOURCE','committed_amount':'NOT_DISCLOSED'}  # table shows the balance only
            for key,name in (('borrowed_at','drawn_on'),('matures_at','maturity_on'),('rank','rank'),('rate_percent','rate_percent')):
                if loan.get(key) is None:missing[name]='NOT_IN_SOURCE'
            facilities.append(LoanFacility(facility_id=fid,reit_listing_no=number,lender_raw=loan['lender'],
                lender_name=re.sub(r'\*+$','',loan['lender']).strip(),tranche=None,committed_amount=None,
                balance=loan['reported_balance'],balance_unit=loan['reported_unit'],balance_asof=doc['period_end'],
                rate_type=rate_type(loan['rate_condition_raw']),rate_percent=loan['rate_percent'],
                all_in_rate_percent=loan['all_in_rate_percent'],rate_condition_raw=loan['rate_condition_raw'],
                drawn_on=loan.get('borrowed_at'),maturity_on=loan.get('matures_at'),maturity_window=loan.get('maturity_window'),
                rank=loan.get('rank'),collateral_raw=loan['collateral_raw'],missing=missing,source_kind='PARSE',
                source_url=doc['disclosure_url'],source_location=location,quote=loan['quote'],collected_at=doc['downloaded_at'],
                extraction_method='PDF_TABLE',verification_status='VERIFIED' if loan['validation_status']=='VERIFIED' else 'RAW'
                ).model_dump(mode='json'))
            if loan.get('borrowed_at'):
                events.append(LoanEvent(event_id=f'{fid}-drawdown',facility_id=fid,event_type='DRAWDOWN',event_on=loan['borrowed_at'],
                    amount=None,missing={'amount':'NOT_DISCLOSED'},source_location=location,
                    note='차입일 열 기준. 실행 금액과 신규·재조달 여부는 원문에 없음').model_dump(mode='json'))
    return {'sources':[f'research/evidence/{REPORT_FILES[n]}' for n in samples],'status':'UNVERIFIED',
        'note':'Built from loan rows stored in the report evidence JSON. The balance is as of the report period end, not the committed amount.',
        'facilities':facilities,'events':events}

def load_samples():
    return {n:json.loads((EVIDENCE/f).read_text()) for n,f in REPORT_FILES.items()}

def main():
    result=structure(load_samples())
    OUTPUT.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(f"{len(result['facilities'])} facilities, {len(result['events'])} events -> {OUTPUT.name}")

if __name__=='__main__':main()
