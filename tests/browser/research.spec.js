import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
// Uses the actual backend report, not synthetic source records.
test('official source results are served and no unsupported financial data is presented',async({page})=>{
 await page.goto('http://127.0.0.1:3000/');
 await expect(page.getByRole('heading',{name:'공시 데이터'})).toBeVisible();
 const response=await page.request.get('http://127.0.0.1:3000/api/research/status');
 expect(response.ok()).toBeTruthy();const report=await response.json();
 expect(report.sources).toHaveLength(8);
 await expect(page.getByRole('heading',{name:'실제 데이터 검증 현황'})).toBeHidden();
 await page.getByText('데이터 출처와 수집 점검',{exact:true}).click();
 if (report.official_api_sample) {
  const panel = page.getByRole('region', {name:'공공데이터포털 API'});
  for (const service of report.official_api_sample.services) {
   const row = panel.getByRole('heading', {name: new RegExp(service.name)});
   await expect(row).toContainText(service.status === 'VERIFIED' ? '응답 확인' : '요청 실패');
   if (service.result_code) await expect(panel.getByText(`제공기관 코드 ${service.result_code}`, {exact:false}).first()).toBeVisible();
  }
 }
 await expect(page.locator('.source-panel .source-item')).toHaveCount(3);
 await page.getByRole('button',{name:'수시공시',exact:true}).click();
 await expect(page.locator('.source-panel .source-item')).toHaveCount(1);
 await expect(page.locator('.source-panel .source-item a')).toHaveAttribute('href','https://reits.molit.go.kr/pub/reits/pblntf/cmpny/pblntfCmpnySearch?pmn=36');
 await expect(page.locator('.capability')).toHaveCount(5);
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 const forbidden=await page.request.post('http://127.0.0.1:3000/api/research/probe',{headers:{Origin:'https://untrusted.invalid'}});expect(forbidden.status()).toBe(403);
 const notExposed=await page.request.get('http://127.0.0.1:3000/.env');expect(notExposed.status()).toBe(404);
 const notExposedSource=await page.request.get('http://127.0.0.1:3000/research/reit_poc/server.py');expect(notExposedSource.status()).toBe(404);
});

test('공식 투자보고서의 다음 페이지에서 이전 회기를 조회한다', async ({page}) => {
  const catalog = JSON.parse(readFileSync(new URL('../../research/evidence/public-catalog.json', import.meta.url)));
  const report = JSON.parse(readFileSync(new URL('../../research/evidence/retail-document.json', import.meta.url)));
  await page.route('**/api/research/status', route => route.fulfill({json: {
    public_catalog: catalog, investment_reports: {697: report}, documents: [report.document],
  }}));
  const sourceUrl = 'https://reits.molit.go.kr/pub/reits/pblntf/invtReprt/pblntfInvtReprtSearch?pmn=38&no=697';
  // The first record on each page was verified against the public report listing for REIT 697.
  await page.route('**/api/research/reits/697/reports?page=*', route => {
    const first = new URL(route.request().url()).searchParams.get('page') === '1';
    const records = first ? [{listYear: '2026', endMt: '09', psacntNo: '17기', quNo: '1분기', reprtNo: '25401'}]
      : [{listYear: '2024', endMt: '03', psacntNo: '12기', quNo: '1분기'}];
    return route.fulfill({json: {records, total: 34, source_url: sourceUrl}});
  });
  await page.route('**/api/research/reits/1193/reports?page=1', route => route.fulfill({json: {
    records: [], total: 0, source_url: sourceUrl.replace('697', '1193'),
  }}));
  await page.goto('/');
  await page.getByRole('button', {name: '리츠 세부정보', exact: true}).click();
  await page.getByRole('tab', {name: '투자보고서', exact: true}).click();
  const tab = page.getByRole('tabpanel', {name: '투자보고서'});
  const search = tab.getByRole('searchbox', {name: '리츠명 검색'});
  await search.fill('용인아산리테일');
  await expect(tab.getByText('리츠 검색 결과 1개', {exact: true})).toBeVisible();
  await expect(tab.getByRole('combobox', {name: '조회할 리츠'})).toHaveValue('697');
  await expect(tab.getByRole('row', {name: /17기/})).toBeVisible();
  await tab.getByRole('button', {name: '보고서 요약 보기'}).click();
  await expect(tab.getByRole('region', {name: '투자보고서 재무구조'})).toContainText('130,347,677');
  await expect(tab.getByRole('link', {name: 'PDF 원문', exact: true})).toHaveAttribute('href', /45db713065.*\.pdf$/);
  await tab.getByRole('button', {name: '다음', exact: true}).click();
  await expect(tab.getByRole('row', {name: /12기/})).toBeVisible();
  await expect(tab.getByRole('row', {name: /17기/})).toHaveCount(0);
  await expect(tab.getByRole('link', {name: '리츠정보시스템 원문'})).toHaveAttribute('href', sourceUrl);
  await expect(tab.getByRole('region', {name: '투자보고서 재무구조'})).toHaveCount(0);
  await search.fill('1193');
  await expect(tab.getByText(/투자보고서가 조회되지 않았습니다/)).toBeVisible();
  await expect(tab.getByRole('table')).toHaveCount(0);
});

