# 수집 원천별 모듈 경계 (T1-09)

[확인] 2026-12-12, `main`의 `research/reit_poc` 코드를 읽고 정리했다. 코드는 바꾸지 않았다. 이 문서는 지금 있는 코드가 어느 원천을 맡는지와, 원천 모듈들이 이미 함께 지키는 규칙을 적는다. [아키텍처 설계안](../04_아키텍처.md)의 `collectors/` 구조는 아직 제안이며, 아래 대응표가 현재 구현이다.

## 1. 원천별 모듈 대응표

[AGENTS.md 4절](../../AGENTS.md)의 다섯 원천과 공통 기반으로 나눴다.

| 원천 | 모듈 | 역할 | 비밀키 | 테스트 |
|---|---|---|---|---|
| **Open API** (국토부 리츠·AMC, 1순위) | `official_api.py` | 명세(`docs/research/*_api_docs.operations.json`)에 있는 오퍼레이션만 1건 호출, 결과 코드 판정 | `DATA_GO_KR_SERVICE_KEY` | `test_live_clients` |
| | `api_sample.py` | 리츠·AMC 목록 1건씩 호출 → `research/evidence/official-api-sample.json` | | `test_live_clients` |
| **웹 JSON** (리츠정보시스템 공개 화면, 보조) | `public_web.py` | 공식 화면 스크립트에서 관찰한 읽기 전용 POST 주소 호출(목록 1페이지, 10건 이하) | 없음 | `test_live_clients` |
| | `public_catalog.py` | 리츠·AMC 공개 목록 표본 → `public-catalog.json`. `--all-reits`이면 리츠 전체 목록(50건씩 여러 페이지) | | 없음 |
| | `market_detail.py` | 리츠 상세(기본정보, 공시 목록 등) 조회 | | `test_live_clients` |
| | `quarterly_financials.py` | 리츠 전체 목록의 분기 재무 차트를 차례로 조회·집계 → `quarterly-financials.json` | | `test_quarterly_financials` |
| **공시 첨부** (리츠정보시스템 공시의 파일, 보조) | `public_web.py`의 `files`, `board_detail` | 공시에 붙은 파일 목록, 이사회·주총 안건 조회 | 없음 | `test_live_clients` |
| | `documents.py` | 관찰한 공식 주소의 PDF만 내려받아 SHA-256으로 보관, 영수증 기록 | | `test_poc` |
| **PDF** (내려받은 보고서 해석, 보조) | `pdf.py` | 텍스트·표 추출, 숫자 해석, 이벤트 후보 추출 (검증된 해석기 아님) | 없음 | `test_poc` |
| | `structured.py` | 실제 보고서 1건에서 찾은 표 배치 규칙 | | `test_actual_sample` (원문 없으면 건너뜀) |
| (구조화, 원천 아님) | `disclosure_events.py` | 저장된 `public-snapshot.json`의 안건 행을 8.1 `DisclosureEvent`로 변환. 네트워크 호출 없음 | 없음 | `test_disclosure_events` |
| | `ocr.py` | 이미지 페이지 로컬 OCR (외부 API 없음) | | 없음 |
| | `report_samples.py` | 사람이 원문과 대조한 보고서 2건의 결과 파일 읽기 | | 간접(`test_quarterly_financials`) |
| **OpenDART** (보조) | `dart_assets.py` | 리츠 자산총계가 빠진 경우 OpenDART 재무제표로 보완 | `OPENDART_API_KEY` | `test_dart_assets` |
| **한국은행 ECOS** (보조, 리츠 자료와 별개) | `market_rates.py` | 시장금리(일별, 통계 817Y002) CD·CP 91일, 국고채·회사채 3년 → `market-rates.json`. 키가 없으면 한국은행 시험용 키로 최근 10영업일만 | `ECOS_API_KEY` (주소 경로에 들어감) | `test_market_rates` |
| **공통 기반** | `transport.py` | 허용 주소만 HTTPS GET/POST, 재시도 1회, 호출 간격, 응답 크기 제한, 주소의 비밀값 가림 | | `test_poc`, `test_live_clients` |
| | `sources.py` | 원천 목록과 허용 주소(`ALLOWED_HOSTS`) | | 간접 |
| | `probe.py` | 원천 접근 점검, 공용 함수 `ROOT`·`EVIDENCE`·`timestamp`·`write_json` | | `test_actual_sample` |
| | `schema.py`, `validation.py` | 추출 결과 모델, 대차 합계 검증 | | `test_poc` |
| | `web.py` | 공개 HTML의 링크·폼 점검 | | `test_poc` |
| 실행·화면 | `__main__.py`, `server.py` | 명령줄 실행, 로컬 화면 API(로그인 없음, `127.0.0.1` 전용) | | 브라우저 테스트 |

