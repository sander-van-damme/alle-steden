import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const shell = process.env.PLANNER_HEADLESS_MODULE ? (await import(process.env.PLANNER_HEADLESS_MODULE)).default : null;
const port = process.env.LOCATION_TEST_PORT ?? '4196', origin = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath,['scripts/preview.mjs'],{ stdio:['ignore','pipe','inherit'],env:{...process.env,PORT:port} });
let browser;
try {
  await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>assert.fail('preview failed'))]);
  browser = await chromium.launch({ headless:true,...(shell && {executablePath:await shell.executablePath(),args:shell.args}) });
  for (const width of [1440,390,320]) {
    const page = await browser.newPage({viewport:{width,height:840},hasTouch:width<500,isMobile:width<500});
    await page.clock.setFixedTime(new Date('2026-11-28T13:00:00Z'));
    await page.route(/^https:\/\//, (route) => route.abort());
    const activate = async (control)=>width<500 ? control.tap() : control.click();
    const labels = ()=>page.locator('.location-choices h3').allTextContents();
    const field = page.getByRole('searchbox',{name:'Locatie'});
    const disclosure = page.getByRole('button',{name:'Toon locaties'});
    const visible = (slug)=>page.locator('.city-card[data-city-slug="'+slug+'"]:visible');
    await page.goto(origin+'/steden/');
    await field.waitFor();
    assert.equal(await page.getByRole('combobox',{name:/Gewest|Stad/}).count(),0);
    if (width===1440) await disclosure.press('Enter'); else await activate(disclosure);
    assert.equal(await disclosure.getAttribute('aria-expanded'),'true');
    assert.deepEqual((await labels()).slice(0,2),['Streken','Steden']);
    assert.match(await page.locator('.location-announcement').textContent(),/locaties: Streken, Steden/);
    await field.fill('Kust');
    if (width===1440) {
      await field.press('ArrowDown');
      assert.equal(await page.locator(':focus').getAttribute('data-location-choice'),'area:kust');
      await page.keyboard.press('Enter');
    } else await activate(page.getByRole('button',{name:'Kust, streek',exact:true}));
    assert.equal(await disclosure.getAttribute('aria-expanded'),'false');
    assert.equal(await page.locator('.city-card:visible').count(),4);
    assert.equal(await visible('oostende').count(),1);
    assert.match(await visible('brugge').innerText(),/kust via Zeebrugge/u);
    assert.equal(await visible('gent').count(),0);
    await field.fill('limbourg');
    await activate(page.getByRole('button',{name:'Limburg, provincie',exact:true}));
    assert.equal(await visible('genk').count(),1);
    assert.equal(await visible('oostende').count(),1);
    assert.equal(new URL(page.url()).searchParams.get('provincie'),'limburg');
    assert.equal(new URL(page.url()).searchParams.get('streek'),'kust');
    await page.reload();
    assert.equal(await visible('genk').count(),1);
    assert.equal(await visible('oostende').count(),1);
    await activate(page.getByRole('button',{name:'Verwijder Limburg',exact:true}));
    assert.equal(await visible('genk').count(),0);
    await field.fill('wapi');
    await activate(page.getByRole('button',{name:'Picardisch Wallonië, streek',exact:true}));
    for (const slug of ['moeskroen','aat','lessen','doornik']) assert.ok(await visible(slug).isVisible());
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);

    await page.goto(origin+'/kalender/?maand=2026-12&streek=kust');
    await field.waitFor();
    assert.ok(await page.getByRole('button',{name:'Verwijder Kust'}).isVisible());
    const calendarCities = ()=>page.locator('.calendar-event-city').allTextContents();
    assert.ok((await calendarCities()).includes('Oostende'));
    assert.ok((await calendarCities()).includes('Brugge'));
    assert.ok(!(await calendarCities()).includes('Gent'));
    await field.fill('west-vlaanderen');
    await activate(page.getByRole('button',{name:'West-Vlaanderen, provincie',exact:true}));
    assert.equal(new URL(page.url()).searchParams.get('provincie'),'west-vlaanderen');
    assert.ok((await calendarCities()).includes('Oostende'));
    assert.equal(await page.getByRole('link',{name:'Kerstmarkt Wapenplein 2026',exact:true}).count(),1);
    await field.focus();
    await field.press('Escape');
    assert.equal(await disclosure.getAttribute('aria-expanded'),'false');
    assert.equal(await page.locator(':focus').getAttribute('id'),'calendar-location');
    await page.evaluate(()=>document.querySelector('#calendar-filters [data-location-search]').dispatchEvent(
      new CustomEvent('location:choose',{detail:{key:'city:brugge',replace:true}})));
    assert.deepEqual([...new Set(await calendarCities())],['Brugge']);
    assert.equal(new URL(page.url()).searchParams.get('stad'),'brugge');
    await page.goto(origin+'/kalender/?dag=2026-12-19&stad=brugge&gewest=Vlaanderen');
    await field.waitFor();
    assert.ok(await page.getByRole('button',{name:'Verwijder Brugge'}).isVisible());
    assert.match(await page.locator('#calendar-agenda-title').textContent(),/19 december/);
    assert.deepEqual([...new Set(await calendarCities())],['Brugge']);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    await page.goto(origin+'/steden/');
    await field.fill('Oostkantons');
    if (width===1440) {
      await field.press('ArrowDown');
      assert.equal(await page.locator(':focus').getAttribute('data-location-choice'),'area:oost-belgie');
      await page.keyboard.press('Enter');
    } else await activate(page.getByRole('button',{name:'Oost-België, streek',exact:true}));
    assert.deepEqual((await page.locator('.city-card:visible').evaluateAll(cards=>cards.map(card=>card.dataset.citySlug))).sort(),
      ['eupen','malmedy','sankt-vith']);
    assert.equal(new URL(page.url()).searchParams.get('streek'),'oost-belgie');
    await page.goto(origin+'/kalender/?maand=2026-12&dag=2026-12-13&streek=oost-belgie');
    await page.getByRole('button',{name:'Verwijder Oost-België'}).waitFor();
    const eastCities=(await page.locator('.calendar-event-city').evaluateAll(links=>links.map(link=>link.pathname.split('/')[2]))).sort();
    assert.deepEqual([...new Set(eastCities)],['eupen','malmedy','sankt-vith']);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    await page.close();
  }
  console.log('Location search Chromium: keyboard, mobile, overlapping places, shared URLs, calendar and map-selection hook, 1440/390/320.');
} finally { await browser?.close(); server.kill(); }
