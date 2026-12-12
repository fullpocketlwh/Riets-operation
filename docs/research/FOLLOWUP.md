# 네트워크 설정 적용 후 실측 결과 / API 우선 수집

2026-12-09. 이 문서는 PHASE-0-1.md의 초기 차단 결과를 갱신한다. 그 보고서는 실패 이력으로 보존한다.

## 수집 방침

기본정보·목록·공시 메타데이터는 **공식 API 우선**으로 수집한다. 보고서 전체 다운로드는 실행하지 않았다. 사용자의 후속 지시에 따라 추가 전체 다운로드를 기본 작업으로 삼지 않는다. PDF는 API에 없는 상세 항목과 출처 대사를 위해 필요한 소량 표본만 확보한다. 대량 수집과 유료 외부 API는 별도 승인 전 실행하지 않는다.

## 실제 확인 결과

- 네트워크 모드가 unrestricted로 변경된 후 실제 HTTPS GET을 재실행했다. 공공데이터포털/리츠정보시스템 7개 주소에서 HTTP 200. Open DART 홈페이지는 HTTP 503. 당시 runtime policy.state는 unknown이었으므로 전체 네트워크 정책 적용 완료를 상태값만으로 단정하지 않고 실제 접속 결과로 판단했다.
- 새 실행 기록: `research/evidence/latest.json` (원래 파일명 `20261209T144246Z-62f417d0.json`은 내용이 같아 T0-30에서 지웠고, Git 이력에 남아 있다). 초기 실패 기록은 `20261209T143244Z-6c9b913e.json`으로 보존.
- 두 공식 API 페이지의 내장 Swagger를 읽어 각 4개, 총 8개 상세기능과 요청/응답 필드를 캡처했다. `reits_api_docs.swagger.json`, `amc_api_docs.swagger.json`, `*.operations.json` 참조.
- API 실제 성공 응답은 아직 **UNVERIFIED**. 기존 환경·프로세스에 서비스키가 없었고 임의 키를 생성하거나 호출하지 않았다. API 명세 확인과 실제 API 응답 검증을 구분한다.
- 문서에 표시된 개발계정 트래픽은 1,000, 개발/운영 자동승인, 무료, 업데이트 실시간. 실제 승인된 계정의 호출량·기간 기준·페이지 최대 크기·과거 범위·결측 표현은 인증키 연결 후 확인해야 한다.

### API 제공 범위 (공식 명세 확인)

| 서비스 | 기능 |
|---|---|
| ReitsInfo | getReitsCmpnyList, getReitsInvtTrgtList, getReitsPblntfList, getReitsPssrpList |
| AmcInfo | getAmcCmpnyList, getAmcJobCnsgnList, getAmcPblntfList, getAmcPssrpList |

HTTPS host 경로는 `https://apis.data.go.kr/1613000/ReitsService/ReitsInfo` 및 `https://apis.data.go.kr/1613000/ReitsService/AmcInfo`. 모든 확인된 기능은 GET이며 `serviceKey`, `pageNo`, `numOfRows`가 필수. 리츠별 기능은 `reitsNo`, AMC별 기능은 `amcNo`가 추가로 필수다.

리츠 기본정보의 명세에는 `assetsTotalAmount`(억원), `ratio`(배당수익률 %)도 존재한다. 투자대상에는 부동산명·주소·대지/연면적 등이 있다. 공시 목록에는 번호·사유발생일·공시일·기재정정여부·진행상태·이사회/총회 차수가 있다. 확인한 공시 API 필드에는 첨부파일 URL이 없다. 상세 재무 계정·대출기관별 잔액/금리/만기·임대차/위탁 계약조건은 이 8개 명세에 전부 제공되지 않는다.

API의 배당수익률 `ratio`의 산정기간/분모와 자산총계의 기준일·연결범위는 응답 및 제공기관 설명을 추가 확인해야 한다. 원 단위 PDF 수치와 API의 억원 표시 수치를 바로 비교하지 않는다.

