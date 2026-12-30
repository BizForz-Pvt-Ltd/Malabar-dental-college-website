// Read-only browser verification using published APIs and local homepage source.
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import fs from 'node:fs';
import assert from 'node:assert/strict';
const base=process.cwd();
const browser=await chromium.launch({headless:true,channel:'chrome'});
try {
 const page=await browser.newPage({viewport:{width:1440,height:1000}});let errors=[],mixed=[],api=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',r=>{if(r.failure()?.errorText.includes('mixed-content'))mixed.push(r.url());});page.on('response',r=>{if(r.url().includes('conext.in'))api.push({url:r.url(),status:r.status()});});
 await page.route('https://mdcrc.edu.in/?audit=loading-fix',r=>r.fulfill({status:200,contentType:'text/html',body:fs.readFileSync(base+'/index.html','utf8')}));
 await page.route('https://mdcrc.edu.in/js/home-testimonials.js*',r=>r.fulfill({status:200,contentType:'text/javascript',body:fs.readFileSync(base+'/js/home-testimonials.js','utf8')}));
 await page.goto('https://mdcrc.edu.in/?audit=loading-fix',{waitUntil:'networkidle',timeout:45000});
 await page.locator('#imageList .custom-image-container').first().waitFor();
 assert.equal(await page.locator('#testimonial-slider').getByText('Musthafa Anwar').count(),0);
 const testimonialCount=await page.locator('#testimonial-slider .testimonial').count();
 assert.equal(await page.locator('#student-testimonials').isVisible(),testimonialCount>0);
 assert.deepEqual(errors,[]);assert.deepEqual(mixed,[]);assert(!api.some(r=>r.url.includes('submit_testimonial')));
 console.log('Actual published testimonial cards:',await page.locator('#testimonial-slider .testimonial').count());
 console.log('Actual gallery cards:',await page.locator('#imageList .custom-image-container').count());console.log('API responses',JSON.stringify(api));console.log('JavaScript errors:',errors,'mixed content:',mixed);
 await page.screenshot({path:'/private/tmp/mdc-homepage-loading-repaired.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));console.log('Mobile page overflow: none');
}finally{await browser.close();}
