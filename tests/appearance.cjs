// Run against `python3 -m http.server 8080` with Playwright + Chromium installed.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.env.TEST_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const mode=()=>p.evaluate(()=>document.documentElement.dataset.mode);
  const bg=()=>p.evaluate(()=>getComputedStyle(document.body).backgroundColor);
  await p.emulateMedia({colorScheme:'dark'});await p.goto(url);
  assert.equal(await mode(),'dark');assert.equal(await bg(),'rgb(21, 23, 27)');
  // "System" follows the device live.
  await p.emulateMedia({colorScheme:'light'});await p.waitForFunction(()=>document.documentElement.dataset.mode==='light');
  assert.equal(await bg(),'rgb(255, 255, 255)');
  await p.locator('.nav[data-page=account]').click();
  assert.equal(await p.locator('input[name=appearance][value=system]').isChecked(),true);
  const before=await p.evaluate(()=>localStorage.getItem('quolingo-profile-v1'));
  // Preview without saving, then leave: the saved choice returns.
  await p.locator('input[name=appearance][value=dark]').check();assert.equal(await mode(),'dark');
  assert.equal(await p.evaluate(()=>localStorage.getItem('quolingo-profile-v1')),before);
  await p.locator('.nav[data-page=home]').click();assert.equal(await mode(),'light');
  // Saving a fixed mode overrides the device setting and survives reload.
  await p.locator('.nav[data-page=account]').click();
  await p.locator('#profile-name').fill('상우');await p.locator('input[name=appearance][value=dark]').check();
  await p.locator('#account-form [type=submit]').click();
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('quolingo-profile-v1')).appearance),'dark');
  await p.reload();assert.equal(await mode(),'dark');assert.equal(await bg(),'rgb(21, 23, 27)');
  await p.emulateMedia({colorScheme:'dark'});await p.emulateMedia({colorScheme:'light'});assert.equal(await mode(),'dark');
  // The saved look is mirrored for the first paint, before app scripts run.
  await p.locator('.nav[data-page=account]').click();await p.locator('input[name=theme][value=lavender]').check();await p.locator('#account-form [type=submit]').click();
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('quolingo-look'))),{theme:'lavender',appearance:'dark'});
  await p.route('**/app.js*',route=>route.abort());await p.reload();
  assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).backgroundColor),'rgb(184, 170, 214)');
  assert.equal(await p.locator('meta[name=theme-color]').getAttribute('content'),'#b8aad6');assert.equal(await mode(),'dark');
  await p.unroute('**/app.js*');await p.reload();
  // Only page changes glide in; picking a date or tab keeps content still.
  await p.locator('.nav[data-page=activity]').click();assert.equal(await p.locator('#content.page-enter').count(),1);
  await p.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.animationName==='glide-in').map(a=>a.finished)));
  const day=p.locator(".calendar-day:not([disabled])").first(),dayBox=await day.boundingBox();
  await day.click();assert.equal(await p.locator('#content.page-enter').count(),0);
  assert.equal((await p.locator('.calendar-day:not([disabled])').first().boundingBox()).y,dayBox.y);
  await p.locator('.nav[data-page=home]').click();await p.locator('[data-action=mode][data-mode=reading]').click();assert.equal(await p.locator('#content.page-enter').count(),0);
  await p.locator('.nav[data-page=account]').click();await p.locator('input[name=theme][value=apricot]').check();await p.locator('#account-form [type=submit]').click();
  // Theme accents and the safe-area color are unchanged by the mode.
  assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).backgroundColor),'rgb(247, 183, 127)');
  for(const width of [320,390,1440]){await p.setViewportSize({width,height:900});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);}
  assert.deepEqual(errors,[]);
  console.log('PASS: system-following light/dark mode, live device changes, unsaved preview reset, saved override across reload, first-paint look, still in-page updates, unchanged theme accent and no overflow.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