### 공개 웹 요청 (실제 JSON 수신 VERIFIED)

페이지 HTML과 REITS.js에서 아래 읽기 전용 POST를 관찰하고 재현했다.

- `/pub/reits/pblntf/invtReprt/searchPblntfInvtReprt`
- `/pub/reits/pblntf/bsnReprt/searchPblntfBsnReprt`
- `/pub/reits/pblntf/cmpny/searchPblntfCmpny`
- `/pub/reits/pblntf/detail/searchPmCouncilMinutesList01`
- `/pub/file/searchCmmnFileDetailList01`

`Content-Type: application/json`, 본문은 `{ "token": null, "data": "JSON 문자열" }`라는 공개 방문자 envelope다. 처음에는 단순 JSON을 보내 HTTP 500이었지만, 공식 `REITS.parseData`를 확인해 위 형태로 수정하자 HTTP 200 / `code=SCC`를 받았다. 쿠키나 로그인 인증키 없이 직접 Requests로 목록/상세/첨부 메타데이터를 확인했다. 인증 우회가 아니다.

실제 표본: 케이비용인아산리테일의 2026년 투자보고서 목록 3건, AMC 보고서 첫 페이지 10건, 같은 리츠 수시공시 첫 페이지 10건. `pageNum=1`, `pageSize=10`; 목록의 `data.total`과 `data.list` 관찰. 이는 전체 시장 목록이나 전체 과거 이력이 아니다. `research/evidence/public-snapshot.json`은 불필요한 연락처 등을 제외한 실제 응답 투영이다. 리츠 API `reitsNo`와 웹의 `cmpnyNo`, AMC `mberNo`를 같은 namespace로 가정하지 않는다.

## 실제 파일 및 파싱 결과

| 문서 | 쪽수 | SHA-256 | 상태 |
|---|---:|---|---|
| 케이비용인아산리테일 제17기 1분기 투자보고서 | 49 | `45db713065c264e41a4af3d5c0e0e0f92a7bb97c1a952d6ccebed7824b027c80` | 다운로드/열기 VERIFIED, 추출 PARTIAL |
| 에이아이엠투자운용 영업보고서 | 24 | `0073aafef0a9f6d58d2eb91cd325409e9932c1850a993abc6645639f5cf72175` | 다운로드/열기 VERIFIED, 추출 PARTIAL |
| 케이비용인아산리테일 2026년 제6차 이사회의사록 | 2 | `7018e3d89b8406b61cefa670e6a5c08881ff63d618d49bb814f67ef656677f3e` | 다운로드/열기 VERIFIED, OCR PARTIAL |

원본은 `research/data/documents/blobs/<sha256>.pdf`, 출처·원래 이름·파일크기·수집방법은 receipts에 보존. 실제 파싱 JSON은 `research/data/retail-report-extraction.json`, `retail-report-structured.json`, `amc-report-extraction.json`, `board-minutes-extraction.json`, `board-minutes-ocr.json`. 웹은 원문과 개인정보를 포함하는 전체 OCR 텍스트를 별도 인물 색인으로 제공하지 않는다.

다운로드는 사이트의 RAON SDK를 이용하는 Playwright fallback으로 검증했다. Requests로 목록과 첨부 식별자까지 확인했으나 브라우저 없이 전체 파일 바이트를 확보하는 독립 구현은 아직 UNVERIFIED다. 기본 다운로드 프로토콜은 `/pub/file/handler`의 여러 인코딩된 GET/POST 및 chunk 요청이다. 관찰한 요청은 `research/data/browser-download-requests.json`에 비공개 진단용으로 저장했다. 주소·file ID를 임의 조합하지 않았다.

