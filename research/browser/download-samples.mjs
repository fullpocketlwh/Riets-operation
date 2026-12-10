// Public browser fallback, two small samples. No TLS bypass or authenticated session.
import {chromium} from '@playwright/test';import fs from 'node:fs/promises';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const samples=[{id:'amc-report',url:'https://reits.molit.go.kr/pub/reits/pblntf/bsnReprt/pblntfBsnReprtSearch?pmn=39&no=148',selector:'#result_table tr a.cell-btn'},
{id:'board-minutes',url:'https://reits.molit.go.kr/pub/reits/pblntf/cmpny/pblntfCmpnySearch?pmn=36&no=105655',selector:'.download-con-box'}];
for(const sample of samples){const ctx=await browser.newContext({acceptDownloads:true});const p=await ctx.newPage();try{
 await p.goto(sample.url,{waitUntil:'domcontentloaded',timeout:45000});
 await p.locator(sample.id==='board-minutes'?'.data-item-box':'#result_table tr').first().waitFor({timeout:30000});
 for(const close of await p.locator('.popup-layer2 .popup-close-btn').all())if(await close.isVisible())await close.click();
 if(sample.id==='board-minutes'&&await p.locator('.download-con-box').count()===0)await p.locator('.data-item-box').first().click();
 const wait=p.waitForEvent('download',{timeout:45000});await p.locator(sample.selector).first().click();const d=await wait;
 await d.saveAs('research/data/downloads/'+sample.id+'.download');await fs.writeFile('research/data/downloads/'+sample.id+'-name.json',JSON.stringify({original_filename:d.suggestedFilename(),source_page:sample.url}));console.log('DOWNLOADED',sample.id,d.suggestedFilename());
}catch(e){console.log('FAILED',sample.id,e.name,e.message.slice(0,200));}finally{await ctx.close();}}
await browser.close();
