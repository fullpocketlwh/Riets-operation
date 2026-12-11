# TASKS.md

상태: TODO / IN_PROGRESS(agent) / REVIEW / DONE / BLOCKED(사유)
담당 제안은 docs/09 기준. 사람(Owner) 태스크는 에이전트가 수행할 수 없음.

아래 일정은 설계 패키지의 제안입니다. 현재 PoC 실측과 완료 범위는 [HANDOFF.md](HANDOFF.md)를 확인하세요.

## 저장소 초기화

| ID | 태스크 | 담당 | 상태 |
|---|---|---|---|
| T0-00 | 현재 PoC와 협업 지침을 GitHub에 공유할 기준 커밋으로 정리 | codex | DONE |

## Phase 0 — 검증 (게이트: P0 미확인 해소)
| ID | 태스크 | 담당 | 상태 | 의존 |
|---|---|---|---|---|
| T0-01 | 공공데이터포털 API-A(15139797), API-B(15139942) 활용신청 및 키 발급 | Owner | TODO | |
| T0-02 | Swagger 명세(오퍼레이션·요청변수·응답필드) 캡처 → docs/api_spec/ | Owner+claude | TODO | T0-01 |
| T0-03 | 전 오퍼레이션 전수 호출 스크립트, raw JSON 저장 | claude | TODO | T0-01 |
| T0-04 | 응답 프로파일링 리포트(NULL률, 코드값, 단위, 날짜형식) | claude | TODO | T0-03 |
| T0-05 | API-A↔B 리츠코드 조인율 측정 | claude | TODO | T0-03 |
| T0-06 | reits.molit.go.kr 이용약관·robots·자동수집 허용 확인 (필요 시 리츠심사부 문의) | Owner | TODO | |
| T0-07 | 투자보고서 확보 경로(A/B/C) 확인, 샘플 60건 수동 다운로드 | Owner+claude | TODO | T0-06 |
| T0-08 | 투자보고서 파싱 실험 및 정확도 측정 리포트 | claude | TODO | T0-07 |
| T0-09 | 트래픽 산정(일 호출 필요량) → 운영계정 증설 필요 여부 | codex | TODO | T0-04 |
| T0-10 | 내부데이터 보관·AI 도구 사용 보안정책 확인 | Owner | TODO | |
| T0-11 | 공시·보고기한 법령 조문 목록화 (부동산투자회사법·시행령·관련 고시) | claude + 컴플라이언스 검토 | TODO | |
| T0-12 | 기술 스택 확정 (docs/04 제안 승인) | Owner | TODO | |
| T0-13 | docs/01·02·06 [미확인] 항목 갱신 | claude | TODO | T0-04,T0-08 |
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
| T0-28 | 리츠 목록 우선 배치와 OpenDART 자산총계 보완 | codex | BLOCKED(OpenDART 실응답 검증) | T0-27 |
| T0-29 | 전체 시장 대시보드·투자보고서 검색·AMC 목록 스크롤 | codex | DONE | T0-28 |
| T0-31 | Hallmark로 화면 디자인 전면 개편 (Codex T0-29 화면 기준) | claude | REVIEW | T0-29 |

## Phase 1 — 기반
| ID | 태스크 | 담당 | 상태 | 의존 |
|---|---|---|---|---|
| T1-01 | 저장소 골격, pre-commit(ruff/mypy), CI | codex | TODO | T0-12 |
| T1-02 | Docker Compose (postgres, api, worker) | codex | TODO | T1-01 |
| T1-03 | 메타 테이블(data_source, api_snapshot, source_document) 마이그레이션 | codex | TODO | T1-01 |
| T1-04 | API-A 수집기 (페이징·재시도·속도제한) | claude | TODO | T0-02,T1-03 |
| T1-05 | API-B 수집기 | claude | TODO | T0-02,T1-03 |
| T1-06 | 수집·형식·참조 검증기 (C-*, F-*, R-*) | codex | TODO | T1-03 |
| T1-07 | 마스터 로더 + SCD2 이력 | codex | TODO | T1-06 |
| T1-08 | 일배치 스케줄 + 실패 알림 | codex | TODO | T1-07 |

## Phase 2 이후
docs/08_로드맵.md 참조. Phase 1 완료 시 세부 태스크로 분해한다.
