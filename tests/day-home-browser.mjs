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
    assert.equal(await featured.evaluate(section=>getComputedStyle(section).backgroundColor),'rgb(226, 234, 219)');
    assert.equal(await featured.locator('.featured-city-map').first().evaluate(map=>getComputedStyle(map).backgroundColor),'rgb(246, 248, 241)');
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
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).backgroundColor),'rgb(240, 243, 233)');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),device.viewport.width);
    const searches=[];
    const originField=page.getByRole('combobox',{name:'Vanwaar vertrek je?'});
    await page.route('https://gisco-services.ec.europa.eu/addressapi/search?**',route=>{
      searches.push(route.request());
      return route.fulfill({headers:{'access-control-allow-origin':'*'},json:{results:[
        {L0:'BE',TF:'BOTERMARKT',LD:'1',PC:'9000',L2:'GENT',XY:[3.72529,51.05449]},
        {L0:'NL',TF:'BOTERMARKT',LD:'1',PC:'9000',L2:'Anders',XY:[3.71,51.05]},
      ]}});
    });
    await originField.fill('Botermarkt 1 G');
    const suggestion=page.getByRole('option',{name:/Botermarkt 1, 9000 Gent/});
    await suggestion.waitFor();
    assert.ok(await page.locator('#itinerary-location-note').isVisible());
    assert.equal(await page.getByRole('option',{name:/Anders/}).count(),0);
    await activate(page,suggestion);
    assert.equal(await originField.inputValue(),'Botermarkt 1, 9000 Gent');
    await proceed(page); await chooseStart(page,'Ath'); await chooseEnd(page,'Lessines'); await setTarget(page,20);
    await build(page);
    await selected(page).waitFor({timeout:45000});
    assert.equal(addresses.length,0);
    assert.ok(searches.length>=1);
    assert.equal(searches[0].headers().referer,undefined);
    const track=await downloadGpx(page);
    assert.doesNotMatch(track.xml,/Botermarkt|3\.72529|51\.05449/);
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    assert.equal(new URL(page.url()).pathname,'/');
    addressAvailable=false;
    await back(page); await originField.fill('Botermarkt 1, 9000'); await proceed(page);
    await build(page);
    await selected(page).getByText(/Hieronder staat alleen je route/).waitFor();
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
    const stepTwo=page.locator('#itinerary-step-two');
    assert.equal(await stepTwo.locator('a').count(),0,'route inputs do not carry source or privacy links');
    assert.doesNotMatch(await stepTwo.textContent(),/BRouter|OpenStreetMap|iRail|coördinaten|Privacy/u);
    assert.equal(await page.locator('#itinerary-coordinate-note').count(),0);
    const credits=page.getByRole('region',{name:'Bronnen',exact:true});
    assert.equal(await credits.count(),1);
    assert.equal(await credits.getByRole('link',{name:'BRouter',exact:true}).count(),1);
    const creditLayout=await page.locator('#planner-credits').evaluate(list=>{
      const rows=[...list.querySelectorAll('li:not([hidden])')];
      return {labels:rows.map(row=>row.querySelector('a').textContent),
        separators:rows.map(row=>row.querySelector('[data-credit-separator]').textContent),
        afterPlanner:Boolean(document.querySelector('#planner-itinerary').compareDocumentPosition(list)&Node.DOCUMENT_POSITION_FOLLOWING)};
    });
    assert.ok(creditLayout.afterPlanner);
    assert.deepEqual(creditLayout.labels,[...creditLayout.labels].sort((a,b)=>a.localeCompare(b,'nl-BE')));
    assert.deepEqual(creditLayout.separators,creditLayout.labels.map((_,i)=>i===creditLayout.labels.length-1?'':', '));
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
