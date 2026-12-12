# 공식 API 명세와 실측

명세에 나온 응답 필드와 인증된 호출 결과를 따로 기록한다. 소량 실측에서 인증, 페이지 방식, 고유 ID, 과거 조회, 단위, 갱신주기, 호출 한도, 결측·중복을 확인한다. 호출 날짜·환경·HTTP 상태·본문 결과 코드와 표본 범위를 남기고 키는 기록하지 않는다.

| 원천 | 확인한 기능 | 실측 상태 |
|---|---|---|
| 국토부 리츠정보 [15139797](https://www.data.go.kr/data/15139797/openapi.do) | 리츠 목록, 투자대상, 공시, 공모 | 리츠 목록에서 Codex Cloud는 HTTP 400·코드 10, Claude Cloud와 포털 테스트는 본문 코드 500·빈 목록을 확인했다. |
| 국토부 AMC [15139942](https://www.data.go.kr/data/15139942/openapi.do) | AMC 목록, 수탁, 공시, 공모 | AMC 목록에서 Codex Cloud는 HTTP 400·코드 10, Claude Cloud는 HTTP 200·본문 코드 500·빈 목록을 확인했다. |
| 금융감독원 [OpenDART](https://opendart.fss.or.kr/) | 법인코드 및 재무 주요계정 보완 조회 | Claude Cloud에서 롯데리츠 2026-09-30 별도 자산총계 1건을 확인했다. Codex Cloud는 502가 재현됐다. 앱의 보완 작업을 끝까지 완료한 검증은 남아 있다. |

확인일 2026-12-12. OpenDART 보고서 종류는 각 리츠의 사업연도를 따르므로 달력 분기와 일대일로 대응하지 않는다. 롯데리츠 9월 말 자료는 실제 API에서 반기보고서로 조회됐다. 파일·계정·법인과 재무 기준일을 다시 맞춘다. 국토부 목록의 `assetsTotalAmount`는 명세에 날짜가 없으므로 과거 월별 통계에 그대로 사용하지 않는다.

[리츠 기능·요청변수](research/reits_api_docs.operations.json) · [AMC 기능·요청변수](research/amc_api_docs.operations.json) · [원본 Swagger 안내](01_API_분석.md) · [실측 기록](research/FOLLOWUP.md) · [키와 실행 환경](../README.md#실행-환경)