브라우저에는 초기 TLS 신뢰 오류가 있었다. CA 변경은 자동 승인 검토에서 최초 거부됐고, 사용자가 **현재 클라우드 Chromium에 환경 제공 프록시 CA를 추가하는 것**을 명시적으로 허용한 뒤 재실행했다. TLS 검증을 끄지 않았다. 다운로드 시 사이트의 보안 강화 안내 팝업은 제공된 닫기 버튼으로 닫았다. CAPTCHA/권한/접근제한 우회를 하지 않았다.

### 원문 대사 범위

투자보고서 p2 회사개요 표 및 p30 재무상태표: 2026-09-30, 단위 원.

- 자산 126,226,017,312
- 부채 95,205,401,720
- 자본 31,020,615,592
- 자산 − 부채 − 자본 = 0. 원문 두 표와 대조 및 산술검사 VERIFIED. 연결/별도 범위는 미확인.

p30 재무상태표 계정 40행, p31 손익계산서 25행의 원본 계정·열·금액·기간 문맥 보존. p14 차입금 7행, 백만원 단위 잔액 합계 80,200. 우리은행 6.11%, 나머지 표의 6.20%/8.50%, 만기 2027-07-23를 표본 대조했다. 후순위/재무약정 등 미기재 항목은 NULL. 표의 대출취급수수료 0.00%와 별도약정 미기재라는 각주를 함께 보존하며 실제 총 금융비용 0으로 해석하지 않는다. p7 임대현황 2행 추출; 구체 임대료·계약기간은 미확인.

투자보고서 p40~49, AMC 보고서 일부, 의사록 전부는 이미지 문서. 의사록 2쪽에만 로컬 한글 Tesseract OCR을 수행했고 오인식이 있다. 한국어 모델은 공식 tesseract-ocr/tessdata_fast의 Git blob SHA로 검증한 뒤 사용했다. `research/data/ocr-models/provenance.json`에 기록. 전체 이미지 부록 OCR과 교차 서식 일반화는 미완료다.

의사록은 이사회 상세 JSON 4개 안건을 각각 구조화한 실제 표본이다. PDF p1에서 4개 안건 제목을 눈으로 확인했다. 제2호는 배당 **결의**, 제3호는 위탁보수 **지급 승인**이며 실제 지급/거래 완료로 해석하지 않는다. p2의 주주총회 부의안건을 별도 이사회 의결 안건으로 중복 생성하지 않는다. OCR이 인식하지 못한 제목/금액은 임의 복구하지 않는다.

## 실행 검증 및 남은 전제

- 프런트 빌드 및 기존 업무 테스트 7개 통과.
- Python 19개 통과: 명시적 합성 테스트 16개 + 실제 공식 표본 검사 3개. 실제 표본이 없는 새 환경에서는 해당 3개가 명시적으로 skip된다.
- 브라우저 4개 통과: 기존 등록/저장/모바일, 실제 수집 결과, 실제 재무/차입금 표시·PDF 응답. 이는 내부 앱 검증이며 사용자 포털 로그인 성공을 보장하지 않는다.
- 공식 API 성공 응답 확인에는 공공데이터포털의 두 서비스 활용신청과 서비스키가 필요. `DATA_GO_KR_SERVICE_KEY` → `apis.data.go.kr`용 HTTP 시크릿 요구사항을 초안에 저장했다. 값은 환경 설정에서 안전하게 입력하고 현재 대화에 적용해야 한다. 키를 채팅이나 VITE 변수에 넣지 않는다.
- Open DART 503의 서비스/경로/연결 상태 재검증, API 실응답 타입·결측·과거 범위·제한 검증, 7개 리츠 유형의 표본 확대, 모든 계정/계약의 원문 대사, 정정 버전 연결은 미완료.
- 정식 DB Migration·전시장 수집은 실측 확장 후 진행한다. 현재는 JSON 원본/증거와 읽기 전용 웹 조회로, 운영용 DB나 배치 시스템이라고 주장하지 않는다.

## 서비스키 적용 후 첫 API 호출

