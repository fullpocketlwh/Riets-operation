# RE:IT — 리츠 공시 데이터

개인·내부 팀 도입을 검토하기 위한 한국어 웹앱 초기 버전입니다. Node.js 24, React 19, Vite 6을 사용합니다.

## 프로젝트 문서

| 볼 내용 | 문서 |
|---|---|
| 만들 제품과 우선순위 | [프로젝트 목표](docs/PROJECT_GOALS.md) · [요구사항](docs/REQUIREMENTS.md) · [로드맵](docs/ROADMAP.md) · [아키텍처](docs/ARCHITECTURE.md) |
| 원천, 데이터 및 검증 | [API 명세](docs/API_SPEC.md) · [데이터 사전](docs/DATA_DICTIONARY.md) · [확보 범위](docs/DATA_COVERAGE.md) · [수집 계획](docs/DATA_COLLECTION_PLAN.md) · [검증 기준](docs/DATA_VALIDATION.md) |
| 진행 상황과 주요 선택 | [구현 현황](docs/IMPLEMENTATION_STATUS.md) · [결정 기록](docs/DECISIONS.md) · [변경 이력](CHANGELOG.md) |
| Codex·Claude 공동 작업 | [공통 개발 지침](AGENTS.md) · [Claude 참조](CLAUDE.md) · [작업표](TASKS.md) · [상태판](HANDOFF.md) |

## 실행

```sh
npm ci
npm run dev -- --port 3000 --strictPort
```

프로덕션 번들: `npm run build`, 번들 확인: `npm run preview -- --port 3000 --strictPort`.

검증: `npm test`, `npx playwright test`. 브라우저 테스트는 Playwright 기본 Chromium을 사용합니다. 처음 한 번 `npx playwright install chromium`으로 설치하세요. 이미 설치된 다른 Chromium을 쓰려면 `CHROMIUM_PATH=/usr/bin/chromium npx playwright test`처럼 경로를 지정합니다.

## 실행 환경

Claude Code와 Codex는 서로 다른 클라우드 환경에서 실행된다. 이미 조사한 환경 문제를 다시 조사하지 않도록, 확인된 차이와 함정을 여기에 적는다. 버전이나 설정을 새로 확인하면 확인일과 함께 이 표를 고친다. 비밀키 값은 적지 않는다.

| 항목 | 기준 | Claude Code 환경 (2026-12-12 확인) | Codex 환경 |
|---|---|---|---|
| Node.js | 24 (이 문서, CI `.github/workflows/ci.yml`) | 22.23.5 | 24.22.3 |
| Python | 3.12 (CI) | 3.13.18 | 3.12.14 |
| Chromium | Playwright 기본 또는 `CHROMIUM_PATH` | Chrome for Testing 158, `/opt/pw-browsers/chromium` | 시스템 Chromium 156.0.8078.79, `/usr/bin/chromium`. Chrome for Testing 159는 T0-38에서 별도 사용 |
| 문자 설정 | `LC_ALL=C.UTF-8` | 기본값 POSIX라 직접 지정 필요 | `LANG=C.UTF-8`, `LC_ALL=C.UTF-8` (2026-12-12). `LC_ALL=C`로 바꾸면 같은 문제 재현(T0-38) |
| `.venv-poc` | 아래 "공시 데이터 웹 화면" 절 명령으로 만든다 | 새 세션마다 없음. 직접 만들어야 함 | 기존 체크아웃에는 있음. 새 체크아웃에는 만들어야 함 |
| 허용 주소 | `apis.data.go.kr`, `opendart.fss.or.kr`, `ecos.bok.or.kr` | 셋 다 허용(개인 환경 `Riets-operation`, ECOS는 2026-12-12 추가) | 공용 인터넷 전체 허용. 시크릿별 대상 도메인은 `apis.data.go.kr`, `opendart.fss.or.kr`. OpenDART 실호출은 HTTP 502(2026-12-12) |
| 키 | `DATA_GO_KR_SERVICE_KEY`, `OPENDART_API_KEY`, `ECOS_API_KEY` | 환경 변수에 실제 키를 넣음 | HTTP 시크릿을 같은 이름의 서버 환경 변수에 연결. 앱에는 대신 쓰는 값이 들어가고, 허용된 도메인으로 가는 요청에서 프록시가 실제 키로 바꿈 |

