import assert from 'node:assert/strict';
import { withPlanner, desktop, phone, wirePage, gotoPlanner, build, loc, selected, chooseEnd, chooseStart, chooseDate, setTarget, proceed, back, activate, downloadGpx } from './planner-browser-support.mjs';

await withPlanner(4219,async(browser,origin)=>{
  for(const device of [desktop,phone]){
    const context=await browser.newContext({...device,geolocation:{longitude:3.72529,latitude:51.05449}});
    await context.grantPermissions(['geolocation'],{origin});
    const page=await context.newPage();
    const addresses=[];
    let addressAvailable=true;
    const calls=await wirePage(page,{travel:()=>({length:20_000}),pois:()=>({empty:true}),services:()=>({empty:true})});
    await page.route('https://best.pr.fedservices.be/**',route=>{
      addresses.push(route.request().url());
      if(!addressAvailable)return route.fulfill({status:503,headers:{'access-control-allow-origin':'*'}});
      return route.fulfill({headers:{'access-control-allow-origin':'*'},json:{items:[{
        status:'current',isOfficiallyAssigned:true,addressPosition:{wgs84:{long:3.72529,lat:51.05449}}
      }]}});
    });
    await gotoPlanner(page,origin,'/');
    assert.equal(await page.getByRole('heading',{level:1}).innerText(),'Plan je route');
    const headingTypeface=await page.locator('h1').evaluate(async heading=>{
      const family='Barlow Semi Condensed';
      const faces=await document.fonts.load('700 1rem "'+family+'"',heading.textContent);
      return {selected:getComputedStyle(heading).fontFamily.startsWith('"'+family+'"'),
        loaded:faces.some(face=>face.family.replaceAll('"','')===family&&face.status==='loaded'),
        bodyUnchanged:!getComputedStyle(document.body).fontFamily.includes(family)};
    });
    assert.deepEqual(headingTypeface,{selected:true,loaded:true,bodyUnchanged:true});
    assert.equal(await page.getByRole('link',{name:'Bekijk alle steden'}).getAttribute('href'),'/steden/');
    const featured=page.getByRole('region',{name:'Een paar steden om te beginnen'});
    const palette=await featured.evaluate(section=>{
      const root=document.documentElement;
      const probe=document.createElement('span');
      probe.hidden=true;root.append(probe);
      const resolve=token=>{
        probe.style.backgroundColor='var('+token+')';
        return getComputedStyle(probe).backgroundColor;
      };
      const value={
        paper:resolve('--paper'), surface:resolve('--brand-surface'),
        document:getComputedStyle(root).backgroundColor,
        featured:getComputedStyle(section).backgroundColor,
        map:getComputedStyle(section.querySelector('.featured-city-map')).backgroundColor,
      };
      probe.remove();return value;
    });
    assert.notEqual(palette.paper,palette.surface);
    assert.equal(palette.document,palette.paper);
    assert.equal(palette.featured,palette.surface);
    assert.equal(palette.map,palette.paper);
    const portraits=await featured.locator('.planner-featured-list li a').evaluateAll(links=>links.map(a=>{
      const map=a.querySelector('svg.featured-city-map'), dot=map.querySelector('circle');
      return {href:a.getAttribute('href'), name:a.querySelector('strong').textContent,
        highlight:a.querySelector('small').textContent, outline:map.querySelector('.featured-city-outline').getAttribute('d'),
        centre:[Number(dot.getAttribute('cx')),Number(dot.getAttribute('cy'))], hidden:map.getAttribute('aria-hidden'),
        height:a.getBoundingClientRect().height};
    }));
    assert.deepEqual(portraits.map(x=>x.href),['/steden/aat/','/steden/gent/','/steden/namen/','/steden/oostende/']);
    assert.deepEqual(portraits.map(x=>x.highlight),['Stadhuis aan de Grote Markt','Het Gravensteen','Het belfort','Sint-Petrus-en-Pauluskerk']);
    assert.equal(new Set(portraits.map(x=>x.outline)).size,4);
    assert.equal(await featured.locator('.arrow').count(),1);
    assert.equal(await featured.getByRole('link',{name:'Bekijk alle steden'}).locator('.arrow').count(),1);
    assert.ok((await featured.locator('.featured-city-name').evaluateAll(names=>names.map(n=>getComputedStyle(n).textDecorationLine))).every(line=>line==='underline'));
    assert.ok(portraits.every(x=>x.height>=44&&x.hidden==='true'&&/^M[0-9]/.test(x.outline)&&
      x.centre[0]>0&&x.centre[0]<216&&x.centre[1]>0&&x.centre[1]<90));
    assert.ok(await page.getByRole('region',{name:'Bronnen'}).getByRole('link',{name:/NGI/}).isVisible());
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),device.viewport.width);
    const searches=[];
    const originField=page.getByRole('combobox',{name:'Waar begin je te fietsen of wandelen?'});
    await page.route('https://gisco-services.ec.europa.eu/addressapi/search?**',route=>{
      searches.push(route.request());
      if(new URL(route.request().url()).searchParams.get('q')==='Veldstr Gent')
        return route.fulfill({headers:{'access-control-allow-origin':'*'},json:{results:[]}});
      return route.fulfill({headers:{'access-control-allow-origin':'*'},json:{results:[
        {L0:'BE',TF:'BOTERMARKT',LD:'1',PC:'9000',L2:'GENT',XY:[3.72529,51.05449]},
        {L0:'NL',TF:'BOTERMARKT',LD:'1',PC:'9000',L2:'Anders',XY:[3.71,51.05]},
      ]}});
    });
    await page.route('https://geo.api.vlaanderen.be/geolocation/v4/Location?**',route=>
      route.fulfill({headers:{'access-control-allow-origin':'*'},json:{LocationResult:[
        {LocationType:'basisregisters_straat',Thoroughfarename:'Veldstraat',Zipcode:'9000',Municipality:'Gent',
          Location:{Lon_WGS84:3.722,Lat_WGS84:51.052}},
      ]}}));
    await originField.fill('Veldstr Gent');
    const street=page.getByRole('option',{name:/Veldstraat, 9000 Gent/});
    await street.waitFor();
    assert.match(await street.innerText(),/Straat · bij benadering/u);
    await activate(page,street);
    await proceed(page);
    await back(page);
    await originField.fill('Botermarkt 1 G');
    const suggestion=page.getByRole('option',{name:/Botermarkt 1, 9000 Gent/});
    await suggestion.waitFor();
    assert.ok(await page.locator('#itinerary-location-note').isVisible());
    assert.equal(await page.getByRole('option',{name:/Anders/}).count(),0);
    await activate(page,suggestion);
    assert.equal(await originField.inputValue(),'Botermarkt 1, 9000 Gent');
    await proceed(page); await setTarget(page,20);
    await build(page);
    await selected(page).waitFor({timeout:45000});
    assert.equal(addresses.length,0);
    assert.ok(searches.length>=1);
    assert.equal(searches[0].headers().referer,undefined);
    const track=await downloadGpx(page,{minimumPoints:2});
    assert.ok(calls.routes.some(({via})=>Math.abs(via[0][0]-3.72529)<.00002&&Math.abs(via[0][1]-51.05449)<.00002));
    assert.ok(track.points.every(([lon,lat])=>Math.hypot((lon-3.72529)*70,(lat-51.05449)*111)>.5));
    assert.doesNotMatch(track.xml,/Botermarkt/);
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    assert.equal(new URL(page.url()).pathname,'/');
    addressAvailable=false;
    await back(page); await originField.fill('Botermarkt 1, 9000'); await proceed(page);
    await build(page);
    await page.locator('#planner-itinerary-status[data-state=error]').waitFor();
    assert.equal(addresses.length,1);
    await back(page); await originField.fill('');
    await activate(page,page.getByRole('option',{name:'Gebruik mijn huidige locatie'}));
    await page.waitForFunction(()=>document.querySelector('#itinerary-origin').value==='Je huidige locatie');
    const before=addresses.length;
    await proceed(page);
    assert.ok(!await page.locator('#itinerary-departure').isVisible());
    await chooseDate(page,'2026-11-28');
    assert.ok(await page.locator('#itinerary-departure').isVisible());
    await build(page);
    await selected(page).waitFor({timeout:45000});
    assert.equal(addresses.length,before);
    assert.deepEqual(calls.errors,[]);
    await page.getByRole('navigation',{name:'Hoofdnavigatie'}).getByRole('link',{name:'Steden'}).click();
    await page.getByRole('heading',{name:'Steden van België',exact:true}).waitFor();
    await activate(page,page.getByRole('button',{name:'Aat als bezocht markeren',exact:true}));
    await page.locator('[data-city-pin=aat][data-visit-marked]').waitFor();
    await page.reload();
    await page.locator('[data-city-pin=aat][data-visit-marked]').waitFor();
    await context.close();
  }
});
console.log('Homepage, disclosed address and optional device location, GPX with no private origin, and city visit persistence on desktop and mobile.');
