import assert from 'node:assert/strict';
import {withPlanner,desktop,phone,wirePage,gotoPlanner,loc,chooseEnd,openAdvanced,build,selected,downloadGpx,
  near,proceed,back,setTarget,refine} from './planner-browser-support.mjs';
await withPlanner(4192,async(browser,origin)=>{
 await Promise.all([desktop,phone].map(async device=>{
    const page=await browser.newPage(device);
    const calls=await wirePage(page,{travel:({url})=>({length:({
      trekking:24_000,'hiking-beta':25_000,
    })[url.searchParams.get('profile')]})});
    const railApi=[];
    page.on('request',request=>{if(new URL(request.url()).hostname==='api.irail.be')railApi.push(request.url());});
    await gotoPlanner(page,origin,'/');
    const leaves=page.locator('#itinerary-origin');
    assert.equal(await page.getByRole('radio',{name:'Fietsen',exact:true}).isChecked(),true);
    assert.ok((await page.locator('.itinerary-mode span').first().boundingBox()).height>=44);
    assert.equal(await page.locator('.itinerary-mode svg[aria-hidden="true"]').count(),2);
    assert.equal(await page.getByRole('radio',{name:'Wielrennen'}).count(),0);
    await leaves.fill('Gent');
    await page.locator('.itinerary-mode').filter({hasText:'Wandelen'}).locator('span').click();
    assert.ok(await page.getByRole('radio',{name:'Wandelen',exact:true}).isChecked());
    await proceed(page);
    assert.equal(await page.locator(loc.target).getAttribute('aria-valuetext'),'8 kilometer');
    assert.equal(await page.locator('#itinerary-target-limit').innerText(),'40 km');
    assert.equal(await page.locator(loc.date).inputValue(),'');
    assert.equal(await page.locator('#itinerary-departure').isVisible(),false);
    await chooseEnd(page,'tielt');
    await setTarget(page,25); await build(page);
    const trip=selected(page);
    await trip.locator('.route-view').waitFor({timeout:45_000});
    assert.equal(await trip.getAttribute('data-mode'),'walk');
    const result=page.getByRole('region',{name:'Je route',exact:true});
    assert.ok(await page.locator("#edit-trip").evaluate(el=>el===document.activeElement));
    assert.equal(await trip.getAttribute('data-selected-date'),null);
    assert.match(await trip.locator('.itinerary-route-metrics').innerText(),/Wandelen.*wandelen/);
    await trip.getByText('Wandeling',{exact:true}).waitFor();
    assert.deepEqual(railApi,[]);
    assert.ok(calls.routes.every(({url})=>url.searchParams.get('profile')==='hiking-beta'));
    const walkGpx=await downloadGpx(page);
    assert.match(walkGpx.xml,/<type>walking<\/type>/);
    await back(page);
    await chooseEnd(page,'Deinze');
    if(device===phone){
      await page.getByRole('button',{name:'Verplaats Deinze',exact:true}).tap();
      await page.getByRole('button',{name:'A · Vóór Tielt',exact:true}).tap();
    }else await page.getByRole('button',{name:'Omhoog Deinze',exact:true}).click();
    await build(page);
    await trip.locator('.route-view').waitFor({timeout:45_000});
    const walkVia=calls.routes.find(({via})=>via.length===3)?.via;
    assert.ok(walkVia);
    const refinedGpx=await downloadGpx(page);
    assert.ok(near(refinedGpx.points[0],walkVia[0])&&near(refinedGpx.points.at(-1),walkVia.at(-1)));
    await back(page);
    await page.locator('.itinerary-mode').filter({hasText:'Fietsen'}).locator('span').click();
    await proceed(page);

    assert.equal(await page.locator(loc.target).getAttribute('aria-valuetext'),'30 kilometer');
    assert.equal(await page.locator('#itinerary-target-limit').innerText(),'500 km');
    await build(page);
    await trip.locator('.route-view').waitFor({timeout:45_000});
    assert.equal(await trip.getAttribute('data-mode'),'cycle');
    assert.ok(calls.routes.some(({url})=>url.searchParams.get('profile')==='trekking'));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),device.viewport.width);
    assert.deepEqual(calls.errors,[]); await page.close();
 }));
});