test('한 리츠의 이사회·주주총회·투자보고서 공시를 유형별로 볼 수 있다', async ({page}) => {
  const catalog = JSON.parse(readFileSync(new URL('../../research/evidence/public-catalog.json', import.meta.url)));
  await page.route('**/api/research/status', route => route.fulfill({json: {public_catalog: catalog}}));
  const base = 'https://reits.molit.go.kr/pub/reits/pblntf';
  const notice = (number, date, code, title) => ({pblntfDe: date, matterCode: code, matterNm: title,
    notice_url: `${base}/cmpny/pblntfCmpnySearch?pmn=36&no=${number}`});
  const board = notice(105655, '2026-08-26', 'RT02100010', '이사회의사록 6차');
  const priorBoard = notice(95254, '2025-03-17', 'RT02100010', '이사회의사록 3차');
  const shareholders = notice(105823, '2026-09-10', 'RT02100017', '주주총회 결의내용 및 의사록 정기 16기');
  await page.route('**/api/research/reits/697/disclosures?*', route => {
    const params = new URL(route.request().url()).searchParams;
    const type = params.get('type');
    const records = type === 'board' ? [params.get('page') === '2' ? priorBoard : board]
      : type === 'shareholders' ? [shareholders] : [shareholders, board];
    return route.fulfill({json: {records, total: type === 'board' ? 77 : 45, source_url: `${base}/cmpny/pblntfCmpnySearch?pmn=36`}});
  });
  await page.route('**/api/research/reits/697/reports?page=1', route => route.fulfill({json: {
    records: [{listYear: '2026', endMt: '09', psacntNo: '17기', quNo: '1분기'}], total: 34,
    source_url: `${base}/invtReprt/pblntfInvtReprtSearch?pmn=38&no=697`,
  }}));
  await page.goto('/');
  await page.getByRole('button', {name: '리츠 세부정보', exact: true}).click();
  await page.getByRole('tab', {name: '공시사항', exact: true}).click();
  const tab = page.getByRole('tabpanel', {name: '공시사항'});
  await tab.getByRole('button', {name: '케이비용인아산리테일', exact: true}).click();
  await expect(tab.getByRole('row', {name: /주주총회 결의내용/})).toBeVisible();
  const filters = tab.getByRole('group', {name: '공시 유형'});
  await filters.getByRole('button', {name: '이사회'}).click();
  await expect(tab.getByRole('link', {name: /이사회의사록 6차 원문/})).toHaveAttribute('href', board.notice_url);
  await tab.getByRole('button', {name: '다음'}).click();
  await expect(tab.getByRole('row', {name: /2025-03-17/})).toBeVisible();
  await filters.getByRole('button', {name: '주주총회'}).click();
  await expect(tab.getByRole('row', {name: /2026-09-10/})).toBeVisible();
  await expect(tab.getByRole('row', {name: /이사회의사록/})).toHaveCount(0);
  await filters.getByRole('button', {name: '투자보고서'}).click();
  await expect(tab.getByRole('table', {name: '리츠 투자보고서 목록'})).toContainText('17기');
});
test('상세 화면에서 실제 투자보고서와 PDF 원문을 열 수 있다', async ({page}) => {
  await page.route('**/api/research/reits/*/companies', route => route.fulfill({json: {}}));
  await page.goto('/');
  await page.getByRole('button', {name: '리츠 세부정보', exact: true}).click();
  const picker = page.getByRole('combobox', {name: '조회할 리츠'});
  await picker.selectOption('697');
  const structure = page.getByRole('region', {name: '투자보고서 재무구조'});
  await expect(page.getByRole('region', {name: '공식 분기 재무'})).toContainText('126,226,017,312');
  await structure.getByText(/차입 조건 보기/).click();
  await expect(structure.getByRole('table', {name: '차입처별 금융조건'}).locator('tbody tr')).toHaveCount(7);

  const pdfLink = structure.getByRole('link', {name: '원본 투자보고서 PDF'});
  if (await pdfLink.count()) {
    const href = await pdfLink.getAttribute('href');
    const response = await page.request.get(new URL(href, 'http://127.0.0.1:3000').href);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('application/pdf');
    expect((await response.body()).subarray(0, 5).toString()).toBe('%PDF-');
  } else {
    test.info().annotations.push({type: 'skipped-check', description: '이 투자보고서 원본 PDF 없음'});
  }
  await picker.selectOption('1193');
  await expect(structure.getByRole('table')).toHaveCount(0);
});

