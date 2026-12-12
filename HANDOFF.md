# HANDOFF.md — 현재 상태판

이 파일에는 **지금 열려 있는 일**만 적는다. 작업이 끝나면 해당 줄을 고치거나 지운다.
- 한 일, 바꾼 파일, 테스트 결과는 PR 설명에 적는다. 이 파일에 다시 적지 않는다.
- 태스크 상태는 [TASKS.md](TASKS.md)에 적는다.
- 지난 기록(~2026-12-12)은 [보관 파일](docs/archive/HANDOFF-2026-12.md)에 있다.

마지막 갱신: 2026-12-12, Claude (T1-18)

## 열린 PR

| PR | 내용 | 다음 행동 |
|---|---|---|
| [#13](https://github.com/fullpocketlwh/Riets-operation/pull/13) | T1-01 CI(웹 테스트·빌드, Python 테스트). 초안. 2026-12-12 첫 실행에서 두 검사 모두 통과 | Codex: `main` 최신으로 맞추고 리뷰 요청 상태로 바꾸기 → Claude 리뷰 |
| [#19](https://github.com/fullpocketlwh/Riets-operation/pull/19) | T1-10 필수 메타 4개를 `schema.py`에 추가 | Codex 리뷰 |

## 미해결 문제

- **Open API 응답 오류**(T0-03): 키 인증은 통과하지만 리츠·AMC 목록 모두 `resultCode 500 서비스 오류`가 온다. 포털 테스트 화면도 같아서 제공기관 쪽 문제로 확정했다. 근거: [FOLLOWUP](docs/research/FOLLOWUP.md).
- **Codex 클라우드의 OpenDART HTTP 502**: Claude 환경의 원인(허용 주소 누락, 키 49자)과 같은지 [미확인]. Codex 환경에도 `opendart.fss.or.kr` 허용과 40자 키가 필요하다. 설정 방법은 [README 실행 환경](README.md#실행-환경)에 있다.
- **증거 JSON 형식 불일치**: `structured.py`가 만드는 `homaesil-document.json`, `retail-document.json`은 T1-10 스키마를 거치지 않고 예전 `statement_scope`를 쓴다. 원문 PDF가 있는 환경에서 T1-12·T1-13 작업 때 맞춘다.

## 다음 작업

- Codex: PR #13 마무리, T0-28(OpenDART 보완 흐름 실행), T1-11, [README 실행 환경](README.md#실행-환경)의 Codex [미확인] 칸 채우기.
- Claude: PR #19 병합 후 T1-12·T1-13.

## Owner 결정·확인 필요

| 항목 | 내용 | 출처 |
|---|---|---|
| Open API 문의 | 공공데이터포털에서 국토교통부에 `resultCode 500` 오류 문의 | T0-03 |
| R3 | 리츠정보시스템 이용약관·자동수집 허용 확인 | T0-06 |
| 보안정책 | 내부데이터 보관·AI 도구 사용 정책 확인. M2 실데이터 전에 필요 | T0-10 |
| 저장소 공개 여부 | 팀 업무 내용이 들어가기 시작하면 비공개로 바꿀지 결정 | R14, T1-16 |
| 외부 글꼴 | Google Fonts를 계속 쓸지 결정 | T0-31, T1-15 |
| 리츠 상세 연락처 | 대표이사·전화·주소를 상세 화면에 계속 표시할지 결정 | T1-14 |
| `missing_reason` 코드 | 검토 전이라 일부러 비워 둔 값에 맞는 코드를 추가할지 결정(급하지 않음) | T1-10 |
| 병합된 브랜치 삭제 | 에이전트 환경에서는 GitHub가 브랜치 삭제를 막는다(HTTP 403, 2026-12-12). [브랜치 화면](https://github.com/fullpocketlwh/Riets-operation/branches)에서 휴지통 아이콘으로 지운다. 대상 17개: `codex/T1-01-ci`, `claude/sleepy-archimedes-pwmo01`, `claude/T1-18-ops-streamline`과 `main`을 뺀 나머지 전부(내용이 모두 `main`에 들어 있음) | T1-18 |
| GitHub 설정 | Settings → General에서 "Automatically delete head branches" 켜기. PR #13 병합 후 Settings → Branches에서 `main`에 "Require status checks to pass" 켜고 `Web tests and build`, `Python tests` 지정 | T1-18 |
