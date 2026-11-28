import assert from 'node:assert/strict';
import { withPlanner,desktop,phone,wirePage,gotoPlanner,loc,activate,chooseEnd,openAdvanced,build,selected,downloadGpx,near } from './planner-browser-support.mjs';
await withPlanner(4192,async(browser,origin)=>{
  await Promise.all([desktop,phone].map(async device=>{
    const page=await browser.newPage(device);
    const calls=await wirePage(page,{travel:({url})=>({length:({
      trekking:24_000,fastbike:58_000,'hiking-beta':25_000,
    })[url.searchParams.get('profile')]})});
    const railApi=[];
    page.on('request',request=>{if(new URL(request.url()).hostname==='api.irail.be')railApi.push(request.url());});
    await gotoPlanner(page,origin,'/');
    const leaves=page.locator('#itinerary-origin');
    assert.equal(await page.locator(loc.date).inputValue(),'');
    assert.equal(await page.getByRole('radio',{name:'Fietsen',exact:true}).isChecked(),true);
    assert.ok((await page.locator('.itinerary-mode span').first().boundingBox()).height>=44);
    assert.equal(await page.locator('.itinerary-mode svg[aria-hidden="true"]').count(),3);
    const edge = await page.locator('.itinerary-mode span').last().evaluate(el => {
      const channel = v => (v/=255) <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4;
      const luma = color => color.match(/\d+/g).slice(0,3).map(Number).map(channel)
        .reduce((v,n,i)=>v+n*[.2126,.7152,.0722][i],0);
      const bg = luma(getComputedStyle(document.documentElement).backgroundColor);
      const fg = luma(getComputedStyle(el).borderTopColor);
      return (Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05);
    });
    assert.ok(edge>=3, 'the inactive mobility choice has a visible boundary against sage');
    await leaves.fill('Gent');
    await openAdvanced(page);
    await page.locator('#itinerary-via-first').fill('Deinze');
    await chooseEnd(page,'tielt');
    await page.locator('.itinerary-mode').filter({hasText:'Wandelen'}).locator('span').click();
    assert.ok(await page.getByRole('radio',{name:'Wandelen',exact:true}).isChecked());
    assert.equal(await page.getByRole('slider',{name:'Maximale wandelafstand',exact:true}).getAttribute('aria-valuetext'),'12 km');
    assert.equal(await page.locator(loc.max).getAttribute('max'),'40');
    assert.equal(await page.locator('.itinerary-slider-breakpoint:visible').count(),0);
    await page.locator(loc.max).fill('35');
    await build(page);
    const trip=selected(page);
    await trip.locator('.route-view').waitFor({timeout:45_000});
    assert.equal(await trip.getAttribute('data-mode'),'walk');
    const jump=page.getByRole('link',{name:'Bekijk je route'});
    assert.ok((await jump.boundingBox()).height>=44);
    assert.ok(await jump.evaluate(a=>a.nextElementSibling?.id==='itinerary-advanced'));
    assert.equal(await page.locator(loc.status).innerText(),'Je route is klaar.');
    if(device===phone)await jump.tap();
    else await jump.press('Enter');
    const target=page.getByRole('region',{name:'Je route',exact:true});
    assert.ok(await target.evaluate(el=>el===document.activeElement && el.getBoundingClientRect().top<innerHeight/2));

    assert.equal(await trip.getAttribute('data-selected-date'),null);
    assert.match(await trip.locator('.itinerary-route-metrics').innerText(),/Wandelen.*wandelen/);
    assert.equal(await trip.locator('[data-itinerary-rail]').count(),0);
    assert.match(await trip.innerText(),/Zonder datum worden openingsuren/);
    assert.deepEqual(railApi,[]);
    assert.ok(calls.routes.every(({url})=>url.searchParams.get('profile')==='hiking-beta'));
    const walkGpx=await downloadGpx(page);
    assert.match(walkGpx.xml,/<type>walking<\/type>/);
    const walkVia=calls.routes[0].via;
    assert.equal(walkVia.length,3);
    assert.ok(near(walkGpx.points[0],walkVia[0])&&near(walkGpx.points.at(-1),walkVia.at(-1)));
    await page.locator('.itinerary-mode').filter({hasText:'Wielrennen'}).locator('span').click();
    assert.ok(!(await jump.isVisible()));
    assert.equal(await page.locator(loc.max).inputValue(),'100');
    assert.equal(await page.locator(loc.max).getAttribute('max'),'500');
    assert.equal(await page.locator('.itinerary-slider-breakpoint:visible').count(),2);
    await build(page);
    await trip.locator('.route-view').waitFor({timeout:45_000});
    assert.equal(await trip.getAttribute('data-mode'),'road');
    assert.match((await downloadGpx(page)).xml,/BRouter Fastbike/);
    assert.ok(calls.routes.some(({url})=>url.searchParams.get('profile')==='fastbike'));
    assert.ok(!(await page.locator('#itinerary-departure').isVisible()));
    await page.locator('.itinerary-mode').filter({hasText:'Fietsen'}).locator('span').click();
    assert.equal(await page.locator(loc.max).inputValue(),'45');
    assert.equal(await page.locator(loc.max).getAttribute('max'),'500');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),device.viewport.width);
    if(process.env.PLANNER_MOBILITY_SCREENSHOT) {
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.screenshot({path:process.env.PLANNER_MOBILITY_SCREENSHOT+'-'+device.viewport.width+'.png'});
    }
    if(device===phone) {
      await page.setViewportSize({width:320,height:844});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
    }
    assert.deepEqual(calls.errors,[]);
    await page.close();
    console.log(device.viewport.width+': three modes, real profile selection, ordered route via a city, undated safety, GPX, no overflow.');
  }));
});
