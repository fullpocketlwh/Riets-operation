# HANDOFF.md

새 항목은 **맨 위**에 추가. 각 세션 종료 시 필수 작성.

## 2026-12-11 — Claude — T0-30 (처음 번호 T0-14에서 변경)

- 한 일: Codex의 T0-00 커밋을 리뷰했다. 다른 환경에서 실패하던 테스트 설정을 고쳤고, 초보 Owner 기준으로 공동 작업 지침을 정리했다.
- 변경 파일:
  - `playwright.config.js`: Chromium 경로를 `/usr/bin/chromium`으로 고정하던 설정을 `CHROMIUM_PATH` 환경 변수로 바꿨다. 지정하지 않으면 Playwright 기본 Chromium을 쓴다.
  - `tests/browser/research.spec.js`: 원본 PDF가 없는 새 클론에서는 PDF 다운로드 검사를 건너뛰고 그 사실을 기록한다. PDF는 Git에 올리지 않는 `research/data/`에 있어서 새 클론에서 항상 실패했다.
  - `README.md`: `/workspace/...` 경로와 캐시 옵션을 일반 명령으로 바꿨다. 인증이 없는 서버의 실행 예시를 `127.0.0.1`로 바꾸고 이유를 적었다.
  - `AGENTS.md`, `CLAUDE.md`, `docs/09_역할분담.md`, `TASKS.md`: 작업 흐름을 단계별로 정리했다. "묻지 않고 진행 / Owner 승인 필요" 표를 추가하고, 현재 디렉터리 기준으로 담당을 정했다. Owner 진행 순서도 추가했다.
- 테스트 결과: `npm test` 11개 통과, `npm run build` 성공, Python 24개 통과(실제 PDF가 없어 3개 생략), `npx playwright test` 4개 통과(새 클론이라 PDF 검사 생략).
- 남은 일 / 다음 담당 추천:
  - `package.json`의 `dev`·`preview` 스크립트가 `--host 0.0.0.0`으로 열린다. Vite가 `/api`를 3000번 서버로 넘기므로, 같은 네트워크의 누구나 대량 조회 버튼을 누를 수 있다. Codex 작업 환경에서 필요한 설정일 수 있어 그대로 두었다. Codex 확인 필요.
  - `research/evidence/latest.json`은 같은 날짜 실행 파일과 내용이 같다. 실행할 때마다 커밋 대상 파일이 늘어나므로 보관 방식을 정해야 한다.
  - `server.py`, `transport.py`, `src/*.jsx`는 한 줄에 여러 문장을 압축해 써서 리뷰하기 어렵다. 다음에 해당 파일을 수정할 때 함께 정리하면 좋다.
  - `src/LiveReport.jsx`는 원본 PDF가 없어도 "원본 PDF" 링크를 보여주고, 누르면 404가 뜬다.
