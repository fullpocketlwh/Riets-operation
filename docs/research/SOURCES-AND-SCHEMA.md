# 출처·명세 확인 현황 및 잠정 데이터 사전

**초기 기록입니다. 공식 Swagger 확보 및 실제 PDF 표본 검증의 최신 결과는 [FOLLOWUP.md](FOLLOWUP.md)와 `*.operations.json`을 참조하세요.**

공식 출처 목록은 `research/reit_poc/sources.py`, 사용자 원본 요청은 `REQUEST.md`. 실제 응답이 차단되어 API 전체 상세기능·endpoint·요청/응답 필드·페이지네이션·최대 건수·식별번호·결측 타입·첨부 URL·과거 범위·호출 제한은 **전부 UNVERIFIED**다. 목록 URL이 존재한다는 사용자 정보만으로 공식 API 명세를 작성하지 않는다. Open DART의 실제 연결/교차검증도 미실행.

## 현재 구현된 산출물의 사전

| 항목 | 타입 | 의미 |
|---|---|---|
| run_id | string | 실제 공개페이지 접속 시도 실행 ID |
| status | VERIFIED/PARTIAL/UNVERIFIED/FAILED | 해당 항목의 좁은 검증 범위 |
| http_status | integer/null | 실제 원격 HTTP 응답 상태. CONNECT 실패 시 null |
| transport_status | integer/null | 확인된 프록시 상태. 원격 사이트 상태와 구분 |
| error_code | string/null | 비밀값을 포함하지 않는 실패 분류 |
| source_url/final_url | string | 관찰된 원문 요청/최종 URL, 민감 query는 제거 |
| sha256/document_sha256 | string | 원본 파일 무결성·중복 판단, 정정 연결 자체를 뜻하지 않음 |
| page_count | integer | 실제 PDF 열기 검사 결과 |
| downloaded_at | UTC timestamp | 수집 시각 |
| original_filename | string/null | 원문에서 확인하지 못하면 null |
| reit_official_id/amc_official_id | string/null | 공식 식별자; 이름으로 추측하지 않음 |
| disclosure_date/period_end/correction_of | string/null | 실제 원문 확인 전 null |
| pages[].page | integer | 원문 1-based 페이지 |
| pages[].blocks[].bbox | number[4] | PyMuPDF 추출 좌표 |
| pages[].tables[] | object | pdfplumber 추출 표 좌표·rows, 의미 해석 미검증 |
| financial_candidates[].original_account | string | 원본 계정과목의 후보 |
| standard_account | string | 잠정 표준 계정과목. 매핑은 `ACCOUNT-MAPPING.json` |
| value/unit/period/statement_scope | null | 정확성 미검증으로 확정하지 않음 |
| validation_status | REVIEW_REQUIRED | 검토 전 조회·집계용 확정 수치가 아님 |
| transaction_status | UNCONFIRMED | 원문 해석 전 거래 완료로 처리하지 않음 |

원본 페이지 텍스트는 비신뢰 데이터다. 코드·쉘·프롬프트 명령으로 실행하지 않는다. 불필요한 개인 연락처 추출/색인, LLM 전송은 하지 않는다. 원본 텍스트/좌표 추출본 자체는 `research/data/` 내부 분석 파일로만 보관하고 서버에서 공개하지 않는다.

## 잠정 관계 설계 (정식 Migration 아님)

```mermaid
erDiagram
 AMC ||--o{ REIT_AMC_ASSIGNMENT : manages
 REIT ||--o{ REIT_AMC_ASSIGNMENT : changes_over_time
 REIT ||--o{ DOCUMENT : reports
 AMC ||--o{ DOCUMENT : reports_separately
 DOCUMENT ||--o{ DOCUMENT_VERSION : preserves
 DOCUMENT_VERSION ||--o{ EXTRACTION_EVIDENCE : supports
 EXTRACTION_EVIDENCE ||--o{ FINANCIAL_FACT : supports
 EXTRACTION_EVIDENCE ||--o{ DISCLOSURE_EVENT : supports
 REIT ||--o{ ASSET_HOLDING : holds
 ASSET ||--o{ ASSET_HOLDING : held_by
 REIT ||--o{ LOAN : borrows
 LENDER ||--o{ LOAN : lends
 ASSET ||--o{ LOAN_COLLATERAL : secures
 LOAN ||--o{ LOAN_COLLATERAL : secured_by
```

공식 ID namespace를 분리하고 기간별 AMC 위탁관계와 지분·모자형 중복 집계 기준을 설계한다. 재무 fact는 법인(REIT/AMC)·회기·기준일·연결/별도·통화·표시단위·원문 계정·정정 버전·출처 page/bbox를 함께 갖춰야 한다. 동일 거래의 이사회 승인과 실행은 별도 evidence/event로 보관한다. 실제 표본 확인 전 정식 테이블·unique key를 확정하지 않는다.