환경 설정에서 `DATA_GO_KR_SERVICE_KEY` 연결이 준비 상태가 됐고 실행 프로세스에서 변수 존재를 확인했다. 두 목록 API에 HTTPS GET으로 `pageNo=1`, `numOfRows=1`을 요청했다. 두 응답 모두 HTTP 400 및 제공기관 코드 `10` (`INVALID_REQUEST_PARAMETER_ERROR`)이었다. 리츠 목록에 명세 예시의 `numOfRows=10`을 사용한 요청과 키를 생략한 비교 요청도 같은 코드를 반환했다. API가 어떤 파라미터를 거부했는지, 등록된 키 자체가 유효한지는 이 응답으로 판단할 수 없다.

실제 호출 결과는 `research/evidence/official-api-sample.json`에 저장하며 공시 데이터 화면의 **공공데이터포털 API**에 표시한다. `PYTHONPATH=research .venv-poc/bin/python -m reit_poc.api_sample`은 각 서비스에 1건을 요청한다. 정상 응답이 오면 리츠·AMC 기본정보 중 화면에 필요한 필드만 저장한다. 실패 시 제공기관의 숫자 코드와 HTTP 상태를 기록하며 성공 데이터로 집계하지 않는다.

다음 진단은 공공데이터포털에서 활용신청이 승인된 리츠 목록 기능을 포털의 테스트 화면으로 호출하고 응답 코드만 비교하는 것이다. 포털에서도 코드 10이면 제공기관 쪽 요청 또는 서비스 상태를 확인해야 한다. 포털에서 성공하면 이 환경의 인증키 전달 방식을 확인한다.

새 키 적용 후 클라우드에서 재확인했다. 포털 브라우저에서 앞서 제공한 성공 응답은 HTTP 200 및 본문 `resultCode: 200`이므로 클라이언트의 성공 코드를 수정했다. 새 런타임에서 시크릿 변수 존재를 확인했으나 두 목록 요청은 HTTP 400 / 제공기관 코드 10을 반환했다. 리츠 목록은 일반 URL 인코딩 방식과 curl 요청 모두 같은 결과였다. 합성 무효키 비교 요청도 같은 오류여서 이 코드만으로 키 유효성이나 프록시에서의 쿼리 치환 여부를 판정할 수 없다. 실데이터 동기화는 미검증이며 최신 호출 결과는 앱 상태 API에서 확인했다.

추가 확인에서 클라우드 시크릿 상태는 준비 상태였다. 공식 목록 GET은 계속 HTTP 400 / 코드 10을 반환했고 네트워크 진단 도구에 보존된 기록은 없었다. 실사용을 위해 같은 기관이 제공하는 리츠정보시스템 공개 목록의 첫 페이지를 별도 조회했다. 리츠 10건(원천 목록 494건), AMC 10건(원천 목록 91건)을 공시 데이터 화면에 표시한다. 공개 목록 표본은 `PYTHONPATH=research .venv-poc/bin/python -m reit_poc.public_catalog`로 갱신할 수 있다. 공공데이터포털 Open API 연결 상태와 전체 수집을 뜻하지 않는다.

## 2026-12-12 Open API 400 원인 진단 (Claude, T0-03)

코드와 명세 대조: `research/reit_poc/official_api.py`의 호출 주소(`https://apis.data.go.kr/1613000/ReitsService/ReitsInfo/getReitsCmpnyList`)와 필수 요청변수 3개(`serviceKey`, `pageNo`, `numOfRows`)가 `docs/research/reits_api_docs.swagger.json`과 일치한다.

Claude 클라우드 환경(`apis.data.go.kr` 허용)에서 실제 서버 응답을 확인했다. 서비스키 값은 사용하지 않았고, 실제 데이터도 받지 않았다.

| 조건 | 이 환경의 실제 응답 | 이전 Codex 환경 기록 |
|---|---|---|
| `serviceKey` 없음 | HTTP 401, `returnReasonCode` 20 `SERVICE_KEY_IS_NULL` | HTTP 400, 코드 10 |
| 가짜 `serviceKey` | HTTP 403, `returnReasonCode` 30 `SERVICE_KEY_IS_NOT_REGISTERED_ERROR` | HTTP 400, 코드 10 |