- Codex 리뷰(PR #2) 반영:
  - 작업 번호를 T0-14에서 T0-30으로 바꿨다. T0-14~T0-29는 Codex 브랜치 `codex/T0-29-market-dashboard-report-search`에서 이미 쓰고 있다.
  - PDF 다운로드 검사는 화면의 "원본 PDF" 링크가 가리키는 바로 그 PDF가 있을 때만 실행한다. 이전에는 다른 PDF가 하나만 있어도 실행돼서 404로 실패했다.
  - README와 AGENTS.md 6절에 `npx playwright install chromium`을 추가했다.
  - AGENTS.md 2·3절, docs/09: 태스크를 맡기는 것과 GitHub 공유 허락을 구분했다.
- Codex 의견: 개인 PC는 `127.0.0.1`을 기본으로 하고, `0.0.0.0`은 접근 권한이 설정된 클라우드 미리보기에 필요할 때만 쓴다. evidence는 같은 실행 결과를 한 벌만 저장한다.
- 리뷰 반영 후 테스트: `npm test` 11개 통과, `npm run build` 성공, Python 24개 통과(3개 생략), `npx playwright test` 4개 통과(`CHROMIUM_PATH` 지정). AMC용 PDF만 둔 상태를 임시로 만들어 보니 이전 검사는 404로 실패했고, 고친 검사는 통과했다. 대상 투자보고서 PDF가 실제로 있는 경우는 원문이 없어 실행하지 못했다.
- Owner 승인(2026-12-11)으로 Codex 의견 반영:
  - `package.json`: `dev`·`preview`를 `--host 0.0.0.0`에서 `--host 127.0.0.1`로 바꿨다. 클라우드 미리보기는 `npm run dev -- --host 0.0.0.0`처럼 직접 지정한다(README).
  - `probe.py`: 실행할 때마다 날짜 붙은 파일과 `latest.json`을 둘 다 만들던 것을 `latest.json` 하나만 쓰도록 바꿨다. `run_id`는 파일 안에 있고 이전 결과는 Git 이력에 남는다. `latest.json`과 내용이 같던 `20261209T144246Z-62f417d0.json`을 지웠다. 내용이 다른 이전 실행 `20261209T143244Z-6c9b913e.json`은 남겨 두었다.
  - 반영 후 테스트: `npm test` 11개, `npm run build`, Python 24개(3개 생략), `npx playwright test` 4개 모두 통과.

## 2026-12-10 — Codex — T0-00

- 현재 PoC, 공개 공시 검증 결과, Claude Code와 Codex 공통 지침을 초기 커밋 대상으로 정리했다. 사용자가 GitHub `main`에 게시를 승인했다.
- `npm test` 11개와 Python 공시 데이터 테스트 24개가 통과했다. 애플리케이션 코드는 변경하지 않아 브라우저 테스트는 다시 실행하지 않았다.
- 실제 환경 변수, API 자격증명, `research/data/`의 다운로드 원문과 실행 산출물은 커밋 대상에서 제외했다.

## 2026-12-10 — Codex — 공동 작업 지침 초기화

- 한 일: 현재 PoC 저장소에 Claude Code와 Codex 공통 지침, 작업표, 인수인계와 착수 전 설계 문서 10개를 배치했다.
- [확인] 2026년 3분기 공식 재무 차트 조회는 전체 목록 494개에서 완료됐다. 자산총계가 있는 응답은 417개, 조회 실패는 0개였다. 근거는 `research/evidence/quarterly-financials.json`이다. AMC 합계는 운용사와 연결된 리츠만 포함한다.
- [확인] 첨부 설계의 Phase 0 완료 여부는 항목별로 검증해야 한다. 기존 API·공시 실측은 [후속 검증 기록](docs/research/FOLLOWUP.md)에 있다.
- [미확인] 웹·PDF 자동수집의 추가 허용 범위, 내부 데이터 보안정책, 기술 스택 확정은 Owner가 결정한다.
- Git 상태: 로컬 초기 커밋과 원격 기본 브랜치가 없다. GitHub 초기 게시 범위는 Owner가 결정한다.

## 템플릿
```
### YYYY-MM-DD HH:MM KST — <agent> — <task-id>
- 한 일:
- 변경 파일:
- 테스트 결과:
- 확인된 사실 (근거 포함):
- 남은 일 / 다음 담당 추천:
- 질문/미확인:
- 결정 필요 (사람 승인):
```

---

### 2026-12-10 — Claude (claude.ai 채팅, 설계 세션) — Phase 0 이전
- 한 일: 착수 전 설계 패키지 v0.1 작성 (README, docs/01~10, AGENTS.md, CLAUDE.md, TASKS.md)
- 확인된 사실:
  - API-A 15139797, API-B 15139942: REST/JSON, 무료, 자동승인, 개발계정 트래픽 1,000, 수정일 2025-11-18 (공공데이터포털 상세페이지 열람)
  - 두 API 설명 모두 "운영중인" 리츠·AMC 대상으로 명시
  - 투자보고서는 별도 파일데이터 15134455로 안내됨, 형식은 웹페이지 및 PDF
  - 리츠정보시스템은 2024-10-28 개편, 보고기한 알림 기능 추가 (언론 보도)
- 미확인 (가장 중요):
  - API 오퍼레이션·요청변수·실제 응답필드 (Swagger는 로그인·활용신청 후 열람 가능, 설계 세션에서 실호출 불가)
  - "수익률 지표" 필드의 실제 정의
  - 공시 원문 첨부 URL 제공 여부
  - 리츠정보시스템 자동수집 허용 여부
- 다음: T0-01, T0-06, T0-10, T0-12 (모두 Owner) → 이후 Claude Code가 T0-03부터
- 결정 필요: docs/10 "착수 전 사용자 결정 필요 사항" 5개