알려진 함정:
- **API 키는 요청 주소(URL)에 넣어 보낸다**(`official_api.py`의 `serviceKey`, `dart_assets.py`의 `crtfc_key`, `market_rates.py`는 주소 경로). 코드는 키를 환경 변수에서 읽는다. 키 전달 방식은 환경마다 다르다.
  - **Claude Code**: Network secrets는 요청 헤더에만 값을 붙이므로 이 API들에는 쓸 수 없다. 환경 변수에 실제 키를 넣는다. 환경 변수는 새 세션부터 반영된다.
  - **Codex Cloud**: HTTP 시크릿을 대상 도메인에 묶어 서버 환경 변수로 연결한다. 앱이 받는 값은 실제 키가 아니므로, 값이 있다(`dart_assets.configured=true`)는 사실이나 값의 길이로 키가 맞는지 판단할 수 없다. 실제 호출 결과로 확인한다(Codex 확인 2026-12-12).
- `DATA_GO_KR_SERVICE_KEY`에는 포털의 **Decoding 키**를 넣는다. `OPENDART_API_KEY`는 **40자**다. Claude 환경에서 49자 값이 들어가 OpenDART가 `status 100`으로 답한 적이 있다(2026-12-12). Claude 환경에서는 길이만 확인하고 값은 출력하지 않는다.
- 허용 주소에 없는 사이트는 클라우드 프록시가 막는다(Claude 환경에서는 HTTP 403, `connect_rejected`). 먼저 허용 주소를 확인한다.
- `apis.data.go.kr`은 연결이 자주 끊긴다(시간 초과). 같은 명령을 다시 실행하면 응답이 온다(2026-12-12).
- 브라우저 테스트는 `LC_ALL=C.UTF-8`로 실행한다. `LC_ALL=C`이면 엑셀 다운로드의 한글 파일명이 `download`로 바뀌어 테스트가 실패한다(T0-38).
- `research/data/`(원문 PDF)는 Git에 없다. 새 환경에서는 이 폴더가 필요한 검사 3개가 건너뛰어진다. 정상이다.

Claude Code 환경의 브라우저 테스트 예:

```sh
LC_ALL=C.UTF-8 CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test
```

## 현재 미리보기 범위

- **리츠 시장정보**에서 월말 공시 집계와 분기 참고, 자산유형별 리츠 수·자산 소계, 최근 영업인가 리츠와 전체 목록을 확인합니다.
- **리츠 세부정보**에서 재무·손익·투자대상·차입·주주·배당·공시와 출처가 확인된 계약 조건을 조회합니다. 연결된 원문과 자료의 기준일을 표시합니다.
- 운용 업무·일정·알림은 보류합니다. 기존 브라우저에 저장된 기록은 기존 접속 주소에 보존됩니다.

리츠정보시스템 API 연결을 우선 확인하고, 정관·자산관리위탁계약·투자보고서를 상세 재무와 계약 조건의 보완 근거로 사용합니다. 자동 수집 확대는 출처별 이용조건을 확인한 뒤 진행합니다. 현재 자료 확보 범위는 [데이터 확보 범위](docs/DATA_COVERAGE.md), 병합 상태는 [구현 현황](docs/IMPLEMENTATION_STATUS.md)을 참고하세요.

## 리츠 인텔리전스 Phase 0·1 / 공시 데이터 웹 화면

공식 출처 확인과 원문 기반 파싱을 위한 Python 서버를 사용합니다. 초기 접속 검증의 결과는 아래 실측 보고서에 남겼습니다. 상세 결과: [실측 보고서](docs/research/PHASE-0-1.md), [출처·잠정 데이터 사전](docs/research/SOURCES-AND-SCHEMA.md), [원본 요청](docs/research/REQUEST.md).

공시 데이터 웹앱은 다음과 같이 실행합니다.

```sh
npm ci
npm run build
python3 -m venv .venv-poc
.venv-poc/bin/python -m pip install -r requirements-poc.txt
PYTHONPATH=research .venv-poc/bin/python -m reit_poc.server --host 127.0.0.1 --port 3000
```

`npm run preview`만 사용하면 정적 화면만 표시됩니다. 공시 자료 조회에는 Python 서버가 필요합니다. 포트가 이미 사용 중이면 실행 중인 동일 앱인지 확인하고 재사용하며 다른 시스템 서비스를 종료하지 마세요. 개발 시 Python 서버를 3000에 두고 Vite를 `npm run dev -- --port 5173 --strictPort`로 실행하면 `/api`가 프록시됩니다.