[확인] 실제 서버는 키가 없거나 틀리면 코드 20·30으로 구분해 답한다. 이전 환경에서는 키 유무와 관계없이 400·코드 10이 나왔으므로, 그 오류는 우리 코드나 API가 아니라 그 실행 환경에서 요청이 전달되는 방식에서 생긴 것으로 판단한다.
[가정] 유력한 원인은 (1) Encoding 키가 `requests`에서 한 번 더 인코딩된 것, 또는 (2) 키를 HTTP 시크릿(요청 머리글 주입)으로 넣어 주소의 `serviceKey`에 실제 키가 실리지 않은 것이다. 이 API는 키를 주소의 `serviceKey`로만 받는다.
[미확인] 진짜 키로 호출한 결과. 다음 세션에서 `Riets-operation` 환경의 환경 변수 `DATA_GO_KR_SERVICE_KEY`(Decoding 키)로 1건 호출해 확정한다.

## 2026-12-12 Claude 클라우드 환경 재확인 (T0-03)

[확인] 2026-12-12 03:17~03:21 UTC, Claude Code 클라우드 환경. `DATA_GO_KR_SERVICE_KEY`(Decoding 키)를 환경 변수로 넣고 `PYTHONPATH=research .venv-poc/bin/python -m reit_poc.api_sample`을 실행했다. 요청은 명세 주소(`.../ReitsService/ReitsInfo/getReitsCmpnyList`, `.../ReitsService/AmcInfo/getAmcCmpnyList`)에 `pageNo=1`, `numOfRows=1`, `serviceKey`다. 키 값은 출력·저장하지 않았다.

| 조건 | HTTP | 코드 | 비고 |
|---|---|---|---|
| 키 없음 (이전 세션) | 401 | 20 | 게이트웨이가 인증 실패로 응답 |
| 가짜 키 (이전 세션) | 403 | 30 | 등록되지 않은 키 |
| 실제 키, 두 목록 (이번) | 200 | 본문 `resultCode` 500, `resultMsg` "서비스 오류" | `totalCount` 0, `items.item` 빈 목록 |
| 명세에 없는 주소(`ReitsInfo/` 누락, 진단 중 실수) | 400 | 12 `NO_OPENAPI_SERVICE_ERROR` | 주소가 틀리면 10이 아니라 12가 나온다 |

결론:

- 예전 Codex 환경의 HTTP 400·코드 10은 이 환경에서 재현되지 않았다. 같은 클라이언트·주소·변수로 서버는 키 상태에 따라 401·403·200을 구분해 답한다. 따라서 400·10은 클라이언트 코드나 명세 불일치가 아니라 **예전 실행 환경의 요청 전달 문제**로 확정한다. 그 환경에서 무엇이 바뀌었는지(프록시 쿼리 변형 등)는 [미확인]이다.
- 실제 키는 게이트웨이 인증을 통과한다(401·403이 아님). 그러나 두 서비스 모두 제공기관 서버가 `resultCode 500 서비스 오류`와 빈 목록을 돌려준다. 데이터는 한 건도 받지 못했다. 이것은 성공이 아니며 `official-api-sample.json`에 FAILED로 기록된다.
- 500의 원인은 [미확인]이다. 후보: 제공기관 서버 장애, 제공기관 쪽 서비스 변경. [확인] Owner가 2026-12-12 공공데이터포털 마이페이지에서 두 서비스(리츠정보_부동산투자회사(리츠)정보, 리츠정보_자산관리회사정보) 모두 활용신청 **승인**, 개발계정, 신청일 2026-02-16, 만료예정일 2028-02-16임을 확인했다. 승인 후 10개월이 지나 키 동기화 지연은 후보에서 뺀다. 요청변수는 명세의 필수 3개뿐이라 클라이언트 쪽 원인 후보는 남아 있지 않다.
- 이 환경에서 `apis.data.go.kr` 연결이 자주 끊겼다(TLS 연결 시간 초과, 연결 오류). 같은 명령을 다시 실행하면 응답이 왔다. 모듈을 4회 실행해 2회는 두 서비스 모두 200·500, 1회는 한쪽만 응답, 1회는 둘 다 연결 실패였다.

