import {test,expect} from '@playwright/test';
// Uses the actual backend report, not synthetic source records.
test('official source results are served and no unsupported financial data is presented',async({page})=>{
 await page.goto('http://127.0.0.1:3000/');
 await page.getByRole('navigation').getByRole('button',{name:'공시 데이터'}).click();
 await expect(page.getByRole('heading',{name:'리츠 인텔리전스'})).toBeVisible();
 const response=await page.request.get('http://127.0.0.1:3000/api/research/status');
 expect(response.ok()).toBeTruthy();const report=await response.json();
 expect(report.sources).toHaveLength(8);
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
test('real financial sample has source PDF links and does not appear for another REIT',async({page})=>{
 await page.goto('http://127.0.0.1:3000/');
 await page.getByRole('navigation').getByRole('button',{name:'리츠 정보'}).click();
 await expect(page.getByRole('heading',{name:'실제 투자보고서에서 추출한 정보'})).toHaveCount(0);
 await page.locator('.reit-selector').getByRole('button',{name:'케이비용인아산리테일'}).click();
 await expect(page.getByRole('heading',{name:'실제 투자보고서에서 추출한 정보'})).toBeVisible();
 await expect(page.getByText('126,226,017,312',{exact:false})).toBeVisible();
 await expect(page.locator('.live-report tbody tr')).toHaveCount(7);
 // The PDF lives in git-ignored research/data/, so a fresh clone may not have this report.
 const href=await page.getByRole('link',{name:'원본 PDF',exact:true}).getAttribute('href');
 const {documents}=await (await page.request.get('http://127.0.0.1:3000/api/research/status')).json();
 if(documents.some(d=>href.endsWith('/'+d.sha256+'.pdf'))){const response=await page.request.get('http://127.0.0.1:3000'+href);expect(response.status()).toBe(200);expect(response.headers()['content-type']).toBe('application/pdf');expect((await response.body()).subarray(0,5).toString()).toBe('%PDF-');}
 else test.info().annotations.push({type:'skipped-check',description:'이 투자보고서 원본 PDF 없음(research/data/ 미보유): PDF 다운로드 검사 생략'});
 await page.locator('.reit-selector').getByRole('button',{name:'계룡케이비고양제7호'}).click();await expect(page.getByRole('heading',{name:'실제 투자보고서에서 추출한 정보'})).toHaveCount(0);
});
