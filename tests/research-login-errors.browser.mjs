// Uses the real Connect API with a nonexistent address; never sends recovery email.
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import assert from 'node:assert/strict';
import fs from 'node:fs';
const browser=await chromium.launch({headless:true,channel:'chrome'});
try {
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  if(process.env.LOCAL_RESEARCH_REVIEW){
    await page.route('https://mdcrc.edu.in/research/submit-idea',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync('research/submit-idea/index.html','utf8')}));
    await page.route('https://mdcrc.edu.in/research/portal.js*',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync('research/portal.js','utf8')}));
  }
  await page.goto('https://mdcrc.edu.in/research/submit-idea',{waitUntil:'networkidle',timeout:45000});
  await page.locator('#research-member-login').waitFor();
  assert.equal(await page.getByRole('link',{name:'Forgot password?'}).getAttribute('href'),'https://www.mdcconnect.in/forgot-password');
  await page.locator('#connect-email').fill('release-check-nonexistent@example.invalid');
  await page.locator('#connect-password').fill('IncorrectReleaseCheckPassword');
  const response=page.waitForResponse(r=>r.url().includes('/custom_users/api/login-connect-')&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Sign in with MDC Connect'}).click();
  assert.equal((await response).status(),400);
  await page.locator('#research-login-message.research-error').waitFor();
  const notice=await page.locator('#research-login-message').innerText();
  assert.match(notice,/Check your MDC Connect email and password/);
  assert(!notice.includes('non_field_errors'));
  assert.equal(await page.locator('#research-idea').count(),0);
  assert.equal(await page.locator('#connect-password').inputValue(),'');
  assert(await page.getByRole('button',{name:'Sign in with MDC Connect'}).isEnabled());
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log('PASS: real invalid credentials rejected; readable error; recovery link; password cleared; retry enabled; protected form hidden; mobile layout and JS checks.');
} finally {await browser.close()}