웹의 **공시 데이터 → 공식 출처 접속 확인**은 사용자 요청서의 공개 URL 8곳만 확인합니다. 보고서 전체 다운로드/유료 API/LLM/대량 수집은 실행하지 않습니다. 실제 결과는 `research/evidence/latest.json`, 원문은 필요시 `research/data/`에 보관합니다. 실패는 UI에 그대로 표시하며 웹페이지 접속 성공을 API·재무 파싱 검증 성공으로 취급하지 않습니다. 이 서버는 단일 소유자용 PoC이며 외부 팀에 공개하기 위한 애플리케이션 인증·사용자 권한은 없습니다. 그래서 기본 예시는 내 컴퓨터에서만 접속되는 `127.0.0.1`입니다. `0.0.0.0`으로 열면 같은 네트워크의 누구나 공식 사이트 대량 조회(약 500건)를 실행시킬 수 있습니다. 개발 서버(`npm run dev`, `npm run preview`)도 같은 이유로 `127.0.0.1`에서 열립니다. 접근 권한이 설정된 클라우드 미리보기에서만 `npm run dev -- --host 0.0.0.0`처럼 직접 지정하세요. 접속 확인 결과는 `latest.json` 한 벌만 저장하고(안에 `run_id`가 있음), 이전 실행 결과는 Git 이력에서 확인합니다.

AMC 대시보드는 한국시간 기준 최근 종료 분기의 자산·부채·자본을 전체 리츠의 공식 재무 차트에서 조회합니다. AMC를 선택하기 전에 공통 집계에 반영합니다. **집계 기준 및 공식 출처**에서 전체 분기 재무를 갱신할 수 있습니다. 터미널에서는 `PYTHONPATH=research .venv-poc/bin/python -m reit_poc.quarterly_financials`로 미조회·실패 항목부터 이어서 확인하며, `--refresh`로 이미 확인한 항목도 다시 조회합니다.

리츠 목록의 **OpenDART 보완 조회**를 사용하려면 서버 환경에 `OPENDART_API_KEY`를 설정합니다. Codex Cloud에서는 HTTP 시크릿에 같은 이름으로 등록하고 `opendart.fss.or.kr`에만 허용합니다. Claude Code에서는 환경 변수에 실제 키를 넣습니다. 차이는 [실행 환경](#실행-환경)을 확인하세요. 조회 버튼은 현재 분기에 리츠정보시스템 자산총계가 미확인인 리츠를 대상으로 합니다. 두 공식 목록에서 법인명이 유일하게 일치하고, 같은 분기에 해당하는 원화 별도 재무상태표의 자산총계가 확인되면 출처와 함께 표시합니다.

기술검증 CLI:

```sh
PYTHONPATH=research .venv-poc/bin/python -m reit_poc probe
# 다음 명령의 URL은 목록/네트워크에서 실제 관찰한 PDF 주소만 사용해야 합니다.
# PYTHONPATH=research .venv-poc/bin/python -m reit_poc download-pdf --url "$OBSERVED_PDF_URL" --type investment_report
# PYTHONPATH=research .venv-poc/bin/python -m reit_poc parse-pdf "$DOWNLOADED_PDF_PATH" --output research/data/extraction.json
PYTHONPATH=research .venv-poc/bin/python -m unittest discover -s research/tests -v
npm test
npx playwright test
```

브라우저 테스트는 Vite 5173과 통합 서버 3000을 자동으로 시작하거나 기존 앱을 재사용합니다. 먼저 빌드와 Python 설치가 필요합니다. Python 테스트의 PDF/HTTP 자료는 명시적 합성 테스트이며 실제 보고서 검증 성과로 집계하지 않습니다. 실제 공식 문서·파싱 JSON·원문 대사 결과는 접근 허용 후 생성해야 합니다. API 상세명세·인증 변수·DB Migration·전체 수집기는 Phase 1 실측 뒤 확정합니다.

## 공시 자료와 운영 범위

국토부 Open API와 OpenDART의 최근 실측은 [API 명세](docs/API_SPEC.md)에 있습니다. 공개 표본, 월별 조회와 분기 참고 집계의 범위는 [자료 확보 범위](docs/DATA_COVERAGE.md)에서 확인할 수 있습니다.