## 2. 원천 모듈의 공통 규칙 (현재 코드가 지키는 것)

새 원천 모듈을 만들거나 고칠 때도 이 규칙을 지킨다. 새 공통 클래스는 만들지 않았다.

1. **호출 범위 제한**: 정해진 주소와 오퍼레이션만 호출한다. 웹 JSON은 `transport.Client.post_json`의 허용 목록, Open API는 명세 파일, OpenDART는 `BASE` 아래 주소만 쓴다. `public_web.list_page`와 Open API는 1페이지(웹 10건 이하, Open API 1건)로 막혀 있다. 예외로 `public_catalog --all-reits`와 `quarterly_financials`는 리츠 전체(2026-12-10 기준 494건)를 돈다. 둘 다 이미 있는 기능이며, 사람이 명령을 실행할 때만 돌고 `transport.Client`의 호출 간격을 지킨다. 이 범위를 넓히는 것은 [리스크 R3](../10_리스크.md) 결정 전에는 하지 않는다.
2. **실패는 코드로**: 실패하면 `transport.FetchError(code, status)`나 그 하위 클래스(`official_api.APIError`는 제공기관 결과 코드도 담음)를 낸다. 예외 메시지에 요청 주소나 키를 넣지 않는다.
3. **비밀키 보호**: 키는 환경 변수에서만 읽는다. 저장·출력하는 주소는 `safe_url`로 비밀값을 가리고, Open API는 응답에 키가 섞이면 실패로 처리한다.
4. **결과 기록**: 결과는 `probe.write_json`으로 `research/evidence/`(공개 가능한 표본) 또는 `research/data/`(Git 제외 원문·캐시)에 쓰고, 조회 시각(`checked_at` 등)과 출처 주소를 함께 남긴다. 실패도 실패로 기록하고 성공 데이터로 세지 않는다.
5. **원천 독립**: 한 원천이 실패해도 다른 원천 모듈은 그대로 동작한다. 원천 사이에 값을 섞을 때는 출처를 따로 표시한다(예: OpenDART 보완값).

## 3. 경계가 섞인 곳 (후속 정리 후보)

동작에는 문제가 없지만 원천 독립 원칙과 어긋나는 부분이다. 이번 태스크는 "재개발 없음"이라 고치지 않았다.

| 위치 | 내용 | 정리 방향 (제안) |
|---|---|---|
| `dart_assets.py` → `official_api.read_response` | OpenDART가 Open API 모듈의 응답 읽기 함수를 가져다 쓴다. Open API 모듈을 고치면 OpenDART가 영향을 받는다 | `read_response`를 `transport.py`로 옮긴다 |
| `official_api.py`, `dart_assets.py`의 자체 `requests` 호출 | 두 모듈은 키를 주소에 실어야 해서 `transport.Client`(주소의 비밀값을 거부)를 쓰지 못하고 각자 호출한다. 재시도·호출 간격 규칙이 서로 다르다 | 키를 받는 호출 경로를 `transport`에 하나 두는 것을 검토 |
| `quarterly_financials.py` → `report_samples.py` | 웹 JSON 재무 집계가 PDF 대조 결과를 함께 읽는다 | 화면 조합 단계(`server.py`)로 옮기거나, 결과에 원천 구분을 명시 |
| `probe.py`의 공용 함수 | `ROOT`, `EVIDENCE`, `timestamp`, `write_json`이 원천 점검 모듈에 들어 있어 거의 모든 모듈이 `probe`를 가져온다 | 공용 함수만 별도 파일로 분리 |
| 테스트 없는 모듈 | `public_catalog.py`, `ocr.py` | 합성 입력으로 단위 테스트 추가 |