test('공시 재무에 기준일과 출처를 표시하고 리츠를 바꾸면 이전 수치를 지운다', async ({page}) => {
  const readEvidence = name => JSON.parse(readFileSync(new URL(`../../research/evidence/${name}.json`, import.meta.url)));
  const catalog = readEvidence('public-catalog');
  const financials = readEvidence('quarterly-financials');
  const report = readEvidence('retail-document');
  // Reproduce a lookup failure using an official REIT ID, with no simulated financial amounts.
  financials.records[1193] = {queryFailed: true};
  await page.route('**/api/research/status', route => route.fulfill({json: {
    public_catalog: catalog, quarterly_financials: financials, retail_sample: report,
  }}));
  const previous = {asof: '2026-06-30', publishedAt: '2026-09-23'};
  for (const [account, field] of [['total_assets', 'assetsSum'], ['total_liabilities', 'debtSum'], ['total_equity', 'caplSum']]) {
    previous[field] = report.structured.financial_facts.find(fact => fact.standard_account === account).previous_value;
  }
  await page.route('**/api/research/reits/697/financial-history', route => route.fulfill({json: {
    records: [previous, {...financials.records[697], publishedAt: '2026-10-29',
      noticeUrl: 'https://reits.molit.go.kr/pub/reits/pblntf/cmpny/pblntfCmpnySearch?pmn=36&no=106343',
      ernSum: '2144496002', profitSum: '1424899971', reportIncome: {
        values: {netIncome: '130347677', interestCosts: '1295908140'},
        periodStart: '2026-07-01', publishedAt: '2026-10-29', page: 31, sourceUrl: report.document.source_page,
      }}],
  }}));
  await page.route('**/api/research/reits/1193/financial-history', route => route.fulfill({status: 502, json: {}}));
  await page.goto('/');
  await page.getByRole('button', {name: '리츠 세부정보', exact: true}).click();
  await page.getByRole('tab', {name: '재무', exact: true}).click();
  const picker = page.getByRole('combobox', {name: '조회할 리츠'});
  await page.getByRole('tabpanel', {name: '재무'}).getByRole('button', {name: '케이비용인아산리테일', exact: true}).click();
  const panel = page.getByRole('region', {name: '월별 최근 재무'});
  await expect(panel).toContainText('재무 기준일 2026-09-30');
  await expect(panel).toContainText('126,226,017,312');
  await expect(panel).toContainText('95,205,401,720');
  await expect(panel).toContainText('31,020,615,592');
  await expect(panel.getByRole('link', {name: '2026-10-29'})).toHaveAttribute('href', /no=106343$/);
  const history = page.getByRole('region', {name: '공시 재무 흐름'});
  await expect(history.getByRole('table').getByRole('row', {name: /2026-06-30/})).toContainText('127,757,150,472');
  await history.getByRole('button', {name: '부채총계'}).click();
  await expect(history.getByRole('listitem').first()).toContainText('964.91');
  await history.getByLabel('조회 월').fill('2026-09');
  await expect(panel).toContainText('재무 기준일 2026-06-30');
  await expect(history.getByRole('table').getByRole('row', {name: /2026-09-30/})).toHaveCount(0);
  await history.getByLabel('조회 월').fill('2026-10');
  await history.getByRole('button', {name: '손익계산서'}).click();
  const income = history.getByRole('table', {name: '기준일별 손익계산서 (원)'});
  await expect(income.getByRole('row', {name: /2026-09-30/})).toContainText('130,347,677');
  await expect(income.getByRole('row', {name: /2026-09-30/})).toContainText('1,295,908,140');
  await history.getByRole('button', {name: '당기순이익'}).click();
  await expect(history.getByRole('listitem').last()).toContainText('1.3');
  const structure = page.getByRole('region', {name: '투자보고서 재무구조'});
  await expect(structure.getByText('130,347,677원')).toBeVisible();
  await structure.getByText('세부 계정 보기').click();
  await expect(structure.getByRole('row', {name: /유동성장기차입금/})).toContainText('68,800,000,000');
  await expect(structure.getByRole('row', {name: /당기순이익/})).toContainText('130,347,677');
  await structure.getByText('차입 조건 보기 · 7건').click();
  const loans = structure.getByRole('table', {name: '차입처별 금융조건'});
  await expect(loans.locator('tbody tr')).toHaveCount(7);
  await expect(loans.getByRole('columnheader', {name: '공시 All-in 금리'})).toBeVisible();
  const woori = loans.getByRole('row', {name: /우리은행/});
  await expect(woori).toContainText('2026-07-23');
  await expect(woori).toContainText('2027-07-23');
  await expect(woori).toContainText('3.2%p');
  await expect(woori.getByRole('cell', {name: '6.11%', exact: true})).toHaveCount(2);
  await expect(structure.getByRole('link', {name: '공식 투자보고서 목록'})).toHaveAttribute('href', report.document.source_page);
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page.getByRole('searchbox', {name: '리츠명 검색'}).fill('1193');
  await picker.selectOption('1193');
  await expect(panel).toHaveCount(0);
  await expect(history.getByRole('link')).toHaveAttribute('href', /no=1193&type=N$/);
  await expect(history.getByRole('status')).toContainText('재무 시계열을 불러오지 못했습니다.');
  await expect(history.getByRole('table')).toHaveCount(0);
  await expect(structure.getByRole('table')).toHaveCount(0);
  await expect(structure.getByRole('link')).toHaveAttribute('href', /no=1193$/);
});

