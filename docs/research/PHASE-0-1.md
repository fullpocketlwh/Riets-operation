# Phase 0·1 최초 실측 보고서

**최신 진행 결과는 [FOLLOWUP.md](FOLLOWUP.md)를 먼저 참조하세요. 아래 네트워크 차단 상태는 초기 실행 이력입니다.**

2026-12-09 작성. 대상은 사용자 요청서 [REQUEST.md](REQUEST.md)의 Phase 0·1이다. **Phase 1은 외부 네트워크 제한으로 미완료**다. 대량 수집·유료 LLM 호출·인증 우회를 실행하지 않았다.

## Phase 0: 기존 구조 — VERIFIED

- 기존 앱: React 19 + Vite 6, `src/main.jsx`, `src/domain.js`. 서버 DB, API Collector, PDF Parser, 인증·메일 발송은 없었음.
- 업무·공시 수동 기록·설정은 브라우저 localStorage(`reit-workspace-v1`) 사용. Python 측에서 이 데이터를 수정하거나 초기화하지 않음.
- 작업 전 Git은 `No commits yet on work`; 기존 파일들은 untracked였음. 기존 파일을 사용자 작업으로 취급하고 삭제하지 않음. 초기 해시 기록 `/tmp/reit-phase0-before.json`.
- Node 24.22.3, Python 3.12.14, Chromium 확인. 새 Python 도구는 `research/reit_poc`에 분리.
- UI 변경: 기존 대시보드·리츠·업무·알림 유지, **공시 데이터** 메뉴 추가. 보고서/공시 출처별 실제 접속 결과와 기능별 검증 상태를 서버에서 조회. 자료가 없으면 0/미검증으로 표시.
- 새 서버: `research/reit_poc/server.py`, 빌드된 `dist/`와 `/api/research/status`, 제한된 공개페이지 확인 작업만 제공. 단일 소유자 PoC용이며 팀 서비스용 인증 서버가 아님.

## Phase 1: 실제 실행 결과

근거: `research/evidence/20261209T143244Z-6c9b913e.json` 및 `latest.json`. 초기 urllib 요청 후 동일 대상에 Requests 기반 재현 도구를 실행하여 영속 기록을 생성했다. 실행 명령:

```sh
PYTHONPATH=research .venv-poc/bin/python -m reit_poc probe
```

실패를 반영하여 CLI exit code는 **1**이었다. JSON 산출물 생성 성공과 수집 성공을 혼동하지 않는다.

| 대상 | 요청 | 페이지 접속 | API/다운로드/분석 |
|---|---|---|---|
| 리츠 API 문서 | GET `https://www.data.go.kr/data/15139797/openapi.do#/` | FAILED | UNVERIFIED |
| AMC API 문서 | GET `https://www.data.go.kr/data/15139942/openapi.do#/` | FAILED | UNVERIFIED |
| 리츠정보시스템 | GET `https://reits.molit.go.kr/` | FAILED | UNVERIFIED |
| 투자보고서 목록 | GET `https://reits.molit.go.kr/pub/reits/pblntf/invtReprt/pblntfInvtReprtSearch?pmn=38` | FAILED | UNVERIFIED |
| AMC 영업보고서 목록 | GET `https://reits.molit.go.kr/pub/reits/pblntf/bsnReprt/pblntfBsnReprtSearch?pmn=39` | FAILED | UNVERIFIED |
| 수시공시 목록 | GET `https://reits.molit.go.kr/pub/reits/pblntf/cmpny/pblntfCmpnySearch?pmn=36` | FAILED | UNVERIFIED |
| 투자보고서 데이터셋 | GET `https://www.data.go.kr/data/15134455/fileData.do` | FAILED | UNVERIFIED |
| Open DART | GET `https://opendart.fss.or.kr/` | FAILED | UNVERIFIED |

공통 오류는 프록시 CONNECT의 `403 Forbidden`이며, Requests 예외는 `ProxyError`였다. 원격 사이트 자체의 HTTP 응답·로그인 요구·CAPTCHA·주소 유효성 여부는 확인하지 못했다. `http_status: null`, `transport_status: 403`, `error_code: NETWORK_DENIED`로 기록했다. `#/`는 클라이언트 fragment이며 서버에 전송되지 않는다. `pmn=38/39/36`은 사용자 제공 목록 URL의 query이며 실제 API 페이지네이션 파라미터로 해석하지 않는다.

**실제 공식 문서 다운로드 0건, 실제 공식 문서 파싱 0건.** 자동 다운로드 가능 여부, 데이터 추출 정확성, 복수 첨부·정정 연결·안건별 이벤트 변환은 모두 UNVERIFIED다. 실패 결과로 사이트에 문서가 없다고 결론내리지 않는다.

## 독립적으로 구현·검증한 범위

