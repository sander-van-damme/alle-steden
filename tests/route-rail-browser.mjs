import assert from 'node:assert/strict';
import { withPlanner, desktop, phone, wirePage, cityEntry, openAdvanced, build, selected, loc, chooseEnd, chooseDate, setTarget, proceed, back } from './planner-browser-support.mjs';

await withPlanner(process.env.PLANNER_PREVIEW_PORT??4188,async(browser,origin)=>{
  for (const device of [desktop,phone]) {
    const page=await browser.newPage(device);
    const railCalls=[];
    page.on('request',request=>{
      if (/^https:\/\/(?:api\.)?irail\.be\//.test(request.url())) railCalls.push(request.url());
    });
    const calls=await wirePage(page,{services:()=>({empty:true}),pois:()=>({empty:true}),travel:()=>({length:20_000})});
    await page.route('https://api.irail.be/v1/connections?**', async route => {
      const params=new URL(route.request().url()).searchParams;
      const queryTime=params.get('time');
      const epoch=Date.parse('2026-11-26T'+queryTime.slice(0,2)+':'+queryTime.slice(2)+':00+01:00')/1000+600;
      const event=(name,at)=>({time:String(at),stationinfo:{id:params.get(name),name},vehicle:'BE.NMBS.IC100',delay:'0',canceled:'0'});
      const direct={departure:event('from',epoch),arrival:event('to',epoch+3600)};
      const connection=[direct];
      if (params.get('to')==='BE.NMBS.008886009') {
        const at=(time,vehicle,delay=0)=>({stationinfo:{id:'BE.NMBS.008814001',name:'Brussel-Zuid'},
          time:String(time),vehicle:'BE.NMBS.'+vehicle,platform:'10',delay:String(delay),canceled:'0'});
        const candidate=(arrivalAt,via)=>({...direct,arrival:event('to',epoch+arrivalAt),vias:{number:'1',via:[via]}});
        connection.unshift(
          candidate(3000,{arrival:at(epoch+1500,'IC100',60),departure:at(epoch+1560,'IC200')}),
          candidate(3600,{arrival:at(epoch+1500,'IC100'),departure:at(epoch+1530,'IC200')})
        );
        connection[2]={...direct,arrival:event('to',epoch+4200)};
      }
      await route.fulfill({headers:{'access-control-allow-origin':'*'},json:{connection}});
    });
    await cityEntry(page,origin,'aat');

    await chooseEnd(page,'lessen'); await setTarget(page,24);
    await chooseDate(page,'2026-11-26');
    await build(page);
    const trip=selected(page); await trip.waitFor({timeout:45_000});
    const panel=trip.locator('[data-itinerary-rail]');
    await panel.getByRole('heading',{name:'Je traject'}).waitFor();
    assert.equal(await panel.locator('details').count(),0);
    const start=panel.getByRole('link',{name:'Aat (Ath)',exact:true});
    await start.waitFor();
    const terug=new URL(await panel.getByRole('link',{name:'Lessen → Aat'}).getAttribute('href'));
    assert.equal(terug.searchParams.get('from'),'http://irail.be/stations/NMBS/008886504');
    assert.equal(terug.searchParams.get('to'),'http://irail.be/stations/NMBS/008886009');
    assert.equal(await panel.getByText('Heen met de trein',{exact:true}).count(),0);
    await panel.getByText(/Fietsplaats niet bevestigd/).waitFor();
    // The dated fixture has a routed connector to the return station.
    assert.ok(await panel.getByText('Einde fietsrit → station Lessen',{exact:true}).isVisible());
    assert.equal(await panel.getByText(/km vanaf einde · hemelsbreed/).count(),0);
    // Aat is a station option, not the first connector from the chosen origin.
    assert.ok(await panel.getByText(/km tot start · hemelsbreed/).isVisible());
    const markers=()=>panel.locator('.itinerary-rail-timeline > li').evaluateAll(rows=>rows.map(row=>{
      const dot=getComputedStyle(row,'::before'), line=getComputedStyle(row,'::after');
      return {diameter:parseFloat(dot.width),fill:dot.backgroundColor,border:dot.borderInlineStartColor,
        centre:parseFloat(dot.insetInlineStart)+parseFloat(dot.width)/2,
        lineCentre:parseFloat(line.insetInlineStart)+parseFloat(line.borderInlineStartWidth)/2,
        hasLine:line.content!=='none'};
    }));
    for(const mode of ['none','active']){
      await page.emulateMedia({forcedColors:mode});
      const dots=await markers();
      assert.ok(dots.length>2);
      assert.notEqual(dots[0].fill,dots[0].border);
      assert.equal(dots.at(-1).fill,dots.at(-1).border);
      assert.equal(dots[0].diameter,dots.at(-1).diameter);
      assert.ok(dots.slice(1,-1).every(dot=>dot.diameter<dots[0].diameter));
      assert.ok(dots.slice(0,-1).every(dot=>dot.hasLine && Math.abs(dot.centre-dot.lineCentre)<.1));
      assert.equal(dots.at(-1).hasLine,false);
    }
    await panel.locator('.itinerary-rail-timeline').evaluate(list=>{
      for (const row of [...list.children].slice(1)) row.remove();
    });
    const [only]=await markers();
    assert.notEqual(only.fill,only.border);
    assert.equal(only.hasLine,false);
    assert.ok(railCalls.length>0);
    assert.deepEqual(calls.errors,[]);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.close();
  }
  console.log('Day timeline: stations, route endpoints and return timetable plus no lookups before submission, mobile and desktop.');
});
