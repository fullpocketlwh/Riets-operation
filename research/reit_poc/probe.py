from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
import hashlib,json,os
from .sources import SOURCES,CAPABILITIES
from .transport import Client,FetchError
from .web import inspect_html
ROOT=Path(__file__).resolve().parents[2]
EVIDENCE=ROOT/'research'/'evidence'

def timestamp():return datetime.now(timezone.utc).isoformat()
def write_json(path,data):
    path=Path(path);path.parent.mkdir(parents=True,exist_ok=True)
    temporary=path.with_name(path.name+'.tmp-'+uuid4().hex)
    temporary.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    temporary.replace(path)

def run_probe(client=None,out=EVIDENCE):
    client=client or Client()
    out=Path(out);run_id=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'-'+uuid4().hex[:8]
    results=[]
    for source in SOURCES:
        item={**source,'checked_at':timestamp(),'method':'GET','request_parameters':{},'http_status':None,
            'status':'UNVERIFIED','error_code':None}
        try:
            r=client.get(source['url'])
            item.update({k:v for k,v in r.items() if k!='body'})
            item['sha256']=hashlib.sha256(r['body']).hexdigest();item['bytes']=len(r['body'])
            # Page retrieval is separate from any API/download/parsing capability.
            item['status']='VERIFIED'
            if 'html' in r['content_type']:
                item['html']=inspect_html(r['body'],r['final_url'])
            raw=ROOT/'research'/'data'/'pages'/run_id/(source['id']+'.body')
            raw.parent.mkdir(parents=True,exist_ok=True);raw.write_bytes(r['body'])
        except FetchError as e:
            item.update(status='FAILED',error_code=e.code,transport_status=e.status)
        results.append(item)
    report={'run_id':run_id,'started_scope':'8 user-supplied public pages; no API operations or bulk collection',
        'finished_at':timestamp(),'sources':results,
        'credentials':{'DATA_GO_KR_SERVICE_KEY_present':bool(os.getenv('DATA_GO_KR_SERVICE_KEY')),
            'OPENDART_API_KEY_present':bool(os.getenv('OPENDART_API_KEY'))},
        'capabilities':[{'id':k,'name':v,'status':'UNVERIFIED','reason':'Requires actual API response or downloaded official document; page retrieval alone is insufficient.'} for k,v in CAPABILITIES.items()],
        'real_documents_downloaded':0,'real_documents_parsed':0,'bulk_collection_authorized':False}
    write_json(out/(run_id+'.json'),report);write_json(out/'latest.json',report)
    return report
