import assert from 'node:assert/strict';
import {withPlanner, wirePage, desktop, phone} from './planner-browser-support.mjs';

const tablet={ ...phone,viewport:{width:800,height:950} };
const rows=(page)=>page.locator('#visit-order > li');
const names=(page)=>rows(page).locator('.visit-name').allTextContents();
const grip=(page,name)=>page.getByRole('button',{name:'Verplaats '+name,exact:true});

async function touchMove(page,from,to,{cancel=false}={}){
  await grip(page,from).scrollIntoViewIfNeeded();
  const origin=await grip(page,from).boundingBox();
  const end=await grip(page,to).boundingBox();
  const x=origin.x+origin.width/2,y=origin.y+origin.height/2;
  const destination=end.y+(end.y>origin.y?.78:.22)*end.height;
  const cdp=await page.context().newCDPSession(page);
  try {
    const send=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
    await send('touchStart',{x,y});
    for(let i=1;i<=8;i++)await send('touchMove',{x,y:y+(destination-y)*i/8});
    const target=page.locator('#visit-order [data-drop]');
    await target.waitFor();
    await send(cancel?'touchCancel':'touchEnd');
  } finally {await cdp.detach();}
}
await withPlanner(4821,async(browser,url)=>{
  for(const config of [desktop, phone, tablet]) {
    const coarse=config!==desktop;
    const page=await browser.newPage(config);
    const calls=await wirePage(page);
    page.setDefaultTimeout(10000);
    await page.goto(url+'/planner/');
    await page.locator('#itinerary-build:enabled').waitFor();
    for(const name of ['Gent','Aalst','Lessen']){
      await page.locator('#itinerary-start').fill(name);
      await page.keyboard.press('Escape');
      await page.locator('#visit-add').click();
    }
    assert.deepEqual(await names(page),['Gent','Aalst','Lessen']);
    const arrows=page.locator('.visit-step-controls').first();
    assert.equal(await arrows.isVisible(),!coarse);
    assert.ok((await grip(page,'Gent').boundingBox()).width>=44);
    assert.equal(await grip(page,'Gent').evaluate(el=>getComputedStyle(el).touchAction),'none');
    assert.equal(await rows(page).first().locator('.visit-name').evaluate(el=>getComputedStyle(el).touchAction),'auto');
    if(coarse) {
      await touchMove(page,'Gent','Lessen',{cancel:true});
      assert.deepEqual(await names(page),['Gent','Aalst','Lessen']);
      assert.equal(await page.locator('#visit-order [data-dragging]').count(),0);
      await touchMove(page,'Gent','Lessen');
      assert.deepEqual(await names(page),['Aalst','Lessen','Gent']);
      await grip(page,'Gent').tap();
      await page.getByRole('button',{name:'A · Vóór Aalst',exact:true}).tap();
      assert.deepEqual(await names(page),['Gent','Aalst','Lessen']);
    }else{
      await grip(page,'Lessen').press('Enter');
      const choice=page.getByRole('button',{name:'A · Vóór Gent',exact:true});
      assert.ok(await choice.evaluate(el=>document.activeElement===el));
      await choice.press('Escape');
      assert.ok(await grip(page,'Lessen').evaluate(el=>document.activeElement===el));
      await page.getByRole('button',{name:'Omhoog Lessen',exact:true}).press('Enter');
      assert.deepEqual(await names(page),['Gent','Lessen','Aalst']);
      const source=await grip(page,'Aalst').boundingBox(), target=await rows(page).first().boundingBox();
      await page.mouse.move(source.x+source.width/2,source.y+source.height/2);
      await page.mouse.down();
      await page.mouse.move(source.x+source.width/2,target.y+target.height*.2,{steps:8});
      await page.mouse.up();
      assert.deepEqual(await names(page),['Aalst','Gent','Lessen']);
    }
    if(process.env.REVIEW_SHOTS){
      await rows(page).first().scrollIntoViewIfNeeded();
      await page.locator("#visit-order").screenshot({path:process.env.REVIEW_SHOTS+"/waypoints-"+config.viewport.width+".png"});
    }
    const remove=page.getByRole('button',{name:'Verwijder Gent',exact:true});
    await remove.click();
    assert.equal((await names(page)).includes('Gent'),false);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),config.viewport.width);
    assert.deepEqual(calls.errors,[]);
    console.log('Herordenen: '+config.viewport.width+' px, '+(coarse?'touch':'muis en toetsenbord'));
    await page.close();
  }
});