test('호매실 투자보고서에서 분기 손익과 공시된 상환 구간을 표시한다', async ({page}) => {
  await page.route('**/api/research/reits/141/financial-history', route => route.fulfill({json: {records: []}}));
  await page.goto('/');
  await page.getByRole('button', {name: '리츠 세부정보', exact: true}).click();
  await page.getByRole('tab', {name: '재무', exact: true}).click();
  await page.getByRole('combobox', {name: '조회할 리츠'}).selectOption('141');
  const structure = page.getByRole('region', {name: '투자보고서 재무구조'});
  await expect(structure.getByRole('link', {name: '2025-12-17'})).toHaveAttribute('href', /no=102515$/);
  await expect(structure).toContainText('2025-07-01 ~ 2025-09-30');
  await expect(structure).toContainText('-1,018,324,793원');
  await expect(structure).toContainText('1,184,765,672원');
  await structure.getByText('차입 조건 보기 · 3건').click();
  const loans = structure.getByRole('table', {name: '차입처별 금융조건'});
  const senior = loans.getByRole('row', {name: /삼성화재/});
  await expect(senior).toContainText('64,300');
  await expect(senior).toContainText('10.6년');
  await expect(senior).toContainText('1년 초과~3년 이하');
  await expect(senior).toContainText('PF 보증서');
  await expect(loans.getByRole('row', {name: /주택도시기금/})).toHaveCount(2);
});

