// Read-only navigation audit; LOCAL_WEBSITE_AUDIT previews local changes against live APIs.
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import fs from 'node:fs';
const browser=await chromium.launch({headless:true,channel:'chrome'});
const context=await browser.newContext();
if(process.env.LOCAL_WEBSITE_AUDIT){
const {execFileSync}=await import('node:child_process');const changed=new Set(execFileSync('git',['diff','--name-only'],{encoding:'utf8'}).trim().split('\n'));
await context.route('https://mdcrc.edu.in/**',r=>{const path=decodeURIComponent(new URL(r.request().url()).pathname).replace(/^\//,'')||'index.html';if(changed.has(path)&&fs.existsSync(path))return r.fulfill({body:fs.readFileSync(path),contentType:path.endsWith('.js')?'text/javascript':'text/html'});return r.continue()});
}
const seed=await context.newPage();
await seed.goto('https://mdcrc.edu.in/',{waitUntil:'networkidle',timeout:45000});
const hrefs=await seed.locator('#kingster-main-menu a[href],#kingster-mobile-menu a[href]').evaluateAll(as=>as.map(a=>a.href));
const urls=[...new Set(hrefs.filter(x=>{const u=new URL(x);return ['mdcrc.edu.in','www.mdcrc.edu.in'].includes(u.hostname)&&!u.hash&&!/\.(pdf|xlsx?|jpe?g|png)$/i.test(u.pathname)}).map(x=>{const u=new URL(x);return 'https://mdcrc.edu.in'+u.pathname+u.search}))];
for(const path of ['/research','/research/','/research/policies','/research/resources','/research/activities','/research/achievements','/research/updates','/research/submit-idea'])if(!urls.includes('https://mdcrc.edu.in'+path))urls.push('https://mdcrc.edu.in'+path);
const results=[];let next=0;
async function worker(){const page=await context.newPage();while(next<urls.length){const url=urls[next++];const r={url,errors:[],badResponses:[]};const onError=e=>r.errors.push(e.message);const onResponse=res=>{if(res.status()>=400)r.badResponses.push({url:res.url(),status:res.status()})};page.on('pageerror',onError);page.on('response',onResponse);try{const res=await page.goto(url,{waitUntil:'load',timeout:30000});await page.waitForTimeout(800);r.status=res.status();r.finalUrl=page.url();r.title=await page.title();r.heading=(await page.locator('h1').allTextContents()).join(' | ');r.overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);r.bodyLength=(await page.locator('body').innerText()).length;}catch(e){r.failure=e.message}finally{page.off('pageerror',onError);page.off('response',onResponse);results.push(r)}}await page.close()}
try{await Promise.all([worker(),worker(),worker()]);fs.writeFileSync(process.env.AUDIT_REPORT || '/tmp/mdc-website-browser-audit.json',JSON.stringify(results,null,2));console.log('Browser navigation routes:',results.length);const issues=results.filter(x=>x.failure||x.status>=400||x.errors.length||x.badResponses.length||x.overflow);console.log('Issues:',JSON.stringify(issues,null,2));if(issues.length)process.exitCode=1;}finally{await browser.close()}
