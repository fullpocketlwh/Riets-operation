import argparse,json
from pathlib import Path
from .probe import run_probe,write_json
from .documents import download_pdf
from .transport import Client,FetchError
from .pdf import extract_pdf,extract_event_candidates

def main():
    parser=argparse.ArgumentParser(description='Bounded REIT Phase 1 PoC; no bulk collection')
    sub=parser.add_subparsers(dest='command',required=True)
    sub.add_parser('probe')
    p=sub.add_parser('download-pdf');p.add_argument('--url',required=True);p.add_argument('--type',choices=['investment_report','amc_report','disclosure'],required=True);p.add_argument('--directory',default='research/data/documents')
    p=sub.add_parser('parse-pdf');p.add_argument('path');p.add_argument('--output',required=True)
    args=parser.parse_args()
    try:
        if args.command=='probe':
            r=run_probe();print(json.dumps({'run_id':r['run_id'],'sources':[{k:x[k] for k in ('id','status','error_code')} for x in r['sources']]},ensure_ascii=False,indent=2))
            return 1 if any(s['status']=='FAILED' for s in r['sources']) else 0
        if args.command=='download-pdf':
            print(json.dumps(download_pdf(Client(),args.url,args.directory,args.type),ensure_ascii=False,indent=2));return 0
        result=extract_pdf(args.path);result['event_candidates']=extract_event_candidates(result)
        write_json(Path(args.output),result)
        print(json.dumps({'output':args.output,'pages':len(result['pages']),'semantic_accuracy':result['semantic_accuracy']}));return 0
    except (FetchError,ValueError) as e:
        print(json.dumps({'status':'FAILED','error_code':e.code if isinstance(e,FetchError) else type(e).__name__}));return 1
if __name__=='__main__':raise SystemExit(main())