test('공시 필터와 현재 페이지를 엑셀로 내려받는다', async ({page}) => {
  const catalog = JSON.parse(readFileSync(new URL('../../research/evidence/public-catalog.json', import.meta.url)));
  await page.route('**/api/research/status', route => route.fulfill({json: {public_catalog: catalog}}));
  await page.route('**/api/research/reits/697/disclosures?*', route => route.fulfill({json: {
    records: [{matterCode: 'RT02100010', matterNm: '이사회 결의', pblntfDe: '2026-09-10',
      notice_url: 'https://reits.molit.go.kr/pub/reits/pblntf/cmpny/pblntfCmpnySearch?pmn=36&no=106343'}],
    total: 12,
  }}));
  await page.goto('/');
  await page.getByRole('combobox', {name: '대표 자산유형'}).selectOption('리테일');
  const catalogDownload = page.waitForEvent('download');
  await page.getByRole('button', {name: '검색 결과 엑셀 다운로드'}).click();
  expect((await catalogDownload).suggestedFilename()).toMatch(/^리츠-목록-.*\.xlsx$/);

  await page.getByRole('button', {name: '리츠 세부정보', exact: true}).click();
  await page.getByRole('tab', {name: '공시사항', exact: true}).click();
  await page.getByRole('combobox', {name: '조회할 리츠'}).selectOption('697');
  await page.getByRole('button', {name: '이사회', exact: true}).click();
  await page.getByRole('navigation', {name: '수시공시 목록 페이지'}).getByRole('button', {name: '다음'}).click();
  const noticesDownload = page.waitForEvent('download');
  await page.getByRole('button', {name: '이 페이지 엑셀 다운로드'}).click();
  expect((await noticesDownload).suggestedFilename()).toMatch(/^이사회-697-2페이지-.*\.xlsx$/);
});

