import {readFileSync} from 'node:fs';
import {test, expect} from '@playwright/test';

test('AMC 비교에서 세 곳을 선택하고 중복 없이 월말 공시 자산을 비교한다', async ({page}) => {
  await page.clock.setFixedTime(new Date('2026-12-12T03:00:00Z'));
  const publicCatalog = JSON.parse(readFileSync(new URL('../../research/evidence/public-catalog.json', import.meta.url)));
  const quarterlyFinancials = JSON.parse(readFileSync(new URL('../../research/evidence/quarterly-financials.json', import.meta.url)));
  await page.route('**/api/research/status', route => route.fulfill({json: {
    public_catalog: publicCatalog, quarterly_financials: quarterlyFinancials,
    published_balances: [{reitsNo: 697, ...quarterlyFinancials.records[697], publishedAt: '2026-10-29',
      noticeUrl: 'https://reits.molit.go.kr/pub/reits/pblntf/cmpny/pblntfCmpnySearch?pmn=36&no=106343'}],
  }}));

  await page.goto('/');
  await page.getByRole('navigation').getByRole('button', {name: '공시 데이터'}).click();
  const overview = page.getByRole('region', {name: '전체 리츠 시장 대시보드'});
  const market = page.getByRole('region', {name: '리츠 시장 조회'});
  await expect(overview).toContainText('1 / 494');
  const reference = overview.getByRole('region', {name: '분기 기준 참고'});
  await expect(reference).toContainText('417 / 494개');
  await expect(reference).toContainText('1,075,015.55억 원');
  await expect(reference).toContainText('2026-07-01 ~ 2026-09-30');
  await expect(reference).toContainText('공시일 미확인 · 참고용 · 최종 확인은 원문');
  expect((await overview.boundingBox()).y).toBeLessThan((await market.boundingBox()).y);
  await overview.getByRole('button', {name: /리테일/}).click();
  await expect(market.getByRole('combobox', {name: '대표 자산유형'})).toHaveValue('리테일');
  await page.getByRole('tab', {name: 'AMC 대시보드'}).click();
  await page.getByText('운용사 비교', {exact: true}).click();
  const comparison = page.getByRole('region', {name: '운용사 비교 결과'});
  const first = page.getByRole('combobox', {name: '운용사 1', exact: true});
  const second = page.getByRole('combobox', {name: '운용사 2', exact: true});
  const third = page.getByRole('combobox', {name: '운용사 3 (선택)', exact: true});

  await first.selectOption('144');
  await expect(comparison).toHaveCount(0);
  await expect(second.locator('option[value="144"]')).toBeDisabled();
  await second.selectOption('141');
  await expect(comparison.getByRole('row', {name: /^수탁 리츠 자산총계 합계\(자체 산출\)/})).toContainText('1,262.26');
  const coverage = comparison.getByRole('row', {name: /자산 확인 리츠/});
  await expect(coverage.getByRole('cell')).toHaveText(['1 / 19개', '0 / 52개']);
  await expect(comparison.getByRole('row', {name: '분기 확인 리츠'}).getByRole('cell')).toHaveText(['18 / 19개', '40 / 52개']);
  await third.selectOption('4108');
  await expect(comparison.getByRole('columnheader')).toHaveCount(4);
  await expect(comparison.getByRole('cell', {name: '운용 리츠 없음'})).toBeVisible();
  await expect(comparison.getByRole('cell', {name: '미확인', exact: true})).toHaveCount(2);

  await page.setViewportSize({width: 390, height: 844});
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await third.selectOption('');
  await expect(comparison.getByRole('columnheader')).toHaveCount(3);
  const directory = page.getByRole('region', {name: '운용사 목록 스크롤'});
  await expect(directory.getByRole('button')).toHaveCount(91);
  await expect(page.getByRole('navigation', {name: '운용사 목록 페이지'})).toHaveCount(0);
  expect(await directory.evaluate(node => node.scrollHeight > node.clientHeight)).toBeTruthy();
  const last = directory.getByRole('button').last();
  await last.click();
  await expect(last).toHaveAttribute('aria-pressed', 'true');
  expect(await directory.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
});

test('시장과 AMC가 전월을 기본으로 같은 공시 마감일에 맞춰 월별 합계를 바꾼다', async ({page}) => {
  await page.clock.setFixedTime(new Date('2026-12-12T03:00:00Z'));
  const catalog = JSON.parse(readFileSync(new URL('../../research/evidence/public-catalog.json', import.meta.url)));
  for (const listing of catalog.lists) {
    listing.records = listing.records.filter(row => listing.kind === 'reits'
      ? [697, 141, 1193].includes(row.reitsNo) : row.mberNo === '144');
  }
  const source = 'https://reits.molit.go.kr/pub/reits/pblntf/cmpny/pblntfCmpnySearch?pmn=36';
  const quarterly = JSON.parse(readFileSync(new URL('../../research/evidence/quarterly-financials.json', import.meta.url)));
  const conflicting = {reitsNo: 1193, asof: '2026-09-30', publishedAt: '2026-10-29', assetsSum: '1', noticeUrl: source};
  const balances = [
    {reitsNo: 141, asof: '2025-09-30', publishedAt: '2025-12-17', assetsSum: '294737898375', noticeUrl: source + '&no=102515'},
    {reitsNo: 697, asof: '2026-09-30', publishedAt: '2026-10-29', assetsSum: '126226017312', noticeUrl: source + '&no=106343'},
    conflicting, {...conflicting, assetsSum: '2'},
  ];
  await page.route('**/api/research/status', route => route.fulfill({json: {
    public_catalog: catalog, quarterly_financials: quarterly, published_balances: balances,
  }}));

  await page.goto('/');
  await page.getByRole('navigation').getByRole('button', {name: '공시 데이터'}).click();
  const market = page.getByRole('region', {name: '전체 리츠 시장 대시보드'});
  const month = market.getByRole('combobox', {name: '조회 기준월'});
  await expect(month).toHaveValue('2026-11');
  await expect(month.getByRole('option')).toHaveCount(36);
  await expect(month.getByRole('option').last()).toHaveAttribute('value', '2023-12');
  await expect(market).toContainText('2026-11-30까지 공시');
  await expect(market).toContainText('2 / 3');
  const marketTotal = market.getByText('시장 전체 자산총계', {exact: true}).locator('..');
  await expect(marketTotal).toContainText('자료 부족 · 1개 리츠 자산총계 미확인');
  await expect(marketTotal).not.toContainText('4,209.64');
  await expect(market.getByText('확인된 2개 리츠 자산 소계')).toBeVisible();
  await expect(market).toContainText('4,209.64억 원');
  await expect(market).toContainText('2025-09-30 ~ 2026-09-30');
  await expect(market).toContainText('금액이 다른 리츠 1개를 월말 집계에서 제외했습니다');
  const reference = market.getByRole('region', {name: '분기 기준 참고'});
  await expect(reference).toContainText('3 / 3개');
  const quarterText = await reference.innerText();

  await page.getByRole('tab', {name: 'AMC 대시보드'}).click();
  const portfolio = page.getByRole('region', {name: 'KB부동산신탁(주)'});
  const retail = portfolio.getByRole('listitem').filter({hasText: '케이비용인아산리테일'});
  const amcReference = portfolio.getByRole('region', {name: '분기 기준 참고'});
  await expect(amcReference).toContainText('3 / 3개');
  await expect(amcReference).toContainText('수탁 리츠 자산총계 합계(자체 산출)');
  await expect(amcReference).toContainText('운용규모(공식) 공식 통계 미확보');
  await amcReference.getByText('집계 검증', {exact: true}).click();
  await expect(amcReference).toContainText('연결·별도 미확인 3 / 3개');
  await expect(amcReference).toContainText('AMC 번호 수동 대조 필요');
  const amcQuarterText = await amcReference.innerText();
  await expect(portfolio).toContainText('동일 기준일·공시일의 금액 충돌로 제외');
  await expect(retail).toContainText('재무 기준일 2026-09-30 · 공시일 2026-10-29');
  await expect(retail.getByRole('link', {name: '공시 원문'})).toHaveAttribute('href', /no=106343$/);
  await month.selectOption('2026-09');
  await expect(market).toContainText('1 / 3');
  await expect(portfolio).toContainText('1 / 3개');
  await expect(retail).toContainText('월말까지 공시가 확인된 재무 미확보');
  await expect.poll(() => reference.innerText()).toBe(quarterText);
  await expect.poll(() => amcReference.innerText()).toBe(amcQuarterText);
  await month.selectOption('2025-11');
  await expect(market).toContainText('0 / 3');
  await expect(market).toContainText('선택한 월까지 공시가 확인된 재무자료가 없습니다');
  await expect(market.getByText(/확인된 \d+개 리츠 자산 소계/)).toHaveCount(0);
  await expect.poll(() => reference.innerText()).toBe(quarterText);
  await expect.poll(() => amcReference.innerText()).toBe(amcQuarterText);
  await expect(portfolio.locator('.amc-metric-primary')).toContainText('미확인');
  await page.setViewportSize({width: 390, height: 844});
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
