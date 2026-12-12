import {test, expect} from '@playwright/test';

test('사이트는 공시 데이터로 시작하고 기존 운용 기록을 보존한다', async ({page}) => {
  const stored = JSON.stringify({
    version: 1, tasks: [{id: 'task-1', title: '재산세 확인'}], records: [], history: [], settings: {},
    addedReits: [{id: 'official-462', reitsNo: 462, short: '이리츠코크렙'}],
  });
  await page.addInitScript(data => localStorage.setItem('reit-workspace-v1', data), stored);
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/');

  await expect(page.getByRole('heading', {name: '공시 데이터'})).toBeVisible();
  await expect(page.getByRole('heading', {name: '전체 리츠 시장 대시보드'})).toBeVisible();
  for (const label of ['운용 업무', '업무 등록', '알림 센터']) {
    await expect(page.getByRole('button', {name: label, exact: true})).toHaveCount(0);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page.getByRole('button', {name: '리츠 세부정보', exact: true}).click();
  await expect(page.getByRole('heading', {name: '리츠 세부정보'})).toBeVisible();
  await expect(page.getByRole('button', {name: '이리츠코크렙', exact: true})).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('reit-workspace-v1'))).toBe(stored);
});
