// Small, explicit browser fallback; TLS verification stays enabled.
import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const ctx=await browser.newContext({acceptDownloads:true});const page=await ctx.newPage();const calls=[];
page.on('request',r=>{const u=new URL(r.url());if(u.hostname==='reits.molit.go.kr'&&u.pathname.includes('/file/'))calls.push({method:r.method(),url:r.url(),body:r.postData()});});
try{
 await page.goto('https://reits.molit.go.kr/pub/reits/pblntf/invtReprt/pblntfInvtReprtSearch?pmn=38&no=697',{timeout:45000,waitUntil:'domcontentloaded'});
 await page.locator('#result_table tr').first().waitFor();
 // Dismiss the site's informational notice with its own close control.
 for(const close of await page.locator('.popup-layer2 .popup-close-btn').all())if(await close.isVisible())await close.click();
 const waiter=page.waitForEvent('download',{timeout:45000});
 await page.locator('#result_table tr').first().locator('a.cell-btn').click();
 const download=await waiter;await download.saveAs('research/data/downloads/retail-report.download');
 await fs.writeFile('research/data/downloads/retail-report-name.json',JSON.stringify({original_filename:download.suggestedFilename(),source_page:page.url()}));
 console.log('DOWNLOADED',download.suggestedFilename());
}finally{
 await fs.writeFile('research/data/browser-download-requests.json',JSON.stringify(calls,null,2));
 await browser.close();
}
