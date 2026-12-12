# TASKS.md

상태: TODO / IN_PROGRESS(agent) / REVIEW / DONE / BLOCKED(사유) / HOLD(보류 사유)
담당 제안은 docs/09 기준. Owner는 저장소 주인(사용자)이며, Owner 태스크는 에이전트가 수행할 수 없음.
목적과 우선순위는 [PRODUCT_VISION.md](PRODUCT_VISION.md)를 따른다. 상태는 근거가 있는 것만 DONE으로 표시한다(2026-12-11 T0-33 재점검).

## 구현 현황 (2026-12-12 확인, T1-18에서 Open API 행 갱신)

"main"은 `main`에 있는 기능이다. T0-14~T0-29 작업은 PR #6으로 2026-12-12에 병합됐다(브라우저 테스트 14/15는 Claude 환경, 15/15는 Codex 환경 결과).

| 기능 | 위치 | 상태 | 근거 |
|---|---|---|---|
| Open API Swagger 8개 오퍼레이션 명세 | `docs/research/*swagger.json` | 확인 | 공식 문서 캡처 2026-12-09 |
| Open API 실제 호출 | `research/reit_poc/official_api.py`, `api_sample.py` | **막힘** (키 인증 통과, 제공기관 `resultCode 500`. 2026-12-12 확정) | `research/evidence/official-api-sample.json`, [FOLLOWUP](docs/research/FOLLOWUP.md) |
| 공개 웹 JSON 조회 (5개 엔드포인트) | `research/reit_poc/public_web.py` | main, 검증 | FOLLOWUP, `latest.json` |
| 리츠 494개·AMC 91개 전체 목록 | `public_catalog.py`, `src/PublicCatalog.jsx` | main, 검증 | `public-catalog.json` (`complete: true`) |
| 2026년 3분기 리츠 자산총계 | `quarterly_financials.py`, `src/AmcDashboard.jsx` | main, 494개 중 417개 응답 | `quarterly-financials.json` |
| AMC 91개 분기 합계 재합산 대사 | `docs/research/AMC-2026-Q3-VALIDATION.md` | main, 내부 검산(공식값 대조 아님) | 내부 검산, 공식값 대조 아님 |
| 투자보고서·AMC 영업보고서·의사록 다운로드 | `research/browser/download-*.mjs`(Playwright), `documents.py`, `pdf.py` | 샘플 3건, 다운로드 검증·추출 부분 | FOLLOWUP 49~54행 |
| 재무상태표·손익계산서·대출 파싱 | `structured.py`, `validation.py` | 샘플 1건 (BS 40행, IS 25행, 대출 7행, A-01 통과) | FOLLOWUP 63~67행 |
| 이사회 안건 구조화 (결의/지급 분리) | `public-snapshot.json` `events` | 샘플 4건 | `status: PARTIAL` |
| 비교·재무 이력·시장 대시보드·엑셀 내보내기 화면 | `src/` | main (PR #6) | [PR #6](https://github.com/fullpocketlwh/Riets-operation/pull/6) |
| 담당 리츠 일정표 | `src/ReitSchedule.jsx`, `schedule.js` | main, 브라우저 저장만 | `tests/schedule.test.js` |
| OpenDART 실응답 | `research/reit_poc/dart_assets.py` | 1건 확인 (Claude 환경, 2026-12-12, 롯데리츠 별도 자산총계). 전체 보완 흐름은 미실행(T0-28) | [FOLLOWUP](docs/research/FOLLOWUP.md) |
| 서버 DB, 인증·권한, 일배치, 알림, M2 내부 데이터, M3 | - | 미착수 | - |

## 저장소 초기화·지침

| ID | 태스크 | 담당 | 상태 |
|---|---|---|---|
| T0-00 | 현재 PoC와 협업 지침을 GitHub에 공유할 기준 커밋으로 정리 | codex | DONE |
| T0-30 | Codex 초기 작업 리뷰, 실행 환경 의존 수정, 공동 작업 지침 정리 | claude | DONE (PR #2 병합 2026-12-12) |
| T0-31 | 웹앱 디자인 재구성 (Hallmark) | claude | DONE (PR #3 병합 2026-12-12, Codex 리뷰 없음) |
| T0-32 | PRD 사용 범위·우선순위를 Owner 결정에 맞게 수정 | claude | DONE (PR #4 내용은 PR #5로 병합 2026-12-12) |
| T0-36 | 병합 후 문서 동기화("병합 전" 표기 정리) | claude | DONE (PR #7 병합 2026-12-12) |
| T0-33 | 개발 목적 재정립(PRODUCT_VISION), 지침·설계 문서·태스크 정비 | claude | DONE (PR #5 병합 2026-12-12) |

## Phase 0 — 검증 (게이트: P0 미확인 해소)
| ID | 태스크 | 담당 | 상태 | 의존 / 근거 |
|---|---|---|---|---|
| T0-01 | 공공데이터포털 API-A(15139797), API-B(15139942) 활용신청 및 키 발급 | Owner | DONE | 키 환경 설정·변수 존재 확인 (FOLLOWUP 84·90행) |
| T0-02 | Swagger 명세(오퍼레이션·요청변수·응답필드) 캡처 | Owner+claude | DONE | `docs/research/`에 저장 (`docs/api_spec/` 아님) |
| T0-03 | 전 오퍼레이션 호출 스크립트, raw JSON 저장 | claude | BLOCKED(제공기관 서버 resultCode 500, 2026-12-12 확정) | 스크립트는 2개 목록 오퍼레이션만 구현. 400·코드 10은 예전 실행 환경 문제로 확정. 실제 키는 인증 통과(HTTP 200)하나 두 목록 모두 `resultCode 500 서비스 오류`·빈 목록. 포털 테스트 화면도 같아 제공기관 문제로 확정, Owner 문의 대기. [기록](docs/research/FOLLOWUP.md) |
| T0-04 | 응답 프로파일링 리포트(NULL률, 코드값, 단위, 날짜형식) | claude | BLOCKED(T0-03) | |
| T0-05 | API-A↔B 리츠코드 조인율 측정 | claude | BLOCKED(T0-03) | |
| T0-06 | reits.molit.go.kr 이용약관·robots·자동수집 허용 확인 | Owner | TODO | Owner가 직접 확인 (2026-12-11) |
| T0-07 | 투자보고서 확보 경로 확인, 샘플 수동 다운로드 | Owner+claude | BLOCKED(T0-06) | 3건 확보(부분). 목표 60건은 R3 확인 후 |
| T0-08 | 투자보고서 파싱 실험 및 정확도 측정 리포트 | claude | BLOCKED(T0-07) | 1건 부분 추출 |
| T0-09 | 트래픽 산정 → 운영계정 증설 필요 여부 | codex | BLOCKED(T0-04) | |
| T0-10 | 내부데이터 보관·AI 도구 사용 보안정책 확인 | Owner | TODO | M2 실데이터 전 필수 |
| T0-11 | 공시·보고기한 법령 조문 목록화 | claude, Owner 확인 (필요 시 회사 준법감시인 자문) | TODO | |
| T0-12 | 기술 스택 확정 | Owner | TODO | 부분 결정: 현재 스택 유지(Owner 지시 2026-12-11). 서버 DB·인증은 미정 |
| T0-13 | docs/01·02·06 [미확인] 항목 갱신 | claude | BLOCKED(T0-04, T0-08) | T0-33에서 확인된 부분만 갱신 |
| T0-14 | AMC 대시보드 분기 합계 전수 대조와 조회 상태 회귀 검증 | codex | DONE | |
| T0-15 | AMC 2~3곳 분기 운용 규모 비교 화면 | codex | DONE | T0-14 |
| T0-16 | 공식 목록에서 개인 MY REITs 선택 및 추가 | codex | DONE | |
| T0-17 | 공시 데이터에 리츠별 공식 분기 재무와 기준일·출처 표시 | codex | DONE | T0-14 |
| T0-18 | 투자보고서 표본의 재무구조·손익·차입 조건 연결 | codex | DONE | T0-17 |
| T0-19 | 전체 리츠 검색과 기준일별 재무 흐름 조회 | codex | DONE | T0-17 |
| T0-20 | 투자보고서 차입 조건 상세 표시 | codex | DONE | T0-18 |
| T0-21 | 개인용 리츠별 투자보고서 목록 조회와 수집 점검 화면 정리 | codex | DONE | |
| T0-22 | 리츠별 이사회·주주총회·투자보고서 공시 표와 유형 필터 | codex | DONE | T0-21 |
| T0-23 | 목적별 리츠 비교와 대표 자산 섹터의 재무 비교 | codex | DONE | T0-22 |
| T0-24 | 리츠별 월말 공시 기준 재무·손익 시계열 | codex | DONE | T0-23 |
| T0-25 | 힐스테이트호매실 투자보고서 1건 재무·차입 연결 | codex | DONE | T0-24 |
| T0-26 | 공시 데이터 엑셀 내보내기와 메뉴 정리 | codex | DONE | T0-25 |
| T0-27 | 리츠 기본정보 우선 배치와 인가연도·AMC·자산 규모 조회 | codex | DONE | T0-26 |
| T0-28 | 리츠 목록 우선 배치와 OpenDART 자산총계 보완 | codex | BLOCKED(OpenDART 실응답 검증) — 2026-12-12 Claude 환경에서 실응답 확인, 원인은 클라우드 접속 허용 목록·키 형식([T1-17](docs/research/FOLLOWUP.md)) | T0-27 |
| T0-29 | 전체 시장 대시보드·투자보고서 검색·AMC 목록 스크롤 | codex | DONE | T0-28 |
| T0-35 | Codex 브랜치 T0-14~T0-29 PR 생성·리뷰·병합 결정 | codex → claude 리뷰 → Owner | DONE (PR #6 병합 2026-12-12) | [PR #6](https://github.com/fullpocketlwh/Riets-operation/pull/6) |
| T0-38 | 엑셀 다운로드 파일명 재현 검증과 수치 표 오른쪽 정렬 | codex | DONE (PR #9 병합 2026-12-12) | PR #6 리뷰, PR #3 후속 |

## Phase 1 — M1 수집·검증 기반 (v0.2, 독립 구현·검증 단위)
| ID | 태스크 | 담당 | 상태 | 의존 | 완료 확인 방법 |
|---|---|---|---|---|---|
| T1-01 | CI (기존 `npm test`, `npm run build`, Python 테스트 자동 실행) | codex | DONE (PR #13) | | PR에서 CI 통과 |
| T1-04 | API-A 수집기 (페이징·재시도·속도제한) | claude | BLOCKED(T0-03) | T0-03 | 실응답 raw 저장, C-01·C-02 |
| T1-05 | API-B 수집기 | claude | BLOCKED(T0-03) | T0-03 | 같음 |
| T1-06 | 수집·형식·참조 검증기 (C-*, F-*, R-*) | codex | TODO | | 규칙별 단위 테스트 |
| T1-08 | 일배치 스케줄 + 실패 알림 | codex | HOLD(저장소 단계 결정 후) | T1-04 | |
| T1-09 | 수집 원천 모듈 경계 정리: Open API / 웹 JSON / PDF / 공시 첨부 / OpenDART를 기존 `research/reit_poc` 모듈에 매핑, 공통 인터페이스 문서화 | claude | DONE | | 모듈별 테스트 통과, 재개발 없음. [대응표](docs/research/SOURCE-MODULES.md) |
| T1-10 | 필수 메타 v0.2 (`fs_scope`, `extraction_method`, `missing_reason`, `is_correction`)를 `schema.py`에 추가 | claude | DONE (PR #19) | T1-09 | 기존 증거 JSON 재생성 테스트 |
| T1-11 | AUM 검증 AUM-01~07 구현, 공식값·자체 산출 구분 표시 | codex | TODO | T0-35 | 규칙별 테스트 + 3분기 결과 보고 |
| T1-12 | 공시 이벤트 구조화 (1공시 N이벤트, 결의/실행) - 기존 샘플에 적용 | claude | TODO | T1-10 | 의사록 4건 원문 대조 |
| T1-13 | 대출 시설·이력 구조 - 기존 샘플에 적용 | claude | TODO | T1-10 | 대출 7행 원문 대조 |
| T1-14 | `public-catalog.json`에서 기능에 쓰지 않는 연락처 필드 제거 | claude | DONE | | 화면·테스트 영향 없음 확인 |
| T1-16 | PRODUCT_VISION에 "팀이 쓰는 비공식 업무 도구" 성격 기록 (Owner 결정 2026-12-12) | claude | DONE | | Owner 확인 |
| T1-17 | OpenDART 클라우드 실패 원인 확인과 실응답 1건 기록 | claude | DONE (PR #18) | | FOLLOWUP 기록 |
| T1-18 | 운영체계 효율화: HANDOFF 상태판·보관, 리뷰 등급, DONE 처리 규칙, README 실행 환경, 병합된 브랜치 정리 (Owner 승인 2026-12-12) | claude | REVIEW | | 문서 링크 확인, 브랜치 목록 |
| T1-19 | 시장·AMC 최신 공시 기준 36개월 월별 조회와 자료 부족 표시 | codex | REVIEW ([PR #22](https://github.com/fullpocketlwh/Riets-operation/pull/22)) | T0-35 | 선택월 말일 공시 기준 집계, 미확인 제외, 전체와 소계 구분 |
| T1-15 | 외부 폰트 자체 호스팅 검토 (PR #3) | codex | TODO | T0-31 병합 | 네트워크 요청에 외부 폰트 없음 |

보류 (v0.1 원안, 저장소 단계 결정 전까지): T1-02 Docker Compose(postgres), T1-03 메타 테이블 마이그레이션, T1-07 마스터 로더 + SCD2 이력. 서버 DB 도입은 [로드맵 v0.2](docs/08_로드맵.md) 순서 5에서 Owner가 결정한다.

## Phase 2 이후
[로드맵 v0.2](docs/08_로드맵.md) 참조. M2(운용)는 T0-10 확인 뒤, M3(시장정보)는 소스별 이용조건 확인 뒤 세부 태스크로 나눈다.
