import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const shell = process.env.PLANNER_HEADLESS_MODULE ? (await import(process.env.PLANNER_HEADLESS_MODULE)).default : null;
const port = process.env.CALENDAR_MAP_TEST_PORT ?? '4186';
const origin = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, ['scripts/preview.mjs'], {
  stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, PORT: port },
});
const timeout = setTimeout(() => server.kill(), 45000).unref();
let browser;
const fakeCities = [
  {slug:'gent',name:'Gent',region:'Vlaanderen',lat:51.054,lon:3.717},
  {slug:'eeklo',name:'Eeklo',region:'Vlaanderen',lat:51.185,lon:3.57},
  {slug:'doornik',name:'Doornik',region:'Wallonië',lat:50.607,lon:3.39},
  {slug:'verviers',name:'Verviers',region:'Wallonië',lat:50.591,lon:5.864},
];
const event = (id,city,name,start,category) => ({id,city,name,start,category,source:'static'});
const fakeEvents = [
  event('1','gent','Gentse expo','2026-12-11','Tentoonstelling'),
  event('2','gent','Gentse klanken','2026-12-10','Muziek'),
  event('3','eeklo','Eeklose klanken','2026-12-10','Muziek'),
  event('4','doornik','Doornikse expo','2026-12-10','Tentoonstelling'),
  event('5','verviers','Vervierse expo','2026-12-10','Tentoonstelling'),
  event('6','gent','Gent in januari','2027-01-02','Muziek'),
];
const nearbyCities=[
  {slug:'charleroi',name:'Charleroi',lat:50.416666666,lon:4.444166666},
  {slug:'chatelet',name:'Châtelet',lat:50.403888888,lon:4.525277777},
  {slug:'fleurus',name:'Fleurus',lat:50.483333333,lon:4.533333333},
  {slug:'thuin',name:'Thuin',lat:50.3397445,lon:4.2870475},
].map(city=>({...city,province:'Henegouwen',region:'Wallonië'}));
const nearbyEvents=nearbyCities.map(({slug},i)=>event('near'+i,slug,'Concert in '+slug,'2026-12-10','Muziek'));
const nationalView='0 0 540 435';
const center = pin => pin.locator('circle').evaluate(el=>{
  const {a,b,c,d,e,f}=el.getScreenCTM(), x=el.cx.baseVal.value, y=el.cy.baseVal.value;
  return [a*x+c*y+e,b*x+d*y+f,el.r.baseVal.value*a];
});
const mapPins = (page) => page.locator('.calendar-map-pin:not([hidden])');
const slugs = (page) => mapPins(page).evaluateAll(pins => pins.map(pin => pin.dataset.calendarMapCity).sort());
try {
  await Promise.race([once(server.stdout, 'data'), once(server, 'exit').then(code => assert.fail('Preview exited: ' + code))]);
  browser = await chromium.launch({ headless:true, ...(shell && {executablePath:await shell.executablePath(),
    args:shell.args.filter(arg=>!['--disable-web-security','--allow-running-insecure-content'].includes(arg))}) });
  const config = [
    {viewport:{width:1440,height:900}},
    {viewport:{width:390,height:780},isMobile:true,hasTouch:true},
    {viewport:{width:320,height:740},isMobile:true,hasTouch:true},
  ];
  for (const opts of config) {
    const page = await browser.newPage(opts);
    const errors = [], tileRequests = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', req=>{if (req.url().includes('tile.openstreetmap.org')) tileRequests.push(req.url());});
    // Fixed date makes the fixture past, exercising static selection without provider access.
    await page.clock.setFixedTime(new Date('2027-02-01T12:00Z'));
    await page.route(origin + '/calendar-data.json', route => route.fulfill({json:{cities:fakeCities,events:fakeEvents}}));
    await page.goto(origin + '/kalender/?maand=2026-12');
    await page.getByRole('region',{name:'Op de kaart'}).waitFor();
    assert.deepEqual(await slugs(page), ['doornik','eeklo','gent','verviers']);
    assert.match(await page.locator('#calendar-map-count').innerText(), /4 steden/);
    assert.equal(await page.locator('.calendar-map-pin[tabindex="0"]:not([hidden])').count(), 1);
    assert.equal(await page.locator('.page-sources a[href^="https://simplemaps.com"]').count(), 1);
    assert.equal(await page.locator('#calendar-app a[href^="https://simplemaps.com"]').count(), 0);
    await page.locator('[data-day="2026-12-10"]').click();
    await page.locator('#calendar-category').selectOption('Muziek');
    assert.deepEqual(await slugs(page), ['eeklo','gent']);
    const eeklo = page.getByRole('button',{name:'Eeklo, 1 evenement — filter op deze stad'});
    const gent = page.getByRole('button',{name:'Gent, 1 evenement — filter op deze stad'});
    const map = page.locator('#calendar-map');
    if (process.env.CALENDAR_MAP_SCREENSHOTS) await map.screenshot({path:process.env.CALENDAR_MAP_SCREENSHOTS+'/alle-calendar-map-'+opts.viewport.width+'.png'});
    if (!opts.hasTouch) {
      await eeklo.focus();
      await page.keyboard.press('ArrowRight');
      assert.equal(await gent.evaluate(el=>el===document.activeElement), true);
      assert.match(await page.locator('[data-calendar-map-spot]').innerText(), /Gent · 1 evenement/);
      assert.equal(await page.locator('.calendar-map-highlight').getAttribute('hidden'), null);
      await page.keyboard.press('Enter');
    } else {
      // Tap the real visual center of Gent: both point targets are enlarged
      // and intersect unless the shared area is divided along their midpoint.
      await gent.scrollIntoViewIfNeeded();
      const scrolledCenter = await gent.locator('circle').evaluate(el=>{
        const {a,b,c,d,e,f}=el.getScreenCTM(), x=el.cx.baseVal.value, y=el.cy.baseVal.value;
        return [a*x+c*y+e,b*x+d*y+f];
      });
      await page.touchscreen.tap(...scrolledCenter);
    }
    assert.deepEqual(await slugs(page), ['gent']);
    assert.equal(await gent.getAttribute('aria-current'), 'true');
    assert.equal(await page.locator('#calendar-category').inputValue(), 'Muziek');
    assert.equal(new URL(page.url()).searchParams.get('dag'), '2026-12-10');
    assert.equal(await page.getByText('Gentse klanken',{exact:true}).count(), 1);
    assert.equal(await page.getByText('Eeklose klanken',{exact:true}).count(), 0);
    assert.equal(await page.locator('#calendar-agenda-title').evaluate(el=>el===document.activeElement), true);
    await page.locator('[data-day="2026-12-11"]').click();
    assert.equal(await mapPins(page).count(), 0);
    assert.equal(await page.locator('.calendar-map-svg').isVisible(), false);
    assert.match(await page.locator('#calendar-map-count').innerText(), /Geen steden/);
    await page.locator('#calendar-next').click();
    assert.deepEqual(await slugs(page), ['gent']);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth), opts.viewport.width);
    assert.deepEqual(tileRequests, []);
    assert.deepEqual(errors, []);
    await page.unroute(origin + '/calendar-data.json');
    await page.route(origin + '/calendar-data.json', route => route.fulfill({json:{cities:nearbyCities,events:nearbyEvents}}));
    await page.goto(origin + '/kalender/?maand=2026-12');
    const national = page.locator('.calendar-map-svg');
    const charleroi = page.locator('[data-calendar-map-city="charleroi"]'), chatelet = page.locator('[data-calendar-map-city="chatelet"]');
    await charleroi.waitFor();
    assert.equal(await national.getAttribute('viewBox'),nationalView);
    const a0=await center(charleroi), b0=await center(chatelet);
    assert.ok(Math.hypot(a0[0]-b0[0],a0[1]-b0[1])<5);
    await page.goto(origin + '/kalender/?maand=2026-12&provincie=henegouwen');
    await charleroi.waitFor();
    const zoomed=await national.getAttribute('viewBox');
    assert.notEqual(zoomed,nationalView);
    await page.locator('[data-day="2026-12-10"]').click();
    await page.locator('#calendar-category').selectOption('Muziek');
    assert.equal(await national.getAttribute('viewBox'),zoomed);
    assert.deepEqual(await slugs(page),['charleroi','chatelet','fleurus','thuin']);
    await national.scrollIntoViewIfNeeded();
    const a=await center(charleroi), b=await center(chatelet);
    const gap=Math.hypot(a[0]-b[0],a[1]-b[1]);
    assert.ok(gap>12 && Math.abs(a[2]-a0[2])<.05);
    if(opts.hasTouch) {
      await page.touchscreen.tap(a[0]+(b[0]-a[0])*3.21/gap,a[1]+(b[1]-a[1])*3.21/gap);
      assert.equal(new URL(page.url()).searchParams.get('stad'),'charleroi');
    } else {
      await charleroi.focus(); await page.keyboard.press('ArrowRight');
      assert.ok(await chatelet.evaluate(el=>el===document.activeElement));
      await page.keyboard.press('Enter');
      assert.equal(new URL(page.url()).searchParams.get('stad'),'chatelet');
    }
    assert.equal(new URL(page.url()).searchParams.get('dag'),'2026-12-10');
    assert.equal(await page.locator('#calendar-category').inputValue(),'Muziek');
    assert.equal(await national.getAttribute('viewBox'),nationalView);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),opts.viewport.width);
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally {
  clearTimeout(timeout);
  await browser?.close();
  server.kill();
}
