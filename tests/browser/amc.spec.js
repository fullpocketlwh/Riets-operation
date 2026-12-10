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
