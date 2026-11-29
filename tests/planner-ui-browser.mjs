import assert from 'node:assert/strict';
import {approxKm} from '../site/assets/planner-core.js';
import {withPlanner,desktop,phone,loc,wirePage,gotoPlanner,setTarget,build,selected,downloadGpx,chooseStart,
  chooseDate,chooseFinish,chooseEnd,proceed,back,activate,openAdvanced,refine,parsedKm,near} from './planner-browser-support.mjs';

await withPlanner(process.env.PLANNER_UI_PORT??4486,async(browser,origin)=>{
  for(const device of [desktop,phone]){
    const page=await browser.newPage(device);
    let long=false;
    const calls=await wirePage(page,{travel:({via})=>{
      if(!long)return {length:31_000};
      const pts=via.map(([lon,lat])=>({lon,lat}));
      return {length:Math.round(1240*pts.slice(1).reduce((sum,point,i)=>sum+approxKm(point,pts[i]),0))};
    }});
    await gotoPlanner(page,origin,'/');
    assert.ok(await page.getByRole('heading',{name:'Vertrekpunt'}).isVisible());
    assert.ok(await page.locator(loc.target).isVisible());
    assert.ok(!await page.locator(loc.advanced).isVisible());
    assert.equal(await page.locator('datalist').count(),0);
    const address=page.getByRole('combobox',{name:'Waar begin je te fietsen of wandelen?'});
    await address.fill('Gen');
    const city=page.getByRole('option',{name:'Gent Stad'});
    await city.waitFor();
    assert.ok((await city.boundingBox()).height>=44);
    assert.equal(await address.getAttribute('aria-expanded'),'true');
    if(device===phone)await activate(page,city);
    else {
      const expected=await city.getAttribute('id');
      for(let i=0;i<5&&await address.getAttribute('aria-activedescendant')!==expected;i++)await address.press('ArrowDown');
      assert.equal(await address.getAttribute('aria-activedescendant'),expected); await address.press('Enter');
    }
    assert.equal(await address.inputValue(),'Gent');
    await proceed(page);
    assert.ok(await address.isVisible());
    assert.ok(await page.locator(loc.start).isVisible());
    assert.ok(!await page.locator(loc.end).isVisible());
    assert.ok(await page.locator(loc.date).isVisible());
    assert.equal(await page.locator(loc.target).getAttribute('aria-valuetext'),'30 kilometer');
    assert.equal(await page.locator('#itinerary-target-limit').innerText(),'500 km');
    const firstCity=page.locator(loc.start);
    const firstError=page.locator('#itinerary-start-error');
    await chooseStart(page,'Onbekende stad'); await build(page);
    assert.equal(await firstCity.getAttribute('aria-invalid'),'true');
    assert.equal(await firstCity.getAttribute('aria-describedby'),'itinerary-start-error');
    assert.equal(await firstError.innerText(),'Kies een nieuwe stad uit de suggesties.');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'itinerary-start');
    const firstBox=await firstCity.boundingBox(), message=await firstError.boundingBox();
    assert.ok(message.y>=firstBox.y+firstBox.height && message.y-firstBox.y-firstBox.height<12);
    await chooseStart(page,'Gent');
    assert.equal(await firstCity.getAttribute('aria-invalid'),null);
    assert.equal(await firstError.isVisible(),false);
    await chooseDate(page,'2026-11-28');
    await chooseFinish(page,'loop');
    assert.ok(!await page.locator(loc.end).isVisible());
    await chooseEnd(page,'Deinze');
    await page.locator(loc.target).press('ArrowRight');
    assert.equal(await page.locator(loc.target).getAttribute('aria-valuetext'),'31 kilometer');
    await page.locator(loc.target).press('End');
    assert.equal(await page.locator(loc.target).getAttribute('aria-valuetext'),'500 kilometer');
    await setTarget(page,307);
    assert.equal(await page.locator('#itinerary-km-readout').innerText(),'± 300 km');
    assert.ok((await page.locator(loc.target).boundingBox()).height>=44);
    assert.ok((await page.locator(loc.build).boundingBox()).height>=44);
    assert.ok(!await page.locator(loc.advanced).isVisible());
    assert.equal(calls.routes.length,0);
    if(device===phone) {
      await page.setViewportSize({width:320,height:844});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
      await page.setViewportSize(device.viewport);
    }
    if(process.env.PLANNER_UI_SCREENSHOT)await page.screenshot({path:process.env.PLANNER_UI_SCREENSHOT+'-'+device.viewport.width+'.png'});
    await setTarget(page,30); await build(page);
    await selected(page).waitFor({timeout:35000});
    await openAdvanced(page);
    await page.getByRole('checkbox',{name:'Musea',exact:true}).uncheck();
    const routeCount=calls.routes.length;
    const initial=await downloadGpx(page); await refine(page);
    assert.equal(calls.routes.length,routeCount);
    const filtered=await downloadGpx(page); assert.deepEqual(filtered.points,initial.points);
    await back(page);
    assert.equal(await address.inputValue(),'Gent');
    await proceed(page);
    assert.equal(await page.locator('#visit-order li span').last().textContent(),'Deinze');

    assert.equal(await page.locator(loc.date).inputValue(),'2026-11-28');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),device.viewport.width);
    if(device===desktop){
      long=true;
      await page.getByRole('button',{name:'Verwijder Deinze'}).click();
      await chooseFinish(page,'loop'); await setTarget(page,480);
      await build(page); await selected(page).waitFor({timeout:35000});
      assert.ok(await parsedKm(page)>=360&&await parsedKm(page)<=500);
      assert.match(await selected(page).innerText(),/Dagetappes.*niet ingepland/);
      const track=await downloadGpx(page);
      assert.ok(near(track.points[0],track.points.at(-1)));
    }
    assert.deepEqual(calls.errors,[]);
    await page.close();
  }
  console.log('One page, inline city autocomplete, one target distance, post-result refinements, desktop and touch.');
});