test('리츠 목록에서 인가연도, AMC, 자산 규모를 함께 적용한다', async ({page}) => {
  const evidence = name => JSON.parse(readFileSync(new URL('../../research/evidence/' + name + '.json', import.meta.url)));
  await page.route('**/api/research/status', route => route.fulfill({json: {
    public_catalog: evidence('public-catalog'),
    quarterly_financials: evidence('quarterly-financials'),
  }}));
  await page.route('**/api/research/reits/697/companies', route => route.fulfill({json: {}}));
  await page.goto('/');
  const panel = page.getByRole('tabpanel', {name: '리츠 목록'});
  await panel.getByRole('combobox', {name: '대표 자산유형'}).selectOption('리테일');
  await panel.getByRole('combobox', {name: '인가연도'}).selectOption('2018');
  await panel.getByRole('combobox', {name: 'AMC', exact: true}).selectOption('KB부동산신탁(주)');
  const scale = panel.getByRole('combobox', {name: '운용자산 규모'});
  await scale.selectOption('1,000억 ~ 5,000억 원 미만');
  const table = panel.getByRole('table');
  const row = table.getByRole('row', {name: /케이비용인아산리테일/});
  await expect(table.getByRole('columnheader', {name: '자산총계 (억 원)'})).toHaveCSS('text-align', 'right');
  await expect(row.getByRole('cell', {name: '1,262.26'})).toHaveCSS('text-align', 'right');
  await expect(row).toContainText('2026-09-30');
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await row.getByRole('button').click();
  const detail = page.getByRole('tabpanel', {name: '개요'});
  const basic = detail.getByRole('region', {name: '선택한 리츠 기본정보'});
  const financials = detail.getByRole('region', {name: '공식 분기 재무'});
  await expect(basic).toBeVisible();
  await expect(financials).toBeVisible();
  await expect(table).toHaveCount(0);
  expect((await basic.boundingBox()).y).toBeLessThan((await financials.boundingBox()).y);
  await page.getByRole('button', {name: '리츠 시장정보 (공시 기준)', exact: true}).click();
  await panel.getByRole('searchbox', {name: '리츠명 검색'}).fill('697');
  await scale.selectOption('자산 미확인');
  await expect(row).toHaveCount(0);
  await expect(panel.getByRole('button', {name: '검색 결과 엑셀 다운로드'})).toBeDisabled();
  await panel.getByRole('button', {name: '초기화', exact: true}).click();
  await expect(panel.getByRole('combobox', {name: '인가연도'})).toHaveValue('');
  await expect(panel.getByRole('combobox', {name: 'AMC', exact: true})).toHaveValue('');
  await page.setViewportSize({width: 390, height: 844});
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('OpenDART의 보완 자산은 출처를 표시하며 리츠정보시스템 값을 우선한다', async ({page}) => {
  // Synthetic supplement: verifies behavior without a paid, keyed or live query.
  const evidence = name => JSON.parse(readFileSync(new URL('../../research/evidence/' + name + '.json', import.meta.url)));
  const catalog = evidence('public-catalog');
  const quarter = evidence('quarterly-financials');
  delete quarter.records[1193];
  const dart = {start: quarter.start, end: quarter.end, configured: true, records: {}};
  const source = 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261111000001';
  await page.route('**/api/research/status', route => route.fulfill({json: {
    public_catalog: catalog, quarterly_financials: quarter, dart_assets: dart,
  }}));
  await page.route('**/api/research/dart-assets', route => {
    expect(route.request().method()).toBe('POST');
    const supplement = {status: 'VERIFIED', asof: '2026-09-30', assetsSum: '110000000000', sourceUrl: source};
    dart.records = {'1193': supplement, '697': supplement};
    dart.checked_at = '2026-12-11';
    return route.fulfill({status: 202, json: {running: true}});
  });
  await page.goto('/');
  const panel = page.getByRole('tabpanel', {name: '리츠 목록'});
  await panel.getByRole('button', {name: 'OpenDART 보완 조회'}).click();
  const search = panel.getByRole('searchbox', {name: '리츠명 검색'});
  await search.fill('1193');
  const row = panel.getByRole('table').getByRole('row', {name: /계룡케이비고양/});
  await expect(row).toContainText('1,100');
  await expect(row.getByRole('link', {name: /OpenDART/})).toHaveAttribute('href', source);
  await search.fill('697');
  const official = panel.getByRole('table').getByRole('row', {name: /케이비용인아산리테일/});
  await expect(official).toContainText('1,262.26');
  await expect(official.getByRole('link', {name: '리츠정보시스템'})).toBeVisible();
});

test('한국은행 시장금리를 기준일·변화폭·출처와 함께 보여 준다', async ({page}) => {
 const rates = JSON.parse(readFileSync(new URL('../../research/evidence/market-rates.json', import.meta.url)));
 await page.route('**/api/research/status', route => route.fulfill({json: {market_rates: rates}}));
 await page.goto('/');
 const panel = page.getByRole('region', {name: '시장금리 (일별)'});
 for (const series of rates.series) {
  const latest = series.observations.at(-1);
  await expect(panel.getByRole('row', {name: new RegExp(series.name.replace(/[()]/g, '\\$&'))})).toContainText(latest.value);
 }
 await expect(panel.getByRole('link', {name: /한국은행 ECOS/})).toHaveAttribute('href', 'https://ecos.bok.or.kr/');
 if (rates.key_type === 'sample') {
  await expect(panel).toContainText('시험용 인증키');
  await expect(panel.getByRole('row', {name: /CD\(91일\)/})).toContainText('미확인');
 }
 await page.setViewportSize({width: 390, height: 844});
 expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('안건별 기록에 이벤트 유형과 결의 단계를 표시하고 실행으로 처리하지 않는다', async ({page}) => {
 const evidence = name => JSON.parse(readFileSync(new URL(`../../research/evidence/${name}.json`, import.meta.url)));
 const snapshot = evidence('public-snapshot');
 const events = evidence('disclosure-events').events;
 await page.route('**/api/research/status', route => route.fulfill({json: {public_snapshot: snapshot, disclosure_events: events.slice(0, 3)}}));
 await page.goto('/');
 await page.getByText('데이터 출처와 수집 점검', {exact: true}).click();
 await page.getByRole('button', {name: /안건별 기록/}).click();
 const row = title => page.getByRole('row').filter({hasText: title});
 await expect(row(snapshot.events[1].agenda_title)).toContainText('배당 · 결의됨 · 실행 여부 미확인 · 공식 상세 응답 기준 · 의사록 원문 미대조');
 await expect(row(snapshot.events[0].agenda_title)).toContainText('기타 · 결의됨 · 실행 여부 미확인');
 // An agenda item without a structured event keeps the unconfirmed label.
 await expect(row(snapshot.events[3].agenda_title)).toContainText('이벤트 구조화 전 · 거래 실행 여부 미확인');
});

test('시장 전체 목록에서 공시된 리츠 세부정보를 연다', async ({page}) => {
  const evidence = name => JSON.parse(readFileSync(new URL(`../../research/evidence/${name}.json`, import.meta.url)));
  const catalog = evidence('public-catalog');
  const report = evidence('retail-document');
  const homeReport = evidence('homaesil-document');
  await page.route('**/api/research/status', route => route.fulfill({json: {
    public_catalog: catalog, quarterly_financials: evidence('quarterly-financials'),
    investment_reports: {697: report, 141: homeReport}, documents: [report.document, homeReport.document],
  }}));
  await page.route('**/api/research/reits/*/companies', route => route.fulfill({json: {}}));
  await page.goto('/');
  const dashboard = page.getByRole('region', {name: '전체 리츠 시장 대시보드'});
  const recent = dashboard.getByRole('region', {name: '최근 영업인가 리츠'});
  const expected = catalog.lists.find(list => list.kind === 'reits').records
    .filter(reit => reit.cnfmAtNm === '인가' && reit.confmDe)
    .sort((a, b) => b.confmDe.localeCompare(a.confmDe) || a.reitsNm.localeCompare(b.reitsNm, 'ko'))
    .slice(0, 5).map(reit => reit.reitsNm);
  await expect(recent.getByRole('button')).toHaveText(expected);
  await expect(dashboard.getByRole('button', {name: /리테일/})).toContainText('분기 참고 소계');
  const scroll = page.getByRole('region', {name: '전체 리츠 목록 스크롤'});
  await expect(scroll.locator('tbody tr')).toHaveCount(494);
  await expect(scroll.getByRole('columnheader')).toHaveText(['리츠명', '자산관리회사', '자산유형', '자산총계 (억 원)', '영업이익 (억 원)']);
  await scroll.getByRole('row').last().scrollIntoViewIfNeeded();
  expect(await scroll.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  const row = scroll.getByRole('row', {name: /케이비용인아산리테일/});
  await expect(row.getByRole('cell').last()).toContainText('14.25');
  await expect(row.getByRole('link', {name: /보고기간/})).toHaveAttribute('href', report.document.disclosure_url);
  const goyang = scroll.getByRole('row', {name: /계룡케이비고양제7호/});
  await expect(goyang.getByRole('cell').last()).toContainText('-3.32');
  await expect(goyang.getByRole('cell').last()).toContainText('공시일 미확인');
  await expect(goyang.getByRole('link', {name: /공개 차트/})).toHaveAttribute('href', /no=1193&type=N$/);
  await row.getByRole('button').click();
  await expect(dashboard).toHaveCount(0);
  const details = page.getByRole('tabpanel', {name: '개요'});
  const ownership = details.getByRole('region', {name: '주주와 배당률'});
  await expect(ownership.getByRole('table')).toContainText('32.56%');
  await expect(ownership).toContainText('제16기 공시 배당수익률 0.91%');
  await expect(ownership.getByRole('link', {name: '투자보고서 20쪽'})).toHaveAttribute('href', /\.pdf#page=20$/);
  await details.getByText(/차입 조건 보기/).click();
  await expect(details.getByRole('table', {name: '차입처별 금융조건'})).toContainText('6.11%');
  await details.getByRole('combobox', {name: '조회할 리츠'}).selectOption('141');
  await expect(ownership).toContainText('제9기 공시 배당수익률 0.00%');
  await expect(ownership.getByRole('table')).toContainText('68.54%');
  await expect(ownership.getByRole('table')).not.toContainText('32.56%');
  const terms = details.getByRole('region', {name: '배당 조건과 자산관리보수'});
  await expect(terms.getByRole('row', {name: /제1종 종류주/})).toContainText('4.26%');
  await expect(terms.getByRole('row', {name: /기본 운용보수/})).toContainText('37,500,000');
  await expect(terms.getByRole('row', {name: /기본 매각보수/})).toContainText('미기재');
  await expect(terms.getByRole('link', {name: /투자보고서 35쪽/})).toHaveAttribute('href', /\.pdf#page=35$/);
  await details.getByRole('combobox', {name: '조회할 리츠'}).selectOption('697');
  await expect(terms.getByRole('table')).toHaveCount(0);
  await page.getByRole('button', {name: '리츠 시장정보 (공시 기준)', exact: true}).click();
  await expect(scroll.locator('tbody tr')).toHaveCount(494);
  await page.setViewportSize({width: 390, height: 844});
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
