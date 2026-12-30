// Read-only verification of the exact public entry URL and guest login gate.
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import fs from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'chrome'});
try {
const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
if(process.env.LOCAL_RESEARCH_REVIEW){
 await page.route('https://mdcrc.edu.in/research?route-review=1',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync('research.html','utf8')}));
 await page.route('https://mdcrc.edu.in/research/?route-review=1',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync('research/index.html','utf8')}));
}
await page.goto('https://mdcrc.edu.in/research?route-review=1#review',{waitUntil:'networkidle',timeout:45000});
assert.equal(new URL(page.url()).pathname,'/research/');assert.equal(new URL(page.url()).search,'?route-review=1');assert.equal(new URL(page.url()).hash,'#review');
await page.locator('#research-app .research-hero').waitFor();
console.log('Exact /research address opens:',page.url());console.log('Portal heading:',await page.locator('#research-app h1').innerText());console.log('Portal cards:',await page.locator('#research-app a').allTextContents());
await page.goto('https://mdcrc.edu.in/research/submit-idea',{waitUntil:'networkidle',timeout:45000});
assert.equal(await page.locator('#research-member-login').count(),1);assert.equal(await page.locator('#research-app input[type=file]').count(),0);
assert.deepEqual(errors,[]);console.log('MDC login gate visible; no guest submission form; JS errors:',errors);
}finally{await browser.close();}
