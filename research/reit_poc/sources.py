SOURCES = [
    {'id':'reits_api_docs','name':'리츠 정보 API 명세','kind':'api_documentation','url':'https://www.data.go.kr/data/15139797/openapi.do#/'},
    {'id':'amc_api_docs','name':'AMC 정보 API 명세','kind':'api_documentation','url':'https://www.data.go.kr/data/15139942/openapi.do#/'},
    {'id':'reits_home','name':'리츠정보시스템','kind':'website','url':'https://reits.molit.go.kr/'},
    {'id':'investment_reports','name':'리츠 투자보고서','kind':'investment_report','url':'https://reits.molit.go.kr/pub/reits/pblntf/invtReprt/pblntfInvtReprtSearch?pmn=38'},
    {'id':'amc_reports','name':'AMC 영업보고서','kind':'amc_report','url':'https://reits.molit.go.kr/pub/reits/pblntf/bsnReprt/pblntfBsnReprtSearch?pmn=39'},
    {'id':'disclosures','name':'리츠 수시공시','kind':'disclosure','url':'https://reits.molit.go.kr/pub/reits/pblntf/cmpny/pblntfCmpnySearch?pmn=36'},
    {'id':'investment_report_dataset','name':'투자보고서 공공데이터','kind':'dataset','url':'https://www.data.go.kr/data/15134455/fileData.do'},
    {'id':'dart_home','name':'Open DART','kind':'website','url':'https://opendart.fss.or.kr/'},
]
ALLOWED_HOSTS = {'www.data.go.kr','reits.molit.go.kr','opendart.fss.or.kr'}
CAPABILITIES = {
    'official_api_response': '공식 API 응답·필드·페이지네이션 검증',
    'investment_report_download': '실제 투자보고서 자동 다운로드',
    'investment_report_extraction': '실제 보고서의 재무·차입·계약 추출 정확성',
    'disclosure_events': '실제 수시공시·첨부 다운로드와 안건별 이벤트 추출',
    'amc_report_download': '실제 AMC 영업보고서 자동 다운로드',
}
