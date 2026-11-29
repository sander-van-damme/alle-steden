import assert from 'node:assert/strict';
import {withPlanner, wirePage, desktop, phone, setTarget, downloadGpx} from './planner-browser-support.mjs';
await withPlanner(4819,async(browser,url)=>{
  for(const config of [phone,desktop]){
    const walking=config===phone;
    const page=await browser.newPage(config);
    page.setDefaultTimeout(9500);
    const calls=await wirePage(page,{travel:()=>({length:walking?20000:34000})});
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
    try {await page.locator('#planner-itinerary-result:visible').waitFor();}
    catch(error){console.log(calls.errors,await page.locator('#planner-itinerary-status').innerText(),calls.routes.length);throw error;}
    assert.ok(await page.locator('#edit-trip').isVisible());
    assert.ok(await page.locator('.planner-featured').isHidden());
    if(process.env.REVIEW_SHOTS)await page.screenshot({path:process.env.REVIEW_SHOTS+'/bocht-resultaat-'+config.viewport.width+'.png'});
    await downloadGpx(page);
    assert.deepEqual(calls.errors,[]);
    console.log(config.viewport.width,await page.locator('.itinerary-route-metrics').innerText());
    await page.close();
  }
});
