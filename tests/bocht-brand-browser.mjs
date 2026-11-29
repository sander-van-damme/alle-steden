import assert from 'node:assert/strict';
import {withPlanner, desktop, phone} from './planner-browser-support.mjs';

const widths=[{...phone,viewport:{width:320,height:760}},phone,desktop];
const views=[
  ['home','/','Plan je route'], ['planner','/planner/','Routeplanner'],
  ['steden','/steden/','Steden van België'], ['stad','/steden/s-gravenbrakel/',/Gravenbrakel/i],
  ['foto','/steden/gent/','Gent'], ['kalender','/kalender/?maand=2026-12','Kalender'],
  ['over','/over/',/Over/], ['privacy','/privacy/',/Privacy/], ['voorwaarden','/gebruiksvoorwaarden/',/Gebruiksvoorwaarden/],
];
const rel=(arr)=>arr.reduce((sum,value,i)=>sum+[.2126,.7152,.0722][i]*(value/255<=.04045?value/255/12.92:((value/255+.055)/1.055)**2.4),0);
function contrast(a,b){
  const toRgb=s=>s.match(/\d+/g).slice(0,3).map(Number);
  const [light,dark]=[rel(toRgb(a)),rel(toRgb(b))].sort((x,y)=>y-x);
  return (light+.05)/(dark+.05);
}

await withPlanner(4826,async(browser,origin)=>{
  let mark;
  for (const config of widths) {
    const live=Boolean(process.env.PLANNER_PREVIEW_URL);
    const page=await browser.newPage({...config,ignoreHTTPSErrors:live});
    const width=config.viewport.width;
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    if(!live)await page.route(/^https?:\/\/(?!127\.0\.0\.1(?::|\/))/,route=>route.abort());
    for (const [type,path,heading] of views) {
      const response=await page.goto(origin+path,{waitUntil:'domcontentloaded'});
      assert.equal(response.status(),200,path);
      assert.ok(await page.getByRole('heading',{level:1,name:heading,exact:typeof heading==='string'}).isVisible(),path);
      const brand=page.locator('.top .brand-mark path');
      const shape=await brand.getAttribute('d');
      mark??=shape;
      assert.ok(mark&&shape===mark,path);
      assert.match(await page.locator('link[rel="icon"]').getAttribute('href'),/\/bocht\.svg$/);
      if(process.env.EXPECT_BOCHT_ASSET)assert.equal(await page.locator('link[href*="/'+process.env.EXPECT_BOCHT_ASSET+'/site.css"]').count(),1);
      const colors=await page.evaluate(()=>{
        const style=getComputedStyle(document.documentElement);
        const shell=getComputedStyle(document.querySelector('.top'));
        const active=document.querySelector('.top nav a[aria-current]');
        return [style.color,style.backgroundColor,shell.backgroundColor,active&&getComputedStyle(active).color];
      });
      assert.ok(contrast(colors[0],colors[1])>=4.5,path);
      if(colors[3])assert.ok(contrast(colors[3],colors[2])>=4.5,path);
      if(type==='kalender'){
        const date=page.locator('button[data-day="2026-12-05"]');
        await date.click();
        assert.ok(await page.locator('button.calendar-selected[data-day="2026-12-05"]').count()===1,path);
        await page.locator('#calendar-filter-toggle').click();
        assert.ok(await page.locator('#calendar-filters').isVisible(),path);
        await page.locator('#calendar-filter-toggle').click();
      }
      if(type==='stad')assert.ok(await page.getByRole('link',{name:'Route maken'}).isVisible(),path);
      if(type==='steden')assert.ok(await page.locator('.directory-map').isVisible(),path);
      if(type==='home')assert.ok(await page.locator('#itinerary-origin').isVisible(),path);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,path);
      if(width===320){
        await page.addStyleTag({content:'html{font-size:200%}'});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,path+' bij 200%');
      }
      if(process.env.REVIEW_SHOTS&&width>=390)
        await page.screenshot({path:process.env.REVIEW_SHOTS+'/'+type+'-'+width+'.png'});
    }
    assert.deepEqual(errors,[]);
    console.log('Gedeelde Bocht: '+width+' px, '+views.length+' pagina’s');
    await page.close();
  }
});