[확인] Owner가 2026-12-12 공공데이터포털 테스트 화면에서 리츠 목록(`getReitsCmpnyList`)을 1건 호출했다. 응답은 이 환경과 같은 `{"resultCode":"500","resultMsg":"서비스 오류"}`, `totalCount` 0, 빈 목록이었다. 우리 환경을 거치지 않은 호출도 같으므로 **500은 제공기관(국토교통부) 서버 쪽 문제로 확정**한다. 클라이언트에서 고칠 것은 없다.

다음 확인: Owner가 포털의 해당 서비스 페이지에서 제공기관에 오류를 문의한다. 답을 받거나 포털 테스트가 200으로 바뀌면 `api_sample`을 다시 실행한다.

## 2026-12-12 OpenDART 클라우드 확인 (Claude, T1-17)

[확인] 2026-12-12, Claude Code 클라우드 환경 `Riets-operation`. 기존 `research/reit_poc/dart_assets.py`의 `DartClient`로 호출했다. 키 값은 출력·저장하지 않았다.

클라우드에서 OpenDART가 실패하던 원인은 두 가지였고, 둘 다 OpenDART 서버 문제가 아니었다.

1. **접속 허용 목록**: 이 환경의 허용 주소에 `opendart.fss.or.kr`가 없어 클라우드 프록시가 연결을 거부했다(proxy `connect_rejected`, HTTP 403). Owner 승인(2026-12-12)으로 허용 주소에 추가했다. Codex 클라우드의 HTTP 502도 같은 종류일 가능성이 있으나 [미확인]이다(그 환경 설정은 보지 않았다).
2. **키 형식**: 환경 변수 `OPENDART_API_KEY`가 49자였다. OpenDART 키는 40자이며, OpenDART는 `status 100`("잘못된 인증키입니다. 발급받은 인증키(40자리)")로 답했다. 앞의 9자를 뺀 40자로 호출하자 정상 응답했다. Owner가 같은 날 환경 변수를 40자로 고쳤다(다음 세션부터 적용).

실응답 (호출 4회: `corpCode.xml` 1회, `fnlttMultiAcnt.json` 3회):

| 항목 | 값 |
|---|---|
| 회사 | 롯데리츠, `corp_code` 01363818 (`corpCode.xml`에서 이름 일치 1건) |
| 2026 사업연도 3분기보고서(`11014`) | 0건 (`status 013`, 자료 없음) |
| 2026 사업연도 1분기보고서(`11013`) | 0건 |
| 2026 사업연도 반기보고서(`11012`) | 별도(`OFS`) 자산총계 2,859,921,867,748원, `2026.09.30 현재`, 접수번호 20261116001275 |
| 2026 사업연도 사업보고서(`11011`) | 별도(`OFS`) 자산총계 2,871,825,466,968원, `2026.06.30 현재`, 접수번호 20260921000222 |

- 단위는 원(`currency` KRW). 출처는 `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=<접수번호>`.
- 롯데리츠의 9월 말 수치는 3분기보고서가 아니라 반기보고서에 있다. 회사마다 사업연도가 달라 보고서 종류와 기준일이 어긋날 수 있다. `dart_assets.collect`는 보고서 4종을 모두 조회하고 기준일(`thstrm_dt`)로 분기를 맞추므로 이 경우를 처리한다.
- 이 기록은 1개 회사 표본이다. 전체 리츠 보완 흐름(`collect`)과 화면 반영은 실행하지 않았다. 결과는 `research/data/`에도 저장하지 않았다.
