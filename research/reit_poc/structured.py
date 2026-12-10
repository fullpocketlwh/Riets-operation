"""Table-layout rules discovered in one real report. Cross-template accuracy is unverified."""
import re
from decimal import Decimal
from .pdf import parse_number,ACCOUNT_MAPPING

def compact(s):return re.sub(r'\s','',s or '')
def date(s):return s.replace('.','-') if s else None

def extract_structured(parsed):
    statements=[];loans=[];leases=[];financial=[]
    for page in parsed['pages']:
        text=page['text'];dates=re.findall(r'\d{4}\.\d{2}\.\d{2}',text)
        kind=next((k for title,k in [('재무상태표','balance_sheet'),('손익계산서','income_statement'),('현금흐름표','cash_flow'),('자본변동표','changes_in_equity')] if title in text[:450]),None)
        for table_index,table in enumerate(page['tables']):
            rows=table['rows']
            if not rows:continue
            header=[compact(x) for x in rows[0]]
            if kind and '과목' in header:
                entries=[]
                for row_index,row in enumerate(rows[1:],1):
                    if not row[0]:continue
                    amounts=[{'column_index':i,'raw':v,'value':parse_number(v)} for i,v in enumerate(row[1:],1) if v is not None and parse_number(v) is not None]
                    if not amounts:continue
                    entry={'original_account':row[0],'cells':amounts,'row_index':row_index}
                    entries.append(entry)
                    account=re.sub(r'^[0-9ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩⅪⅫ.\)]+','',compact(row[0]))
                    # Only this observed 5-column balance sheet layout has unambiguous paired columns.
                    if kind=='balance_sheet' and len(row)==5:
                        current=[x for x in amounts if x['column_index'] in (1,2)]
                        previous=[x for x in amounts if x['column_index'] in (3,4)]
                        if len(current)==1:
                            financial.append({'original_account':row[0],'standard_account':ACCOUNT_MAPPING.get(account),
                                'value':current[0]['value'],'previous_value':previous[0]['value'] if len(previous)==1 else None,
                                'asof':date(dates[0]) if dates else None,'previous_asof':date(dates[1]) if len(dates)>1 else None,
                                'unit':'KRW' if re.search(r'단위\s*:\s*원',text) else None,'statement_scope':None,
                                'page':page['page'],'table_index':table_index,'row_index':row_index,'bbox':table['bbox'],
                                'quote':' | '.join(str(x or '') for x in row),'method':'observed_table_layout_rule','validation_status':'REVIEW_REQUIRED'})
                statements.append({'type':kind,'page':page['page'],'bbox':table['bbox'],'raw_headers':rows[:3],
                    'date_context':dates[:4],'unit':'KRW' if re.search(r'단위\s*:\s*원',text) else None,
                    'statement_scope':None,'accounts':entries,'status':'PARTIAL'})
            if len(header)==10 and header[:3]==['구분','차입처','금액(백만원)']:
                for i,row in enumerate(rows[1:],1):
                    if not row[0] or not row[1]:continue
                    collateral=row[9] or ''
                    for continuation in rows[i+1:]:
                        if continuation[0]:break
                        if len(continuation)>9 and continuation[9]:collateral+=' '+continuation[9]
                    loans.append({'lender':row[1],'reported_balance':parse_number(row[2]),'reported_unit':'KRW_million',
                        'all_in_rate_percent':parse_number((row[3] or '').replace('%','')),
                        'rate_percent':parse_number((row[4] or '').replace('%','')),
                        'fee_percent_as_displayed':parse_number((row[5] or '').replace('%','')),
                        'actual_fee':None,'fee_caveat':'Footnote: separately agreed fees not disclosed; displayed 0.00% is not proof of zero total cost.',
                        'borrowed_at':date(row[6]),'matures_at':date(row[7]),'rate_condition_raw':row[8],
                        'collateral_raw':collateral.strip(),'rank':None,'covenants':None,
                        'page':page['page'],'table_index':table_index,'row_index':i,'bbox':table['bbox'],
                        'quote':' | '.join(str(x or '') for x in row),'validation_status':'REVIEW_REQUIRED'})
            if len(header)==5 and header[0]=='부동산명' and header[-1]=='임대차계약수':
                for i,row in enumerate(rows[1:],1):
                    if not row[0]:continue
                    leases.append({'asset_name_raw':row[0],'leasable_area_m2':parse_number(row[1]),'leased_area_m2':parse_number(row[2]),
                        'occupancy_percent':parse_number((row[3] or '').replace('%','')),'contract_count':parse_number(row[4]),
                        'tenant':None,'lease_start':None,'lease_end':None,'rent':None,'deposit':None,
                        'page':page['page'],'table_index':table_index,'row_index':i,'quote':' | '.join(str(x or '') for x in row),
                        'validation_status':'REVIEW_REQUIRED'})
    primary={x['standard_account']:x for x in financial if x['standard_account'] in ['total_assets','total_liabilities','total_equity']}
    checks=[]
    if len(primary)==3 and len({(x['page'],x['table_index'],x['asof'],x['unit']) for x in primary.values()})==1:
        diff=Decimal(primary['total_assets']['value'])-Decimal(primary['total_liabilities']['value'])-Decimal(primary['total_equity']['value'])
        checks.append({'type':'balance_sheet_arithmetic_same_table','status':'VERIFIED' if diff==0 else 'FAILED',
            'difference':str(diff),'tolerance':'0','note':'Arithmetic check only; accounting scope remains unconfirmed.'})
    return {'document_sha256':parsed['document_sha256'],'status':'PARTIAL','cross_template_accuracy':'UNVERIFIED',
        'financial_statements':statements,'financial_facts':financial,'loans':loans,'lease_summary':leases,
        'management_contracts':[],'management_contracts_status':'UNVERIFIED_REQUIRES_OCR_AND_NOTES_REVIEW',
        'ocr_pages':[p['page'] for p in parsed['pages'] if p['ocr_required']],'checks':checks}
