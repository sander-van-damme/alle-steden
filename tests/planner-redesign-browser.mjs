import assert from 'node:assert/strict';
import {withPlanner, wirePage, desktop, phone, setTarget, downloadGpx} from './planner-browser-support.mjs';
await withPlanner(4819,async(browser,url)=>{
  for(const config of [phone,desktop]){
    const walking=config===phone;
    const page=await browser.newPage(config);
    page.setDefaultTimeout(9500);
    const release=Promise.withResolvers();
    await page.emulateMedia({reducedMotion:walking?'reduce':'no-preference'});
    const calls=await wirePage(page,{travel:async()=>{await release.promise;return {length:walking?20000:34000};}});
    await page.goto(url);
    await page.locator('#itinerary-build:enabled').waitFor();
    if(process.env.REVIEW_SHOTS)await page.screenshot({path:process.env.REVIEW_SHOTS+'/bocht-form-'+config.viewport.width+'.png'});
    await page.locator('#itinerary-origin').fill(walking?'Gent':'Aat');
    await page.keyboard.press('Escape');
    if(walking)await page.getByText('Wandelen',{exact:true}).tap();
    else {
      for(const name of ['Geraardsbergen','Lessen']){
        await page.locator('#itinerary-start').fill(name);
        await page.keyboard.press('Escape');
        await page.locator('#visit-add').click();
      }
      await page.getByRole('button',{name:'Omhoog Lessen'}).press('Enter');
      assert.equal(await page.locator('#visit-order li span').first().textContent(),'Lessen');
    }
    await setTarget(page,walking?20:34);
    await page.locator('#itinerary-date').fill('2026-12-05');
    await page.locator('#itinerary-build').click();
    const loader = page.locator('#planner-itinerary-form .itinerary-loading');
    await loader.waitFor();
    assert.equal(await loader.getAttribute('data-frame'),walking?'walk':'cycle');
    assert.equal(await loader.getAttribute('aria-hidden'),'true');
    const loaderBounds=await loader.boundingBox();
    const submitBounds=await page.locator('#itinerary-build').boundingBox();
    assert.ok(Math.abs(loaderBounds.y-submitBounds.y)<18 && loaderBounds.x>submitBounds.x,
      'The loader stays beside the tapped button on desktop and mobile');
    const status = page.locator('#planner-itinerary-status');
    assert.equal(await status.getAttribute('role'),'status');
    assert.match(await status.textContent(),walking?/Wandelroute zoeken/:/Fietsroute zoeken/);
    if(walking) {
      assert.equal(await loader.locator('svg').evaluate(el=>getComputedStyle(el).animationName),'none');
      await page.locator('#itinerary-origin').fill('Eeklo');
      await loader.waitFor({state:'hidden'});
      assert.match(await status.textContent(),/Instellingen gewijzigd/);
      await page.locator('#itinerary-origin').fill('Gent');
      await page.keyboard.press('Escape');
      await page.locator('#itinerary-build').click();
      await loader.waitFor();
      assert.equal(await loader.getAttribute('data-frame'),'walk');
    } else {
      await page.locator('#planner-itinerary-form .itinerary-loading[data-frame="museum"]').waitFor();
      assert.match(await loader.innerText(),/museum/);
      await page.locator('#planner-itinerary-form .itinerary-loading[data-frame="nature"]').waitFor();
      assert.match(await loader.innerText(),/groen/);
      assert.match(await status.textContent(),/Fietsroute zoeken/);
    }
    if(process.env.REVIEW_SHOTS)await page.screenshot({path:process.env.REVIEW_SHOTS+'/bocht-laden-'+config.viewport.width+'.png'});
    release.resolve();
    try {await page.locator('#planner-itinerary-result:visible').waitFor();}
    catch(error){console.log(calls.errors,await page.locator('#planner-itinerary-status').innerText(),calls.routes.length);throw error;}
    assert.ok(await loader.isHidden());
    const edit=page.getByRole('button',{name:'Wijzigen',exact:true});
    assert.ok(await edit.isVisible());
    assert.ok(await edit.evaluate(el=>el.getBoundingClientRect().height>=44));
    const result = page.locator('#planner-itinerary-result');
    assert.ok(await result.evaluate(el=>el===document.activeElement &&
      el.getBoundingClientRect().top>=0 && el.getBoundingClientRect().top<innerHeight/2));
    await page.keyboard.press('Shift+Tab');
    assert.ok(await edit.evaluate(el=>el===document.activeElement));
    await page.keyboard.press('Tab');
    assert.ok(await result.evaluate(el=>el.contains(document.activeElement)));
    const summary=page.locator('#itinerary-edit-summary');
    assert.match(await summary.innerText(),walking?/Gent · Wandelen · 20 km/:/Aat · Fietsen · 34 km/);
    assert.ok(await summary.evaluate(el=>el.tagName==='P'&&!el.closest('button')));
    assert.equal(await edit.getAttribute('aria-controls'),'planner-itinerary-form');
    assert.ok(await page.locator('.planner-featured').isHidden());
    if(process.env.REVIEW_SHOTS)await page.screenshot({path:process.env.REVIEW_SHOTS+'/bocht-resultaat-'+config.viewport.width+'.png'});
    const styles = await result.evaluate((el) => {
      const stroke = getComputedStyle(el.querySelector('.route-map-line-0')).stroke;
      const download = el.querySelector('.route-view-gpx');
      return { stroke, download:getComputedStyle(download).backgroundColor,
        height:download.getBoundingClientRect().height,
        endpoints:[...el.querySelectorAll('.route-pin-city[data-route-marker="A"] circle, .route-pin-city[data-route-marker="B"] circle')].map((node)=>{
          const style=getComputedStyle(node);
          return node.closest('[data-route-marker]').dataset.routeMarker==='A'?style.stroke:style.fill;
        }) };
    });
    assert.equal(styles.download, styles.stroke);
    assert.ok(styles.height >= 44);
    assert.ok(styles.endpoints.length > 0 && styles.endpoints.every((fill)=>fill === styles.stroke));
    await downloadGpx(page);
    if(walking)await edit.tap();else await edit.press('Enter');
    assert.ok(await summary.isHidden());
    assert.ok(await page.locator('#itinerary-origin').evaluate(el=>el===document.activeElement));
    assert.deepEqual(calls.errors,[]);
    console.log(config.viewport.width,await page.locator('.itinerary-route-metrics').innerText());
    await page.close();
  }
});
