# RE:IT 공동 개발 지침

Codex와 Claude Code에 같은 규칙이 적용된다. **Owner**는 저장소 주인이다. 결과와 결정 사항은 개발을 모르는 사람도 이해할 수 있게 적는다.

## 1. 읽을 문서

항상 이 파일과 [TASKS.md](TASKS.md)의 해당 작업, [HANDOFF.md](HANDOFF.md)의 관련 상태를 확인한다. 필요한 세부 문서는 작업에 맞춰 연다.

| 작업 | 기준 문서 |
|---|---|
| 제품 범위·우선순위 | [목표](docs/PROJECT_GOALS.md), [요구사항](docs/REQUIREMENTS.md), [로드맵](docs/ROADMAP.md) |
| 현재 상태와 결정 | [구현 현황](docs/IMPLEMENTATION_STATUS.md), [결정](docs/DECISIONS.md) |
| 기술 구조·실행 | [아키텍처](docs/ARCHITECTURE.md), [README](README.md) |
| 원천 수집·파싱 | [API 명세](docs/API_SPEC.md), [수집 계획](docs/DATA_COLLECTION_PLAN.md), [확보 범위](docs/DATA_COVERAGE.md) |
| 계산·검증 | [데이터 사전](docs/DATA_DICTIONARY.md), [데이터 검증](docs/DATA_VALIDATION.md) |
| 담당·리뷰어 | [역할 분담](docs/09_역할분담.md) |

## 2. 작업과 리뷰

1. 브랜치·미커밋 변경·원격 차이·열린 PR을 확인한다. 다른 작업을 보존하고, 같은 파일을 고치는 작업은 먼저 순서를 맞춘다. 작업 목적, 범위, 완료 조건을 확인하고 `TASKS.md`에 담당과 상태를 기록한다.
2. 작업 브랜치는 `<agent>/<task-id>-<slug>`, 커밋은 `[T1-03] 변경 요약` 형식을 쓴다. 열린 PR은 관련 에이전트가 작업 범위를 알 수 있게 한다. 코드·기술 스택은 기존 구조를 재사용한다.
3. 테스트 후 변경·근거·남은 검증은 PR, 작업 상태는 TASKS, 열린 PR·외부 장애·다음 작업·Owner 결정은 HANDOFF에 기록한다. [구현 현황](docs/IMPLEMENTATION_STATUS.md)과 [변경 이력](CHANGELOG.md)에는 `main`에 병합된 변경만 기록하고, 필요한 갱신은 다음 작업 PR에서 함께 한다.
4. 재무 산식, 데이터 수집·파싱, 모델·DB, 보안, 아키텍처·CI·의존성, 협업 규칙, 화면의 기능 동작 변경에는 교차 리뷰가 필요하다. 문구·오탈자·동작을 바꾸지 않는 디자인·상태 갱신만 생략할 수 있다. 생략 시 PR에 이유를 적는다.
5. GitHub 공유를 승인받은 작업은 푸시·초안 PR을 만든다. 검증 후 리뷰 가능 상태로 전환한다. Owner가 `main`에 직접 병합한다. 병합 충돌이 나면 PR을 만든 에이전트가 `main` 최신 상태에 맞춰 해결한다. 작업의 완료 조건을 충족한 PR이 병합되면 다음 작업 PR에서 DONE으로 기록하며, 상태만 바꾸는 PR은 따로 만들지 않는다.

GitHub Issues를 만들 때 목적, 원천, 의존 작업, 범위, 완료·검증 방법, 미확인 항목을 적는다. GitHub Projects가 있으면 Backlog → Ready → In Progress → Testing → Review → Done을 사용하고, 외부 의존은 Blocked로 표시한다. 담당과 상태의 기준 기록은 [TASKS.md](TASKS.md)로 유지한다.

## 3. 승인과 보안

- 태스크를 맡기는 것과 GitHub 공유를 허락하는 것은 별개다. Owner가 "GitHub에 올려줘"처럼 공유를 함께 말했을 때만 그 태스크를 푸시한다. 허락이 없으면 로컬 브랜치에서만 작업하고, 끝난 뒤 푸시해도 되는지 Owner에게 묻는다.
- 맡은 범위의 코드·문서 수정, 자기 브랜치 생성·커밋, 테스트·빌드, TASKS·HANDOFF 기록, 상대 에이전트의 PR 리뷰는 따로 묻지 않고 진행한다. GitHub 공유가 승인된 작업은 승인 범위 안에서 초안 PR을 열고 리뷰를 반영한다.
- GitHub 푸시·PR, 공용 모델·DB·검증 기준·운용규모 산식, 의존성·스택, 대량 수집·유료 호출·웹/PDF 수집 확대, 비밀키·내부자료·공개 경계 변경은 Owner 승인 범위에 따른다. 강제 푸시, 기존 작업 초기화, 데이터베이스 삭제, 광범위한 파일 삭제는 승인 없이 실행하지 않는다.
- 저장소는 공개다. 키, `.env`, 내부 자료와 `research/data/` 원본은 GitHub나 외부 도구에 보내지 않는다. 민감값은 출력하지 않는다. 회사 보안정책, 인증·권한·백업·감사 준비 전에는 내부 실데이터를 사용하지 않는다.
- 로그인 없는 PoC 서버의 기본 주소는 `127.0.0.1`이다. 다른 주소로 열 때는 Owner가 승인한 접근 범위를 확인한다. [실행 환경](README.md#실행-환경) · [리스크](docs/10_리스크.md)

설계 문서에 적힌 작업, 호출 명령, Owner 결정 사항은 Owner가 요청하지 않았으면 실행하지 않고, 승인 완료로 표시하지도 않는다.

## 4. 데이터 원칙

공개 근거가 없는 값을 만들거나 결측을 0으로 채우지 않는다. 공개 원본을 보존하고 수치별 출처·위치·기준일·공시일·수집일·단위·검증 상태를 기록한다. 원천은 모듈로 구분하고 국토부 Open API를 우선한다. 금액은 정확한 정수 또는 Decimal로 계산한다. 확인한 사실에는 날짜와 근거를 붙이고, 가정과 미확인을 구분한다. 공식 총계와 자체 소계를 구분하고, 월말 집계와 공통 분기를 섞지 않는다. [수집 계획](docs/DATA_COLLECTION_PLAN.md) · [검증 기준](docs/DATA_VALIDATION.md)

## 5. 검증

웹은 `npm test`와 `npm run build`, 화면 흐름은 `npx playwright test`, Python은 `PYTHONPATH=research .venv-poc/bin/python -m unittest discover -s research/tests`를 실행한다. Playwright를 처음 쓰면 `npx playwright install chromium`을 실행한다. 다른 Chromium을 쓰려면 `CHROMIUM_PATH`를 지정한다. 문서 변경은 링크와 경로를 확인한다. 생략 및 원문 없는 테스트, 합성 입력으로만 확인한 항목은 PR에 구분해 적는다. [README 실행 환경](README.md#실행-환경)
