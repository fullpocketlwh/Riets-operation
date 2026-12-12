"""Single-owner PoC web service. Production team authentication is not implemented."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from urllib.parse import parse_qs, urlsplit
from pathlib import Path
import json,threading,argparse,time,re
from .api_sample import API_SAMPLE_PATH
from . import dart_assets
from .market_detail import NOTICE_TYPES, market_detail
from .transport import FetchError
from .public_catalog import PUBLIC_CATALOG_PATH
from .quarterly_financials import collect as collect_quarterly, collection_in_progress, current_quarterly_snapshot, financial_history, quarterly_detail
from .probe import ROOT,EVIDENCE,run_probe
from .report_samples import report_samples
from .market_financials import published_balances
from .sources import SOURCES,CAPABILITIES

lock=threading.Lock()
job={'running':False,'last_error':None}
quarterly_job={'running':False,'last_error':None}
dart_job={'running':False,'last_error':None,'http_status':None}
last_start=0.0

def status():
    path=EVIDENCE/'latest.json'
    report=json.loads(path.read_text()) if path.exists() else {
        'run_id':None,'sources':[{**s,'status':'UNVERIFIED','error_code':None} for s in SOURCES],
        'capabilities':[{'id':k,'name':v,'status':'UNVERIFIED'} for k,v in CAPABILITIES.items()],
        'real_documents_downloaded':0,'real_documents_parsed':0}
    snapshot_path=EVIDENCE/'public-snapshot.json'
    snapshot=json.loads(snapshot_path.read_text()) if snapshot_path.exists() else None
    rates_path=EVIDENCE/'market-rates.json'
    market_rates=json.loads(rates_path.read_text()) if rates_path.exists() else None
    events_path=EVIDENCE/'disclosure-events.json'
    disclosure_events=json.loads(events_path.read_text())['events'] if events_path.exists() else []
    samples=report_samples()
    retail=samples.get('697')
    receipts=[]
    for receipt_path in sorted((ROOT/'research'/'data'/'documents'/'receipts').glob('*.json')):
        receipt=json.loads(receipt_path.read_text())
        receipts.append({k:v for k,v in receipt.items() if k!='path'})
    api_sample = json.loads(API_SAMPLE_PATH.read_text()) if API_SAMPLE_PATH.exists() else None
    public_catalog = json.loads(PUBLIC_CATALOG_PATH.read_text()) if PUBLIC_CATALOG_PATH.exists() else None
    quarterly_financials = current_quarterly_snapshot()
    capabilities=report.get('capabilities',[])
    for capability in capabilities:
        if capability['id'] == 'official_api_response' and api_sample:
            successful = sum(item['status'] == 'VERIFIED' for item in api_sample['services'])
            capability.update(
                status='PARTIAL' if successful else 'FAILED',
                reason=f"{successful} of 2 list endpoints returned a valid sample response.",
            )
        elif capability['id']=='investment_report_download' and samples:
            capability.update(status='VERIFIED',reason=f'{len(samples)} official investment report PDFs verified with SHA-256.')
        elif capability['id']=='investment_report_extraction' and samples:
            capability.update(status='PARTIAL',reason='Selected statement and loan figures checked against the source reports.')
        elif capability['id']=='disclosure_events' and snapshot:
            capability.update(status='PARTIAL',reason='Public detail JSON and four agendas obtained. Board PDF/OCR sample requires limited manual reconciliation.')
        elif capability['id']=='amc_report_download' and any(x.get('document_type')=='amc_report' for x in receipts):
            capability.update(status='VERIFIED',reason='One official AMC PDF downloaded and opened.')
    return {**report,'capabilities':capabilities,'real_documents_downloaded':len(receipts),
        'real_documents_parsed':sum(x.get('parsing_status')=='PARTIAL' for x in receipts),
        'official_api_sample':api_sample,'public_catalog':public_catalog,'quarterly_financials':quarterly_financials,
        'quarterly_job':{**quarterly_job,'running':quarterly_job['running'] or collection_in_progress()},
        'dart_assets':{**dart_assets.snapshot(quarterly_financials),'configured':dart_assets.configured(),**dart_job},
        'public_snapshot':snapshot,'market_rates':market_rates,'disclosure_events':disclosure_events,'retail_sample':retail,'investment_reports':samples,
        'published_balances':published_balances(samples),
        'documents':receipts,'job':dict(job),'deployment':'single_owner_poc'}

class Handler(SimpleHTTPRequestHandler):
    def log_message(self,fmt,*args):
        # Do not log URL queries, headers, tokens, body or source contents.
        pass
    def json_response(self,status_code,data):
        data=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(status_code);self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
    def do_GET(self):
        url=urlsplit(self.path)
        path=url.path
        if path=='/api/research/status':
            try:self.json_response(200,status())
            except (ValueError,OSError):self.json_response(500,{'error':'EVIDENCE_UNREADABLE'})
            return
        if match := re.fullmatch(r'/api/research/reits/([1-9][0-9]{0,8})/(quarterly|financial-history)', path):
            try:
                lookup = quarterly_detail if match[2] == 'quarterly' else financial_history
                self.json_response(200, lookup(int(match[1])))
            except LookupError:
                self.json_response(404, {'error': 'REIT_NOT_IN_CATALOG'})
            except (FetchError, ValueError, TypeError, OSError):
                self.json_response(502, {'error': 'PUBLIC_FINANCIAL_QUERY_FAILED'})
            return
        if match := re.fullmatch(r'/api/research/reits/([1-9][0-9]{0,8})/(companies|assets|disclosures|offerings|reports)', path):
            page = '1'
            notice_type = ''
            if match[2] in ('reports', 'disclosures'):
                params = parse_qs(url.query, keep_blank_values=True)
                values = params.get('page', ['1'])
                if len(values) != 1 or not re.fullmatch(r'[1-9][0-9]{0,5}', values[0]):
                    self.json_response(400, {'error': 'INVALID_PAGE'});return
                page = values[0]
                if match[2] == 'disclosures' and 'type' in params:
                    types = params['type']
                    if len(types) != 1 or types[0] not in NOTICE_TYPES:
                        self.json_response(400, {'error': 'INVALID_NOTICE_TYPE'});return
                    notice_type = types[0]
            try:
                self.json_response(200, market_detail(int(match[1]), match[2], int(page), notice_type))
            except LookupError:
                self.json_response(404, {'error': 'REIT_NOT_IN_CATALOG'})
            except (FetchError, ValueError, OSError):
                self.json_response(502, {'error': 'PUBLIC_REIT_QUERY_FAILED'})
            return
        if path.startswith('/api/research/documents/'):
            match=re.fullmatch(r'/api/research/documents/([a-f0-9]{64})[.]pdf',path)
            if not match:self.json_response(404,{'error':'NOT_FOUND'});return
            sha=match[1]
            known={x.get('sha256') for x in status().get('documents',[])}
            blob=ROOT/'research'/'data'/'documents'/'blobs'/(sha+'.pdf')
            if sha not in known or not blob.is_file():self.json_response(404,{'error':'NOT_FOUND'});return
            self.send_response(200);self.send_header('Content-Type','application/pdf');self.send_header('Cache-Control','private, no-store')
            self.send_header('Content-Disposition','inline; filename="official-report.pdf"');self.send_header('Content-Length',str(blob.stat().st_size));self.end_headers()
            with blob.open('rb') as source:
                import shutil
                shutil.copyfileobj(source,self.wfile)
            return
        if path.startswith('/api/'):
            self.json_response(404,{'error':'NOT_FOUND'});return
        # Serve only dist/, never repo, .env, evidence paths or source files.
        return super().do_GET()
    def do_POST(self):
        global last_start
        action_header = {
            '/api/research/probe': 'probe',
            '/api/research/quarterly-sync': 'quarterly-sync',
            '/api/research/quarterly-refresh': 'quarterly-refresh',
            '/api/research/dart-assets': 'dart-assets',
        }.get(self.path)
        if not action_header:self.json_response(404,{'error':'NOT_FOUND'});return
        origin=self.headers.get('Origin','')
        host=self.headers.get('Host','')
        if urlsplit(origin).netloc!=host or urlsplit(origin).scheme not in ('http','https') or self.headers.get('X-REIT-Action')!=action_header:
            self.json_response(403,{'error':'SAME_ORIGIN_REQUIRED'});return
        if not lock.acquire(blocking=False):self.json_response(409,{'error':'JOB_RUNNING'});return
        if action_header == 'dart-assets':
            if not dart_assets.configured():
                lock.release();self.json_response(503,{'error':'DART_KEY_MISSING'});return
            dart_job.update(running=True,last_error=None,http_status=None)
            def update_dart():
                try:
                    catalog=json.loads(PUBLIC_CATALOG_PATH.read_text())
                    reits=next(entry['records'] for entry in catalog['lists'] if entry['kind']=='reits')
                    dart_assets.collect(reits,current_quarterly_snapshot())
                except FetchError as exc:
                    dart_job.update(last_error=exc.code,http_status=exc.status)
                except (KeyError, OSError, ValueError, StopIteration):
                    dart_job['last_error']='DART_SYNC_FAILED'
                finally:
                    dart_job['running']=False
                    lock.release()
            threading.Thread(target=update_dart,daemon=True).start()
            self.json_response(202,{'running':True});return
        if action_header != 'probe':
            if collection_in_progress():
                lock.release();self.json_response(409,{'error':'JOB_RUNNING'});return
            quarterly_job.update(running=True,last_error=None)
            def update_financials():
                try:
                    collect_quarterly(refresh=action_header == 'quarterly-refresh', refresh_catalog=True)
                except FetchError as exc:
                    quarterly_job['last_error']=exc.code
                except (ValueError, OSError, LookupError):
                    quarterly_job['last_error']='QUARTERLY_SYNC_FAILED'
                finally:
                    quarterly_job['running']=False
                    lock.release()
            threading.Thread(target=update_financials,daemon=True).start()
            self.json_response(202,{'running':True});return
        if time.monotonic()-last_start<60:
            lock.release();self.json_response(429,{'error':'WAIT_ONE_MINUTE'});return
        job.update(running=True,last_error=None);last_start=time.monotonic()
        def work():
            try:run_probe()
            except Exception:job['last_error']='PROBE_FAILED'
            finally:job['running']=False;lock.release()
        threading.Thread(target=work,daemon=True).start()
        self.json_response(202,{'running':True,'scope':'8 public pages; no API calls, paid calls or bulk collection'})

def main():
    p=argparse.ArgumentParser();p.add_argument('--port',type=int,default=3000);p.add_argument('--host',default='127.0.0.1');args=p.parse_args()
    if not (ROOT/'dist'/'index.html').exists():raise SystemExit('Run npm run build first.')
    server=ThreadingHTTPServer((args.host,args.port),partial(Handler,directory=str(ROOT/'dist')))
    print(f'RE:IT single-owner PoC listening on port {args.port}',flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()
if __name__=='__main__':main()