- TLS·상속 프록시 유지, 공식 도메인만 GET, redirect별 목적지 검사, 응답 크기 제한, 타임아웃, 서버 오류 1회 재시도. 401/403/429는 반복 호출하지 않음. 사이트 정책/호출량 제한은 문서를 받은 뒤 추가 반영 필요.
- HTML의 form action/method/field names와 링크·script src 관찰. 필드 값은 저장하지 않으며, 관찰된 링크를 검증된 목록/API/download 경로로 승격하지 않음. JS 동적 요청 분석은 아직 불가.
- 명시적으로 확인한 PDF URL용 다운로드 함수. PDF signature 및 PyMuPDF 열기 검사. 해시 기반 blob 중복 방지와 별도 수집 receipt. 실제 공식 PDF로는 미실행.
- PyMuPDF 텍스트·좌표, pdfplumber 표·행·열, OCR 필요 여부 추출. 계정과목 후보와 차입·계약 근거 문장 수집. 금액·단위·회기·연결범위는 **자동 확정하지 않고 NULL**. Pydantic 검증.
- 안건 marker 기반 이벤트 **후보** 분리. 금액/사건일은 NULL, 거래 상태는 UNCONFIRMED. 원문 사실로 승인/체결/실행/완료를 구분하는 검증된 파서는 미구현. 교차 페이지 의안 병합도 미구현.
- 재무 항등식 검증 함수는 같은 맥락의 값·단위·기준일·연결범위가 있을 때만 수행. 원본 수치의 정확성을 보장하지 않음.
- PDF/HTTP 테스트는 `research/tests/`의 명시적 SYNTHETIC 자료만 사용. 실제 공개 문서에 대한 검증과 구별. 공개 표본 결과 JSON으로 제출하지 않음.

## 해제할 외부 전제

1. 현재 적용 정책에는 패키지 레지스트리만 있고 공식 데이터 도메인이 없었다. `www.data.go.kr`, `reits.molit.go.kr`, `opendart.fss.or.kr` 추가를 환경 설정 **초안**에 저장했다. 저장만으로 현재 네트워크가 변경되지 않는다. 사용자가 환경 설정에서 저장·현재 대화 적용 후 상태와 새 요청을 확인해야 한다. 공개 웹페이지에 먼저 접근하고, 실제 redirect나 공식 문서에서 추가 도메인이 확인된 경우만 후속 허용한다.
2. 환경 metadata와 프로세스의 관련 변수 **이름·존재 여부**를 검사했다. 관련 서비스키가 없었다. 이 단계에는 API 요청 주소·인증 파라미터도 미확인이라 임의 키 요구나 proxy-secret 목적지를 등록하지 않았다.
3. 공개 문서 접근 후 공공데이터포털의 두 서비스 활용신청/승인과 인증키 필요 범위, Open DART 인증키·대상 기업 범위를 확인한다. 키 값은 채팅·브라우저 VITE 변수·로그·저장소에 넣지 않는다. `.env.example`의 이름은 미래 서버 Collector의 제안일 뿐, 현재 키를 설정해도 호출이 시작되지 않는다.

## 재개 순서와 설계 결정

1. 네트워크 적용 확인 → 동일한 bounded probe 재실행 → 실제 HTML/JS/공식 API 명세 확보. 차단 중 브라우저·다른 프록시·IP로 우회하지 않음.
2. 투자보고서/수시공시/AMC 보고서 각각 목록 1페이지, 실제 첨부 1건부터 확인. 원문에 관찰된 endpoint, method, 파라미터·세션·file ID·MIME·복수 첨부를 기록. 실제 공식 응답 없이는 Collector 경로를 작성하지 않음.
3. 소량 공개 표본을 유형별 선정 후 원문 수치·단위·회기·연결범위와 추출 후보를 수작업 대사. 미존재 항목은 NULL. OCR·LLM은 필요성이 확인된 문서에만 별도 구현. 현재 외부 LLM 호출 없음.
4. 실측에 맞춰 PostgreSQL/SQLAlchemy/Alembic의 정식 스키마·수집기 설계를 확정. 기존 localStorage 업무와 분리하고, 공개데이터 조인키를 공식 식별번호로 매핑. API 명세 확인 전 최종 DB/ERD라고 주장하지 않음.
5. 표본 검증 통과 및 별도 사용자 승인 후 대량 수집.

미리보기 포털의 사용자 접근 권한 오류와 외부 정부사이트 접속 정책은 별개의 문제다. 서버 내부 화면 테스트는 사용자 미리보기 인증 성공의 증거가 아니다.

## 최종 로컬 검증

2026-12-09: 프로덕션 빌드 성공, 기존 도메인 테스트 7/7, Python 합성 테스트 11/11, 브라우저 통합 테스트 3/3 통과. 별도 Python 가상환경에서 잠근 의존성 설치와 재실행을 확인했다. `공시 데이터` 화면이 실제 저장된 실패 기록을 조회하는 것을 Chromium으로 확인했다. 사용자 미리보기 포털 로그인·권한 성공은 확인하지 못했다.

필수 미완료 산출물: 실제 공식 API 응답 명세, 실제 공개 표본 파일, 실제 파싱 JSON, 원문 수치 대사 보고서. 이는 네트워크/API 전제 해제 후 작성하며 합성 테스트 결과로 대체하지 않는다. 정식 DB Schema/Migration 및 최종 아키텍처는 실제 표본 확인 후 확정한다.
