import tempfile,unittest,hashlib
from pathlib import Path
from unittest.mock import Mock
import fitz,requests
from reit_poc.transport import Client,FetchError,check_url,safe_url
from reit_poc.documents import verify_pdf,download_pdf
from reit_poc.pdf import parse_number,extract_pdf,extract_event_candidates
from reit_poc.validation import balance_sheet
from reit_poc.web import inspect_html

class FakeResponse:
    def __init__(self,body=b'',status=200,headers=None):
        self.status_code=status;self.headers=headers or {};self.body=body
    def close(self):pass
    def __enter__(self):return self
    def __exit__(self,*args):pass
    def iter_content(self,size):yield self.body

class POC(unittest.TestCase):
    def test_policy_and_redaction(self):
        for url in ['http://reits.molit.go.kr/','https://127.0.0.1/','https://evil.example/','https://user:secret@reits.molit.go.kr/','https://reits.molit.go.kr/?serviceKey=secret']:
            with self.assertRaises(FetchError):check_url(url)
        self.assertNotIn('secret',safe_url('https://name:secret@www.data.go.kr/?serviceKey=secret&page=1'))
    def test_redirect_never_reaches_unapproved_destination(self):
        s=Mock();s.headers={};s.get.return_value=FakeResponse(status=302,headers={'Location':'https://example.invalid/'})
        with self.assertRaisesRegex(FetchError,'DESTINATION_NOT_APPROVED'):Client(s,0).get('https://reits.molit.go.kr/')
        self.assertEqual(s.get.call_count,1)
    def test_denial_has_no_retry_and_never_serializes_credential(self):
        s=Mock();s.headers={};s.get.side_effect=requests.exceptions.ProxyError('403 Forbidden serviceKey=private')
        with self.assertRaises(FetchError) as ctx:Client(s,0).get('https://www.data.go.kr/')
        self.assertEqual(ctx.exception.code,'NETWORK_DENIED');self.assertNotIn('private',str(ctx.exception));self.assertEqual(s.get.call_count,1)
    def test_stream_limit_and_tls(self):
        s=Mock();s.headers={};s.get.return_value=FakeResponse(b'x'*11)
        with self.assertRaisesRegex(FetchError,'RESPONSE_TOO_LARGE'):Client(s,0).get('https://reits.molit.go.kr/',max_bytes=10)
        self.assertIsNot(s.get.call_args.kwargs.get('verify'),False)
    def test_not_pdf_and_broken_pdf_rejected(self):
        for body in [b'<html>access denied</html>',b'%PDF-broken']:
            with self.assertRaises(FetchError):verify_pdf(body)
    @staticmethod
    def synthetic_pdf():
        with fitz.open() as d:
            page=d.new_page();page.insert_text((50,50),'SYNTHETIC TEST ONLY - NOT AN OFFICIAL REPORT')
            page.insert_text((50,90),'자산총계 100',fontname='korea')
            page.insert_text((50,120),'제1호 의안 부동산 매각 승인',fontname='korea')
            page.insert_text((50,150),'제2호 의안 차입 약정 승인',fontname='korea')
            return d.tobytes()
    def test_hash_dedup_preserves_separate_receipts(self):
        # Test transport is explicitly mocked. No guessed official document URL.
        client=Mock();client.get.return_value={'body':self.synthetic_pdf(),'final_url':'https://reits.molit.go.kr/'}
        with tempfile.TemporaryDirectory() as tmp:
            a=download_pdf(client,'https://reits.molit.go.kr/',tmp,'disclosure')
            b=download_pdf(client,'https://reits.molit.go.kr/',tmp,'disclosure')
            self.assertEqual(a['sha256'],b['sha256']);self.assertEqual(len(list((Path(tmp)/'blobs').glob('*'))),1);self.assertEqual(len(list((Path(tmp)/'receipts').glob('*'))),2)
            self.assertIsNone(a['reit_official_id'])
    def test_pdf_evidence_keeps_financial_values_unverified_and_agendas_separate(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/'SYNTHETIC.pdf';path.write_bytes(self.synthetic_pdf())
            result=extract_pdf(path)
            self.assertEqual(result['semantic_accuracy'],'UNVERIFIED');self.assertEqual(len(result['pages']),1)
            self.assertTrue(result['financial_candidates']);self.assertIsNone(result['financial_candidates'][0]['value'])
            first=result['financial_candidates'][0]
            self.assertEqual((first['fs_scope'],first['extraction_method'],first['missing_reason'],first['is_correction']),('UNKNOWN','PDF_TEXT',None,None))
            self.assertEqual(result['parser_version'],'poc-evidence-2')
            events=extract_event_candidates(result)
            self.assertEqual([x['agenda_number'] for x in events['candidates']],['1','2'])
            self.assertTrue(all(x['transaction_status']=='UNCONFIRMED' for x in events['candidates']))
            self.assertTrue(all(x['amount'] is None for x in events['candidates']))
    def test_evidence_meta_rejects_unknown_codes(self):
        from pydantic import ValidationError
        from reit_poc.schema import Evidence
        base={'page':1,'quote':'q','validation_status':'REVIEW_REQUIRED','extraction_method':'PDF_TEXT'}
        self.assertEqual(Evidence(**base,fs_scope='SEPARATE',missing_reason='NOT_DISCLOSED').fs_scope,'SEPARATE')
        self.assertIs(Evidence(**base,is_correction=True).is_correction,True)
        for bad in ({'extraction_method':'GUESS'},{'fs_scope':'MIXED'},{'missing_reason':'UNKNOWN'}):
            with self.assertRaises(ValidationError):Evidence(**{**base,**bad})
        with self.assertRaises(ValidationError):Evidence(page=1,quote='q',validation_status='REVIEW_REQUIRED')
    def test_scan_requires_ocr(self):
        with tempfile.TemporaryDirectory() as tmp,fitz.open() as d:
            d.new_page();p=Path(tmp)/'SYNTHETIC-blank.pdf';d.save(p)
            self.assertTrue(extract_pdf(p)['ocr_required'])
    def test_numeric_unknown_distinct_from_zero(self):
        self.assertEqual(parse_number('(1,234)'),'-1234');self.assertEqual(parse_number('0'),'0');self.assertIsNone(parse_number('-'))
    def test_validation_requires_comparable_context(self):
        self.assertEqual(balance_sheet('100','60','40')['status'],'UNVERIFIED')
        context={'unit':'KRW','period':'2026-06-30','scope':'separate'}
        self.assertEqual(balance_sheet('100','60','40',**context)['status'],'VERIFIED')
        self.assertEqual(balance_sheet('100','60','41',**context)['status'],'FAILED')
        self.assertEqual(balance_sheet(None,'60','40',**context)['status'],'UNVERIFIED')
    def test_html_only_observed_fields_no_secret_values(self):
        r=inspect_html(b'<title>SYNTHETIC</title><form method="post"><input name="csrf" value="private"></form><a href="javascript:alert(1)">ignore</a>','https://reits.molit.go.kr/')
        self.assertEqual(r['forms'][0]['fields'],['csrf']);self.assertNotIn('private',str(r));self.assertEqual(r['links'],[])
if __name__=='__main__':unittest.main()
