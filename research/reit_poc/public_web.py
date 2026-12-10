"""Public read-only endpoints observed in official page scripts, 2026-12-09."""
import json
from .transport import Client,FetchError
BASE='https://reits.molit.go.kr/pub'
LISTS={
 'investment_reports':'/reits/pblntf/invtReprt/searchPblntfInvtReprt',
 'amc_reports':'/reits/pblntf/bsnReprt/searchPblntfBsnReprt',
 'disclosures':'/reits/pblntf/cmpny/searchPblntfCmpny',
}
class PublicWeb:
    def __init__(self,client=None):self.client=client or Client()
    def query(self,path,params):
        r=self.client.post_json(BASE+path,{'token':None,'data':json.dumps(params,ensure_ascii=False)})
        try:body=json.loads(r['body'])
        except ValueError:raise FetchError('INVALID_JSON_RESPONSE') from None
        if body.get('code')!='SCC':raise FetchError('PUBLIC_QUERY_REJECTED',r['http_status'])
        return body
    def list_page(self,kind,params):
        if kind not in LISTS:raise ValueError('Unknown list kind')
        if not 1<=int(params.get('pageSize',10))<=10:raise ValueError('PoC page size limited to 10')
        if int(params.get('pageNum',1))!=1:raise ValueError('PoC only fetches one sample page; no bulk collection')
        return self.query(LISTS[kind],params)
    def files(self,file_id,investment_report=False):
        return self.query('/file/searchCmmnFileDetailList01',{'atchFileId':file_id,'smplDown':'Y','fileExtsn':'pdf','openPDFAt':'N','invtReprtAt':'Y' if investment_report else 'N'})
    def board_detail(self,number,matter_code):
        if matter_code not in ('RT02100010','RT02100017'):raise ValueError('Not an observed board/shareholder matter code')
        return self.query('/reits/pblntf/detail/searchPmCouncilMinutesList01',{'pblntfNo':number,'matterCode':matter_code,'pageSize':10,'pageNum':1})
