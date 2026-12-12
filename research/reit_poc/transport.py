from __future__ import annotations
import re
import time
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode, urljoin
import requests
from .sources import ALLOWED_HOSTS

SECRET = re.compile(r'key|token|secret|password|authorization|signature', re.I)
class FetchError(Exception):
    def __init__(self, code, status=None):
        self.code, self.status = code, status
        super().__init__(code)

def safe_url(url):
    p=urlsplit(url)
    return urlunsplit((p.scheme, p.hostname or '', p.path,
        urlencode([(k, '[REDACTED]' if SECRET.search(k) else v) for k,v in parse_qsl(p.query, keep_blank_values=True)]), ''))

def check_url(url):
    p=urlsplit(url)
    if p.scheme != 'https' or p.hostname not in ALLOWED_HOSTS or p.username or p.password or p.port not in (None,443):
        raise FetchError('DESTINATION_NOT_APPROVED')
    if any(SECRET.search(k) for k,_ in parse_qsl(p.query)):
        raise FetchError('CREDENTIAL_QUERY_NOT_SUPPORTED_IN_PUBLIC_PROBE')

class Client:
    """TLS verified, inherited proxy/trust, bounded GETs, no auth/policy bypass."""
    def __init__(self, session=None, interval=1.0, sleep=time.sleep):
        self.session=session or requests.Session()
        self.session.headers.update({'User-Agent':'REIT-Research-PoC/0.1 (limited feasibility check)'})
        self.interval,self.sleep,self.last=interval,sleep,0.0

    def get(self,url,max_bytes=2*1024*1024):
        return self.request('GET',url,max_bytes=max_bytes)

    def post_json(self,url,payload,max_bytes=2*1024*1024):
        # Only read-only endpoints observed in the official page source.
        allowed={
            '/pub/reits/prmpc/searchPrmpcOper',
            '/pub/reits/prmpc/searchPrmpcOperTab01_01',
            '/pub/reits/prmpc/searchPrmpcOperTab01_02',
            '/pub/reits/prmpc/searchPrmpcOperTab01_03',
            '/pub/reits/pblntf/invtTrgt/searchInvtTrgtPage01',
            '/pub/invt/pssrp/searchPssrpPage01',
            '/pub/reits/cmpny/searchCmpnyAncpr',
            '/pub/reits/pblntf/invtReprt/searchPblntfInvtReprt',
            '/pub/reits/pblntf/bsnReprt/searchPblntfBsnReprt',
            '/pub/reits/pblntf/cmpny/searchPblntfCmpny',
            '/pub/file/searchCmmnFileDetailList01',
            '/pub/reits/pblntf/detail/searchPmCouncilMinutesList01',
            '/pub/reits/pblntf/detail/searchPmBasicInfo',
        }
        if urlsplit(url).hostname!='reits.molit.go.kr' or urlsplit(url).path not in allowed:
            raise FetchError('POST_ENDPOINT_NOT_VERIFIED')
        return self.request('POST',url,payload,max_bytes)

    def request(self,method,url,payload=None,max_bytes=2*1024*1024):
        original=url
        redirects=[]
        for _ in range(6):
            check_url(url)
            for attempt in range(2):
                wait=self.interval-(time.monotonic()-self.last)
                if wait>0:self.sleep(wait)
                self.last=time.monotonic()
                try:
                    response=(self.session.get(url,timeout=(10,25),allow_redirects=False,stream=True) if method=='GET' else self.session.post(url,json=payload,timeout=(10,25),allow_redirects=False,stream=True))
                except requests.exceptions.ProxyError as e:
                    # Do not serialize requests exceptions: URLs may contain credentials.
                    raise FetchError('NETWORK_DENIED' if '403' in str(e) else 'PROXY_CONNECTION_FAILED',403 if '403' in str(e) else None) from None
                except requests.exceptions.SSLError:
                    raise FetchError('TLS_VERIFICATION_FAILED') from None
                except requests.exceptions.Timeout:
                    if attempt==0:self.sleep(2);continue
                    raise FetchError('TIMEOUT') from None
                except requests.exceptions.RequestException:
                    raise FetchError('CONNECTION_FAILED') from None
                if response.status_code in (500,502,503,504) and attempt==0:
                    response.close();self.sleep(2);continue
                break
            with response:
                status=response.status_code
                if status in (301,302,303,307,308):
                    if method!='GET':raise FetchError('UNEXPECTED_POST_REDIRECT',status)
                    dest=urljoin(url,response.headers.get('Location',''))
                    if dest==url:raise FetchError('INVALID_REDIRECT',status)
                    check_url(dest)  # Never follow to an unapproved host.
                    redirects.append({'from':safe_url(url),'to':safe_url(dest),'status':status})
                    url=dest;continue
                if status>=400:
                    raise FetchError('RATE_LIMITED' if status==429 else 'HTTP_DENIED' if status in (401,403) else 'HTTP_ERROR',status)
                body=bytearray()
                try:
                    for chunk in response.iter_content(65536):
                        body.extend(chunk)
                        if len(body)>max_bytes:raise FetchError('RESPONSE_TOO_LARGE',status)
                except requests.exceptions.RequestException:
                    raise FetchError('INCOMPLETE_RESPONSE',status) from None
                return {'url':safe_url(original),'final_url':safe_url(url),'http_status':status,
                    'content_type':response.headers.get('Content-Type',''),'redirects':redirects,'body':bytes(body)}
        raise FetchError('TOO_MANY_REDIRECTS')
