import {readFileSync} from 'node:fs';
import {expect, test} from '@playwright/test';

test('공식 목록으로 리츠와 섹터를 고르고 비교 목적을 바꿀 수 있다', async ({page}) => {
  await page.clock.setFixedTime(new Date('2026-12-12T03:00:00Z'));
  const evidence = name => JSON.parse(readFileSync(new URL(`../../research/evidence/${name}.json`, import.meta.url)));
  const snapshot = evidence('quarterly-financials');
  await page.route('**/api/research/status', route => route.fulfill({json: {
    public_catalog: evidence('public-catalog'),
    quarterly_financials: snapshot,
    retail_sample: evidence('retail-document'),
    published_balances: [{...snapshot.records[697], reitsNo: 697, publishedAt: '2026-10-29',
      noticeUrl: 'https://reits.molit.go.kr/pub/reits/pblntf/cmpny/pblntfCmpnySearch?pmn=36&no=106343'}],
  }}));
  await page.route('**/api/research/reits/*/financial-history', route => {
    const retail = route.request().url().includes('/697/');
    return route.fulfill({json: {records: [{...snapshot.records[retail ? 697 : 1193],
      ...(retail ? {publishedAt: '2026-10-29', profitSum: '1424899971'} : {}),
    }]}});
  });
  await page.route('**/api/research/reits/*/disclosures?page=1&type=shareholders', route => {
    const retail = route.request().url().includes('/697/');
    return route.fulfill({json: {total: retail ? 45 : 0, records: retail
      ? [{pblntfDe: '2026-09-10', matterNm: '주주총회 결의내용 및 의사록 정기 16기'}] : []}});
  });

  await page.goto('/');
  await page.getByRole('navigation').getByRole('button', {name: '공시 데이터'}).click();
  await page.getByRole('tab', {name: '비교', exact: true}).click();
  const tab = page.getByRole('tabpanel', {name: '비교'});
  await expect(tab.getByText('참고용 정보입니다. 최종 확인은 공시 원문에서 하세요.')).toBeVisible();
  const first = tab.getByRole('combobox', {name: '비교 대상 1'});
  const second = tab.getByRole('combobox', {name: '비교 대상 2'});
  const table = tab.getByRole('region', {name: '비교 결과', exact: true}).getByRole('table');
  await tab.getByRole('searchbox', {name: '비교 리츠 검색'}).fill('697');
  await first.selectOption('697');
  await tab.getByRole('searchbox', {name: '비교 리츠 검색'}).clear();
  await expect(second.locator('option[value="697"]')).toBeDisabled();
  await second.selectOption('1193');
  await expect(table.getByRole('row', {name: /자산총계/})).toContainText('1,262.26');

  await expect(table.getByRole('row', {name: /영업이익/})).toContainText('14.25');
  await tab.getByLabel('조회 월').fill('2026-09');
  await expect(table.getByText('확인 자료 없음')).toHaveCount(2);
  await tab.getByLabel('조회 월').fill('2026-10');
  await expect(table.getByRole('row', {name: '공시일'})).toContainText('2026-10-29');

  const intent = tab.getByRole('combobox', {name: '비교 목적'});
  await intent.selectOption('notices');
  await tab.getByRole('combobox', {name: '공시 종류'}).selectOption('shareholders');
  await tab.getByRole('button', {name: '공시 목록 조회'}).click();
  await expect(table.getByRole('row', {name: /공식 조회 건수/})).toContainText('45건');
  await expect(table.getByRole('cell', {name: '0건', exact: true})).toBeVisible();

  await intent.selectOption('loans');
  await expect(table.getByRole('row', {name: /공시 대출금리/})).toContainText('6.11%');
  await expect(table.getByRole('cell', {name: '차입 자료 미확보'})).toBeVisible();

  await tab.getByRole('button', {name: '섹터별'}).click();
  await first.selectOption('주택');
  await second.selectOption('리테일');
  await expect(table.getByRole('row', {name: /집계 리츠/})).toContainText('0 / 244개');
  await expect(table.getByRole('row', {name: /집계 리츠/})).toContainText('1 / 26개');
  await expect(table.getByRole('row', {name: /자산총계/})).toContainText('1,262.26');
  const sectorQuarter = tab.getByRole('region', {name: '분기 기준 참고'});
  await expect(sectorQuarter.getByRole('table')).toBeVisible();
  const sectorQuarterRows = await sectorQuarter.getByRole('table').innerText();
  await page.getByRole('combobox', {name: '조회 기준월'}).selectOption('2026-09');
  await expect(table.getByRole('row', {name: /집계 리츠/})).toContainText('0 / 26개');
  await expect.poll(() => sectorQuarter.getByRole('table').innerText()).toBe(sectorQuarterRows);
  await page.setViewportSize({width: 390, height: 844});
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
