import {readFileSync} from 'node:fs';
import {test, expect} from '@playwright/test';

test('AMC 대시보드가 분기 자산과 자료 없음, 조회 실패를 구분한다', async ({page}) => {
  const catalog = JSON.parse(readFileSync(new URL('../../research/evidence/public-catalog.json', import.meta.url)));
  const snapshot = JSON.parse(readFileSync(new URL('../../research/evidence/quarterly-financials.json', import.meta.url)));
  const portfolioIds = [697, 1193, 141, 1018];
  for (const listing of catalog.lists) {
    listing.records = listing.records.filter(row => listing.kind === 'reits'
      ? portfolioIds.includes(row.reitsNo) : row.mberNo === '144');
  }
  // Keep the published amount intact and simulate only lookup outcomes and a previous-quarter record.
  const financials = {...snapshot, records: {
    697: snapshot.records[697],
    1193: {...snapshot.records[1193], asof: new Date(Date.parse(snapshot.start) - 86_400_000).toISOString().slice(0, 10)},
    141: {chartChecked: true},
    1018: {queryFailed: true},
  }};
  await page.route('**/api/research/status', route => route.fulfill({json: {
    public_catalog: catalog,
    quarterly_financials: financials,
  }}));

  await page.goto('/');
  await page.getByRole('navigation').getByRole('button', {name: '공시 데이터'}).click();
  await page.getByRole('tab', {name: 'AMC 대시보드'}).click();
  const portfolio = page.getByRole('region', {name: 'KB부동산신탁(주)'});
  const amount = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2}).format(
    Number(financials.records[697].assetsSum) / 100_000_000);
  await expect(portfolio.locator('.amc-metric-primary')).toContainText(amount);
  await expect(portfolio.getByText('1 / 4개')).toBeVisible();
  await expect(portfolio.getByRole('listitem').filter({hasText: '케이비용인아산리테일'})).toContainText(financials.records[697].asof);
  await expect(portfolio.getByRole('listitem').filter({hasText: '계룡케이비고양제7호'})).toContainText('공식 차트에 해당 분기 재무 없음');
  await expect(portfolio.getByRole('listitem').filter({hasText: '힐스테이트호매실'})).toContainText('공식 차트에 해당 분기 재무 없음');
  await expect(portfolio.getByRole('listitem').filter({hasText: '천안오룡'})).toContainText('재무 조회 실패');
});

test('AMC 비교에서 세 곳을 선택하고 중복 없이 분기 자산을 나란히 확인한다', async ({page}) => {
  const publicCatalog = JSON.parse(readFileSync(new URL('../../research/evidence/public-catalog.json', import.meta.url)));
  const quarterlyFinancials = JSON.parse(readFileSync(new URL('../../research/evidence/quarterly-financials.json', import.meta.url)));
  await page.route('**/api/research/status', route => route.fulfill({json: {
    public_catalog: publicCatalog, quarterly_financials: quarterlyFinancials,
  }}));

  await page.goto('/');
  await page.getByRole('navigation').getByRole('button', {name: '공시 데이터'}).click();
  const overview = page.getByRole('region', {name: '전체 리츠 시장 대시보드'});
  const market = page.getByRole('region', {name: '리츠 시장 조회'});
  await expect(overview).toContainText('417 / 494');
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
  await expect(comparison.getByRole('row', {name: /확인 자산 합계/})).toContainText('34,293.69');
  await expect(comparison.getByRole('row', {name: /자산 확인 리츠/})).toContainText('40 / 52개');
  await third.selectOption('4108');
  await expect(comparison.getByRole('columnheader')).toHaveCount(4);
  await expect(comparison.getByRole('cell', {name: '운용 리츠 없음'})).toBeVisible();
  await expect(comparison.getByRole('cell', {name: '미확인'})).toBeVisible();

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
