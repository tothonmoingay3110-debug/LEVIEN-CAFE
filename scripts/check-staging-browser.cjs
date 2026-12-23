const {chromium}=require('D:/codexdata/.codex/tmp/levien-browser-check/node_modules/playwright');
const fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});let failures=0;
const base=process.env.LEVIEN_CHECK_BASE_URL||'https://levien-cafe-staging.n2.tinhgon.xyz';
for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
 const context=await browser.newContext({viewport});const page=await context.newPage();const errors=[],supabase=[];
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname.endsWith('.supabase.co')){supabase.push(url.pathname);return route.abort()};if(['/api/web-engagement','/api/promotions/events'].includes(url.pathname)&&route.request().method()==='POST')return route.fulfill({status:200,contentType:'application/json',body:'{"recorded":true}'});return route.continue()});
 page.on('pageerror',e=>errors.push(e.message));
 for(const path of ['/','/menu','/catering','/franchise','/event-booking','/checkout','/gift-card','/gift-card/buy','/account/sign-in','/account/sign-up','/account/forgot-password','/account/reset-password']){
  const response=await page.goto(base+path,{waitUntil:'networkidle',timeout:45000});
  const state=await page.evaluate(()=>({title:document.title,overflow:document.documentElement.scrollWidth>innerWidth+2,brokenImages:[...document.images].filter(i=>i.complete&&i.naturalWidth===0).length,crashed:document.body.innerText.includes('This page couldn’t load')}));
  console.log(JSON.stringify({viewport:viewport.width,path,status:response.status(),...state}));if(response.status()!==200||state.crashed||state.overflow||state.brokenImages)failures++;
 }
 console.log(JSON.stringify({viewport:viewport.width,pageErrors:errors,supabaseRequests:supabase}));if(errors.length||supabase.length)failures++;
 fs.mkdirSync('D:/codexdata/levien-migration-checks',{recursive:true});await page.screenshot({path:`D:/codexdata/levien-migration-checks/signin-${viewport.width}.png`,fullPage:true});await context.close();
}await browser.close();if(failures)process.exitCode=1})().catch(e=>{console.error(e.message);process.exitCode=1});
