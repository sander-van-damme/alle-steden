import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, symlink } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { activate, build, desktop, downloadGpx, loc, openAdvanced, phone, selected, wirePage, withPlanner, chooseEnd, chooseDate, setTarget, proceed, back } from './planner-browser-support.mjs';

const customDomain = process.env.PAGES_CUSTOM_DOMAIN === '1';
const prefix = customDomain ? '' : '/alle-steden';
const port = Number(process.env.GITHUB_PAGES_TEST_PORT ?? 4181);
const local = 'http://127.0.0.1:' + port;
const mount = await mkdtemp(resolve(tmpdir(), 'alle-steden-pages-'));
if (!customDomain) await symlink(resolve('dist-pages'), resolve(mount, 'alle-steden'), 'dir');
const status = (path) => new Promise((resolve) => {
  const req = request(local + path, { method: 'HEAD' }, (response) => {
    response.resume();
    response.once('end', () => resolve(response.statusCode));
  });
  req.once('error', () => resolve(0));
  req.end();
});
const staticServer = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', customDomain ? resolve('dist-pages') : mount], { stdio: 'ignore' });
try {
  for (let attempt = 0; ; attempt++) {
    if (await status(prefix + '/') === 200) break;
    assert.ok(attempt < 25, 'static project server becomes ready');
    await delay(100);
  }
  // Use the static server, not scripts/preview.mjs (which can execute Functions).
  process.env.PLANNER_PREVIEW_URL = local;
  assert.equal(await status('/api/city-live?city=gent&source=flanders'), 404);
  await withPlanner(0, async (browser) => {
    for (const layout of [desktop, phone]) {
      const page = await browser.newPage(layout);
      await page.clock.setFixedTime(new Date("2026-11-28T12:00:00Z"));
      const requests = [];
      page.on('request', (request) => requests.push(new URL(request.url())));
      const calls = await wirePage(page, { travel: () => ({ length: 21_463 }), services: () => ({ empty: true }) });
      const response = await page.goto(local + prefix + '/');
      assert.equal(response.status(), 200);
      if (customDomain) {
        assert.equal(await page.locator('.pages-preview, meta[name=robots]').count(), 0);
        const stylesheet = await page.locator('link[rel=stylesheet][href^="/assets/"]').first().getAttribute('href');
        assert.equal(await status(stylesheet), 200);
        assert.equal(await status('/alle-steden' + stylesheet), 404);
        const privacy = await page.request.get(local + '/privacy/');
        assert.match(await privacy.text(), /GitHub Pages ontvangt je IP-adres/);
      } else {
        assert.match(await page.locator('.pages-preview').innerText(), /Niet alle live gegevens en controles zijn beschikbaar/u);
        assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), 'https://allesteden.bysander.net/');
        assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex');
      }
      await page.getByRole('heading',{name:'Plan je route'}).waitFor();
      await activate(page,page.getByRole('link',{name:'Bekijk alle steden'}));
      await page.waitForURL(local + prefix + '/steden/');
      assert.equal(await page.locator('#query').count(),0);
      const card = page.locator('[data-city-slug="aat"] > a');
      const mapPin = page.locator('[data-city-pin="aat"]');
      for (const target of [card, mapPin]) assert.equal(await target.getAttribute('href'), prefix + '/steden/aat/');
      await activate(page, card);
      await page.waitForURL(local + prefix + '/steden/aat/');
      assert.equal(new URL(page.url()).pathname, prefix + '/steden/aat/');
      if (!customDomain) assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), 'https://allesteden.bysander.net/steden/aat/');

      const verified = page.locator('a[data-link-source=static][data-link-id]').first();
      const external = await verified.getAttribute('href');
      await page.route(external, (route) => route.fulfill({ body: 'Oorspronkelijke bron' }));
      await activate(page, verified);
      await page.waitForURL(external);
      assert.equal(page.url(), external, 'an eligible source link remains normal without link checking');
      await page.goBack();

      await activate(page, page.getByRole('link', { name: 'Route maken', exact: true }));
      await page.waitForURL((url) => url.pathname === prefix + '/planner/');
      assert.equal(new URL(page.url()).pathname, prefix + '/planner/');
      await page.locator(loc.build + ':enabled').waitFor();
      assert.equal(await page.locator('#visit-order li span').first().textContent(),'Aat');
      await page.locator('#itinerary-origin').fill('Aat');

      await page.locator('#itinerary-start').fill('Lessen'); await page.keyboard.press('Escape'); await page.locator('#visit-add').click(); await setTarget(page,24);
      await chooseDate(page,'2026-11-29');
      await build(page);
      const trip = selected(page);
      await trip.waitFor();
      const gpx = await downloadGpx(page);
      assert.ok(gpx.points.length >= 3);
      await trip.getByText('RAVeL · Controle onvolledig', { exact: true }).waitFor();
      await trip.locator('[data-itinerary-rail] a[href*="/steden/"]').first().waitFor();
      const cityLinks = await trip.locator('a[href*="/steden/"]').evaluateAll((links) => links.map((a) => a.pathname));
      assert.ok(cityLinks.length > 0 && cityLinks.every((path) => path.startsWith(prefix + '/steden/')));

      await activate(page, page.getByRole('navigation', { name: 'Hoofdnavigatie' }).getByRole('link', { name: 'Kalender' }));
      await page.waitForURL(local + prefix + '/kalender/');
      assert.equal(new URL(page.url()).pathname, prefix + '/kalender/');
      await page.goto(local + prefix + '/kalender/?maand=2026-12&stad=gent');
      await page.locator('#calendar-grid .calendar-day-count').first().waitFor();
      assert.equal(await page.locator('#calendar-month').textContent(), 'december 2026');
      const agendaCity = page.locator('.calendar-event-city').first();
      await agendaCity.waitFor();
      assert.equal(await agendaCity.getAttribute('href'), prefix + '/steden/gent/');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), layout.viewport.width);

      const localPaths = requests.filter(({ origin }) => origin === local).map(({ pathname }) => pathname);
      assert.ok(localPaths.every((path) => customDomain ? !path.startsWith('/alle-steden/') && !path.startsWith('/api/') : path.startsWith(prefix + '/')), localPaths.join(', '));
      assert.ok(localPaths.includes(prefix + '/assets/city-municipal-boundaries.json'));
      assert.ok(localPaths.includes(prefix + '/calendar-data.json') && localPaths.includes(prefix + '/planner-data.json'));
      assert.equal(calls.notices.length, 0);
      assert.ok(calls.routes.length > 0);
      assert.deepEqual(calls.errors, []);
      await page.close();
    }
  });
  console.log('Static GitHub Pages: homepage, city, external links, calendar, routed GPX and no local API requests (desktop/mobile).');
} finally {
  staticServer.kill();
  await rm(mount, { recursive: true, force: true });
}
