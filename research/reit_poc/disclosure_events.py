"""Structure agenda rows already captured in public-snapshot.json into DisclosureEvent records (docs/06 8.1).

Reads only the stored snapshot; it fetches nothing. Every record stays RAW until compared with the minutes.
"""
import json
from pathlib import Path
from .schema import DisclosureEvent

ROOT=Path(__file__).resolve().parents[2]
SNAPSHOT=ROOT/'research'/'evidence'/'public-snapshot.json'
OUTPUT=ROOT/'research'/'evidence'/'disclosure-events.json'

# First match wins. Titles that match nothing stay OTHER with the original title kept.
TYPE_RULES=[
    (('배당',),'DIVIDEND'),
    (('리파이낸싱','대환','차환'),'LOAN_REFINANCE'),
    (('차입','대출'),'LOAN_NEW'),
    (('유상증자','신주발행','신주 발행'),'CAPITAL_INCREASE'),
    (('감자',),'CAPITAL_DECREASE'),
    (('매각','처분'),'ASSET_DISPOSAL'),
    (('취득','매입'),'ASSET_ACQUISITION'),
    (('정관',),'ARTICLES_AMENDMENT'),
    (('자산관리회사 변경','자산관리회사변경'),'AMC_CHANGE'),
    (('계약 변경','계약변경'),'CONTRACT_CHANGE'),
    (('이사 선임','감사 선임','이사 해임','감독이사','법인이사'),'OFFICER_CHANGE'),
]
RESOLVED_WORDS={'의결','가결','승인','원안가결','원안의결'}

def event_type(title):
    kinds={kind for words,kind in TYPE_RULES if any(w in title for w in words)}
    if 'LOAN_REFINANCE' in kinds:kinds.discard('LOAN_NEW')  # a refinancing title also names the loan
    # Several actions in one title stay OTHER until the minutes are read; the title itself is kept.
    return kinds.pop() if len(kinds)==1 else 'OTHER'

def structure(snapshot):
    events=[]
    for row in snapshot.get('events',[]):
        stage='RESOLVED' if (row.get('original_decision') or '').strip() in RESOLVED_WORDS else 'UNCONFIRMED'
        agenda_no=row.get('agenda_number')
        missing={'resolved_on':'NOT_IN_SOURCE','executed_on':'NOT_DISCLOSED'}  # JSON gives the publication date only
        if agenda_no is None:missing['agenda_no']='NOT_IN_SOURCE'
        events.append(DisclosureEvent(
            event_id=f"{row['disclosure_number']}-{row['source_item_index']}",
            disclosure_id=row['disclosure_number'],agenda_no=agenda_no,agenda_title=row['agenda_title'],
            event_type=event_type(row['agenda_title']),stage=stage,published_on=row['published_at'],
            resolved_on=None,executed_on=None,missing=missing,source_kind='WEB',source_url=row['source_url'],
            source_location=row['evidence_field'],collected_at=snapshot['captured_at'],extraction_method='JSON_FIELD',
            verification_status='RAW').model_dump(mode='json'))
    return {'source':'research/evidence/public-snapshot.json','captured_at':snapshot['captured_at'],
        'status':'UNVERIFIED','note':'Agenda titles from the official detail JSON only. Not yet compared with the attached minutes; '
        'a resolution is never treated as an executed transaction.','events':events}

def main():
    result=structure(json.loads(SNAPSHOT.read_text()))
    OUTPUT.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(f"{len(result['events'])} events -> {OUTPUT.relative_to(ROOT)}")

if __name__=='__main__':main()
