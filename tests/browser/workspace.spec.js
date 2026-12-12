import {test,expect} from '@playwright/test';
test('create, complete recurring task, persist, register sourced information and preview digest',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');await expect(page.getByRole('heading',{name:'리츠 운용, 한눈에.'})).toBeVisible();
 await page.getByRole('button',{name:'업무 등록',exact:true}).first().click();
 const dialog=page.getByRole('dialog');await dialog.locator('[name=title]').fill('재산세 납부 확인');await dialog.locator('[name=due]').fill('2026-12-10');await dialog.locator('[name=cycle]').selectOption('monthly');await dialog.locator('[name=owner]').fill('담당자');await dialog.getByRole('button',{name:'업무 등록',exact:true}).click();
 await expect(page.getByText('재산세 납부 확인',{exact:true})).toBeVisible();
 await expect(page.getByText('마감일은 참고용입니다. 최종 기한은 고지서와 공시 의무 원문에서 확인하세요.')).toBeVisible();
 await page.getByRole('button',{name:'완료',exact:true}).click();await page.reload();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('reit-workspace-v1')).tasks.map(t=>[t.due,t.done]))).toEqual([['2026-12-10',true],['2027-01-10',false]]);
 await page.getByRole('button',{name:'전체 정보 보기'}).click();
 await page.getByRole('button',{name:'공시 정보 등록',exact:true}).click();
 await dialog.locator('[name=type]').selectOption('financial');await dialog.locator('[name=asof]').fill('2026-09-30');await dialog.locator('[name=label]').fill('테스트 총자산');await dialog.locator('[name=value]').fill('검증용 입력값');await dialog.locator('[name=url]').fill('https://example.com/report');await dialog.getByRole('button',{name:'정보 등록',exact:true}).click();
 await expect(page.getByText('검증용 입력값').first()).toBeVisible();await expect(page.getByRole('link',{name:'공시 원문'})).toHaveAttribute('href','https://example.com/report');
 await page.getByRole('navigation',{name:'주 메뉴'}).getByRole('button',{name:'운용 업무'}).click();
 await page.getByRole('group',{name:'운용 업무 메뉴'}).getByRole('button',{name:'알림 센터'}).click();await page.locator('[name=email]').fill('test@example.com');await page.getByRole('button',{name:'설정 저장'}).click();await page.reload();await page.getByRole('navigation',{name:'주 메뉴'}).getByRole('button',{name:'운용 업무'}).click();
 await page.getByRole('group',{name:'운용 업무 메뉴'}).getByRole('button',{name:'알림 센터'}).click();await expect(page.locator('[name=email]')).toHaveValue('test@example.com');await expect(page.getByText('발송 미연결',{exact:true})).toBeVisible();expect(errors).toEqual([]);
});
test('mobile layout fits viewport and supports task creation',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await expect(page.getByRole('heading',{name:'리츠 운용, 한눈에.'})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.getByRole('button',{name:'업무 등록',exact:true}).first().click();await expect(page.getByRole('dialog')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('MY REITs opens an existing official REIT and persists a new one with its work', async ({page}) => {
  await page.goto('/');
  const navigation = page.getByRole('navigation', {name: '주 메뉴'});
  await expect(navigation.getByRole('button')).toHaveText(['공시 데이터', '운용 업무']);
  await page.getByRole('button', {name: '전체 정보 보기'}).click();
  const chooser = page.getByText('공식 목록에서 리츠 선택', {exact: true});
  await chooser.click();
  const search = page.getByRole('searchbox', {name: '공식 리츠 검색'});
  await search.fill('호매실뉴스테이');
  await page.getByRole('button', {name: /힐스테이트호매실.*열기/}).click();
  await expect(page.getByRole('link', {name: '리츠정보시스템 원문'})).toHaveAttribute('href', /no=141&type=N$/);
  await expect(page.locator('.reit-selector button')).toHaveCount(3);

  await chooser.click();
  await search.fill('이리츠코크렙');
  await page.getByRole('button', {name: /이리츠코크렙.*추가/}).click();
  await expect(page.getByRole('heading', {name: '이리츠코크렙'})).toBeVisible();
  await expect(page.getByRole('link', {name: '리츠정보시스템 원문'})).toHaveAttribute('href', /no=462&type=N$/);
  await page.getByRole('button', {name: '업무 등록', exact: true}).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('[name=reitId]')).toHaveValue('official-462');
  await dialog.locator('[name=title]').fill('운용 일정 확인');
  await dialog.locator('[name=due]').fill('2026-12-21');
  await dialog.getByRole('button', {name: '업무 등록', exact: true}).click();

  await page.reload();
  await page.getByRole('button', {name: '전체 정보 보기'}).click();
  await expect(page.locator('.reit-selector button')).toHaveCount(4);
  await page.locator('.reit-selector').getByRole('button', {name: '이리츠코크렙'}).click();
  await expect(page.getByRole('row', {name: /운용 일정 확인.*이리츠코크렙/})).toBeVisible();
});
