# HANDOFF.md — 현재 상태판

이 파일에는 **지금 열려 있는 일**만 적는다. 작업이 끝나면 해당 줄을 고치거나 지운다.
- 한 일, 바꾼 파일, 테스트 결과는 PR 설명에 적는다. 이 파일에 다시 적지 않는다.
- 태스크 상태는 [TASKS.md](TASKS.md)에 적는다.
- 지난 기록(~2026-12-12)은 [보관 파일](docs/archive/HANDOFF-2026-12.md)에 있다.

마지막 갱신 2026-12-12 · Codex (T1-11)

## 열린 PR

| PR | 내용 | 다음 행동 |
|---|---|---|
| [#21](https://github.com/fullpocketlwh/Riets-operation/pull/21) | 공시 안건 이벤트 구조와 기존 표본 적용 | Claude 수정 검토 및 의사록 대조 |
| [#24](https://github.com/fullpocketlwh/Riets-operation/pull/24) | 재무·마감일 참고 안내 | Owner 검토 |
| [#25](https://github.com/fullpocketlwh/Riets-operation/pull/25) | 한국은행 ECOS 시장금리 | Claude 수정 검토 |
| [#26](https://github.com/fullpocketlwh/Riets-operation/pull/26) | AMC 자산 합계 검증과 공식 운용규모 구분 | 초안 · Claude 교차 리뷰 |

`main`은 보호 규칙이 켜져 있다(2026-12-12): `Web tests and build`, `Python tests`가 통과해야 병합할 수 있고, `main` 삭제·강제 푸시는 막힌다.

## 미해결 문제

- **Open API 응답 오류**(T0-03): 포털과 Claude 환경에서는 `resultCode 500 서비스 오류`를 확인했다. Codex Cloud에서 2026-12-12 목록을 각 1건 재조회한 결과는 둘 다 HTTP 400·코드 10이었다. 정상 목록은 미확보다. [이전 확인 기록](docs/research/FOLLOWUP.md).
- **Codex 클라우드의 OpenDART HTTP 502**: Codex는 공용 인터넷 허용과 시크릿 연결을 확인했고, `502` 원인과 실제 키 유효성은 [미확인]이다(2026-12-12). Codex에서는 키 없는 요청도 `502`였으므로 키 길이만으로는 이 오류를 설명할 수 없다. 키 전달 방식 차이는 [README 실행 환경](README.md#실행-환경)에 있다.
- **증거 JSON 형식 불일치**: `structured.py`가 만드는 `homaesil-document.json`, `retail-document.json`은 T1-10 스키마를 거치지 않고 예전 `statement_scope`를 쓴다. 원문 PDF가 있는 환경에서 T1-12·T1-13 작업 때 맞춘다.

- **월별 시장·AMC 통계 자료 확대** (T1-19 후속): 전월 기준 최근 36개월 조회 화면은 구현했다. 공시일과 원문이 연결된 자산은 현재 공개 보고서 표본 2개로, 전체 월별 이력 확보가 남아 있다. 시장·AMC·섹터는 월말 공시를 기본으로 표시하고 분기 자료는 별도 참고로 표시한다. 조회월 당시의 리츠 목록과 AMC 소속 이력도 확보해야 한다.

## 다음 작업

- Codex: 리츠정보시스템 API 우선 확인 및 T1-11. OpenDART 보완은 후순위로 보류.
- Claude: T1-12·T1-13.

## Owner 결정·확인 필요

| 항목 | 내용 | 출처 |
|---|---|---|
| Open API 문의 | 공공데이터포털에서 국토교통부에 `resultCode 500` 오류 문의 | T0-03 |
| 분기 기준 참고 | 시장·AMC·섹터에서 월말 공시 집계 아래에 분기 값을 따로 표시한다. | [Owner 결정 2026-12-12](https://github.com/fullpocketlwh/Riets-operation/pull/22#issuecomment-7649626574) |
| R3 | 리츠정보시스템 이용약관·자동수집 허용 확인 | T0-06 |
| 보안정책 | 내부데이터 보관·AI 도구 사용 정책 확인. M2 실데이터 전에 필요 | T0-10 |
| 저장소 공개 여부 | 팀 업무 내용이 들어가기 시작하면 비공개로 바꿀지 결정 | R14, T1-16 |
| 외부 글꼴 | Google Fonts를 계속 쓸지 결정 | T0-31, T1-15 |
| 리츠 상세 연락처 | 대표이사·전화·주소를 상세 화면에 계속 표시할지 결정 | T1-14 |
| `missing_reason` 코드 | 검토 전이라 일부러 비워 둔 값에 맞는 코드를 추가할지 결정(급하지 않음) | T1-10 |
