# 05. 데이터베이스 ERD (v0.1)

설계 원칙
1. **원천 추적**: 모든 사실값은 `source_document` 또는 `api_snapshot`을 참조한다.
2. **수치는 관측값(observation) 테이블에 세로형 저장**: 재무 항목 양식 편차에 대응하고, 값마다 단위·기준일·검증상태를 붙일 수 있다.
3. **이력 보존**: 마스터 변경은 SCD Type 2(유효기간 컬럼).
4. API 필드명이 확정되지 않았으므로 컬럼명은 내부 표준명이며, 원천 필드 매핑은 `06_데이터항목정의서`에서 관리.

```mermaid
erDiagram
  DATA_SOURCE ||--o{ API_SNAPSHOT : produces
  DATA_SOURCE ||--o{ SOURCE_DOCUMENT : produces
  AMC ||--o{ AMC_HISTORY : has
  AMC ||--o{ REIT_AMC_LINK : manages
  REIT ||--o{ REIT_AMC_LINK : managed_by
  REIT ||--o{ REIT_HISTORY : has
  REIT ||--o{ ASSET_HOLDING : owns
  ASSET ||--o{ ASSET_HOLDING : held_in
  REIT ||--o{ DISCLOSURE : files
  DISCLOSURE ||--o{ SOURCE_DOCUMENT : attaches
  REIT ||--o{ PUBLIC_OFFERING : runs
  REIT ||--o{ REPORT_PERIOD : reports
  REPORT_PERIOD ||--o{ FIN_OBSERVATION : contains
  ACCOUNT_STD ||--o{ FIN_OBSERVATION : classifies
  SOURCE_DOCUMENT ||--o{ FIN_OBSERVATION : evidences
  REIT ||--o{ LOAN : borrows
  REIT ||--o{ SHAREHOLDING : held_by
  REIT ||--o{ DIVIDEND : pays
  REIT ||--o{ RESOLUTION : decides
  VALIDATION_RESULT }o--|| FIN_OBSERVATION : checks

  REIT ||--o{ I_ASSIGNMENT : assigned
  APP_USER ||--o{ I_ASSIGNMENT : responsible
  REIT ||--o{ I_DEADLINE : tracks
  REIT ||--o{ I_CASH_SCHEDULE : plans
  REIT ||--o{ I_BUDGET_LINE : budgets
  REIT ||--o{ I_LOAN_TERM : contracts
  REIT ||--o{ I_LEASE : leases
  I_DEADLINE ||--o{ I_ALERT : triggers

  NEWS_ARTICLE ||--o{ NEWS_TAG : tagged
  REIT ||--o{ NEWS_TAG : mentioned
  TRANSACTION_CASE }o--o| ASSET : about

  DATA_SOURCE { int id PK string name string url string license string access_type }
  API_SNAPSHOT { int id PK int data_source_id FK string operation json request_params string raw_path string sha256 timestamp collected_at int http_status }
  SOURCE_DOCUMENT { int id PK int data_source_id FK string origin_url string file_path string sha256 string doc_type date as_of_date timestamp collected_at string parser_version }
  AMC { int id PK string amc_code UK string name date established_on }
  AMC_HISTORY { int id PK int amc_id FK json attrs date valid_from date valid_to int snapshot_id FK }
  REIT { int id PK string reit_code UK string name string reit_type string status date established_on }
  REIT_HISTORY { int id PK int reit_id FK json attrs date valid_from date valid_to int snapshot_id FK }
  REIT_AMC_LINK { int id PK int reit_id FK int amc_id FK string role date valid_from date valid_to }
  ASSET { int id PK string name string asset_type string address string pnu }
  ASSET_HOLDING { int id PK int reit_id FK int asset_id FK date acquired_on date disposed_on int evidence_doc_id FK }
  DISCLOSURE { int id PK int reit_id FK date disclosed_on string disclosure_type string summary int snapshot_id FK }
  PUBLIC_OFFERING { int id PK int reit_id FK date start_on date end_on numeric amount string unit int snapshot_id FK }
  REPORT_PERIOD { int id PK int reit_id FK int fiscal_year int term_no string quarter date period_start date period_end }
  ACCOUNT_STD { int id PK string code UK string name string statement string normal_side }
  FIN_OBSERVATION { int id PK int report_period_id FK int account_std_id FK string raw_label numeric value string unit date as_of_date int source_document_id FK string location string verification_status }
  VALIDATION_RESULT { int id PK string rule_id string target_table int target_id string result string detail timestamp checked_at }
  LOAN { int id PK int reit_id FK string lender string tranche numeric principal string unit string rate_type numeric rate date maturity_on int source_document_id FK string verification_status }
  SHAREHOLDING { int id PK int reit_id FK string holder_name string share_class numeric shares numeric ratio date as_of_date int source_document_id FK }
  DIVIDEND { int id PK int reit_id FK int report_period_id FK numeric dps numeric total string unit int source_document_id FK }
  RESOLUTION { int id PK int reit_id FK date resolved_on string body string agenda int source_document_id FK }
  APP_USER { int id PK string email string role }
  I_ASSIGNMENT { int id PK int user_id FK int reit_id FK string role }
  I_DEADLINE { int id PK int reit_id FK string kind date due_on string rule_ref string status }
  I_ALERT { int id PK int deadline_id FK date send_on string channel string status }
  I_CASH_SCHEDULE { int id PK int reit_id FK string category date due_on numeric amount string unit string status }
  I_BUDGET_LINE { int id PK int reit_id FK string period string account numeric budget numeric actual string unit }
  I_LOAN_TERM { int id PK int reit_id FK int loan_id FK json covenants date reset_on }
  I_LEASE { int id PK int reit_id FK int asset_id FK string tenant date end_on }
  NEWS_ARTICLE { int id PK string url UK string publisher timestamp published_at string title }
  NEWS_TAG { int id PK int article_id FK int reit_id FK string method numeric score }
  TRANSACTION_CASE { int id PK int asset_id FK date deal_on numeric price string unit string source_kind int source_document_id FK }
```

## 공통 메타 컬럼 (모든 사실 테이블에 포함)
`source_ref`(snapshot_id 또는 document_id), `as_of_date`(기준일), `collected_at`(수집일), `unit`, `verification_status`, `created_by`, `updated_at`

`I_` 접두 테이블은 `internal` 스키마, 나머지는 `public_data` 스키마.
