import { routeLoader } from './planner-loading.js';
import { mobilityFor } from './planner-mobility.js';
import { sitePath } from './site-paths.js';
import { getJson } from './sources.js';
import { geocodeDeparture } from './departure-origin.js';
import { findRoutePois } from './planner-routing.js';
import { generateDistanceRoutes } from './planner-itinerary.js';
import { bindItineraryEditor } from './planner-itinerary-ui.js';
import { renderRouteNotices, renderRouteView } from './planner-route-view.js';
import { localRouteServices } from './route-local-services.js';
import { findAntwerpToilets } from './antwerp-toilets.js';
import { findBrusselsToilets, mergeRouteFacilities } from './brussels-toilets.js';
import { findBrusselsPumps, mergeRoutePumps } from './brussels-pumps.js';
import { findBrusselsWater } from './brussels-water.js';
import { makeStopCandidates, pointAtKm, routeLegs, stopMinuteOptions } from './planner-chosen.js';

const form = document.querySelector('#planner-itinerary-form');
const status = document.querySelector('#planner-itinerary-status');
const result = document.querySelector('#planner-itinerary-result');
const showResult = document.querySelector('#itinerary-show-result');
const refinements = document.querySelector('#itinerary-refinements');
const refineStatus = refinements.querySelector('#itinerary-refine-status');
const baseLoader = routeLoader(status);
const refineLoader = routeLoader(refineStatus);

showResult.addEventListener('click', event => {
  event.preventDefault();
  result.focus();
  result.scrollIntoView({block:'start'});
});
const nf = new Intl.NumberFormat('nl-BE', { maximumFractionDigits:1 });
const fmt = value => nf.format(value);
const dayName = new Intl.DateTimeFormat('nl-BE',{day:'numeric',month:'long',weekday:'long',timeZone:'UTC'});
const abort = e => e?.name === 'AbortError';
let cities = [], search, selected;

function el(tag,text,className) {
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(className)node.className=className;
  return node;
}
function action(text,key,value='') {
  const button=el('button',text);
  button.type='button'; button.dataset[key]=value;
  return button;
}
function link(text,href) {
  const a=el('a',text); a.href=href; return a;
}
function setStatus(text,state='ready') {
  if (state !== 'loading') { baseLoader.stop(); refineLoader.stop(); }
  status.textContent=text; status.dataset.state=state;
}
function duration(value) {
  if(!Number.isFinite(value)||value<0)return '';
  const minutes=Math.round(value), hours=Math.floor(minutes/60), remain=minutes%60;
  return hours ? hours+' u'+(remain?' '+remain+' min':'') : minutes+' min';
}
function renderFacilityCredits(view) {
  const credits=[...document.querySelectorAll('#planner-credits > li')];
  for(const credit of credits){
    const key=credit.dataset.facilityCredit;
    if(key)credit.hidden=key==='grasleiPump'
      ? !view?.services?.items?.some(point=>point.id==='gent:graslei-pump')
      : !(view?.[key]?.length);
  }
  const visible=credits.filter(credit=>!credit.hidden);
  visible.forEach((credit,index)=>{credit.querySelector('[data-credit-separator]').textContent=index<visible.length-1?', ':'';});
}
function clearSelection() {
  selected?.controller.abort();
  selected?.rail?.controller.abort();
  clearTimeout(selected?.rail?.timer);
  selected?.notices?.dismissRouteNotices?.();
  selected?.map?.dismissRouteView?.();
  selected=null; renderFacilityCredits();
}
function reset(message='') {
  document.querySelector('.planner-featured')?.removeAttribute('hidden');
  refinements.hidden=true;
  refineStatus.textContent='';
  search?.controller.abort(); search=null;
  clearSelection(); result.replaceChildren(); result.hidden=true; showResult.hidden=true; setStatus(message);
}
function title(trip) {
  const from=trip.startCity?.name, end=trip.destinationCity?.name;
  return trip.loop ? 'Lus vanaf '+from : trip.roundtrip ? 'Heen en terug vanaf '+from
    : end&&end!==from ? from+' naar '+end : (trip.mode==='walk'?'Wandeling vanaf ':'Rit vanaf ')+from;
}
function renderPassed(view) {
  const list=view.passage?.cities??[], state=view.passage?.state;
  if(!list.length) {
    if(state==='unavailable'||state==='partial'){
      const p=el('p','Stadsgemeenten langs deze route konden niet volledig worden bepaald.','planner-hint');
      p.dataset.itineraryFailure='boundaries'; view.passedSlot.replaceChildren(p);
    }
    return;
  }
  syncJourney(view);
}
function renderServices(view) {
  renderFacilityCredits(view);
  const points=(view.services?.items??[]).filter(item=>item.category!=='toilet');
  if(!points.length){view.serviceSlot.replaceChildren();return;}
  let details=view.serviceSlot.firstElementChild;
  if(!details){
    details=el('details',null,'itinerary-band itinerary-details');
    details.dataset.itineraryServices='';
    details.append(el('summary'),el('ul',null,'itinerary-service-list'),el('p',null,'planner-hint'));
    view.serviceSlot.append(details);
  }
  const [summary,list,hint]=details.children;
  const toilets=points.filter(p=>p.category==='toilet').length, repairs=points.filter(p=>p.category==='repair').length;
  const water=points.filter(p=>p.category==='water').length;
  const words=[toilets?toilets+' '+(toilets===1?'toilet':'toiletten'):'',repairs?repairs+' '+(repairs===1?'fietsvoorziening':'fietsvoorzieningen'):'',
    water?water+' '+(water===1?'drinkwaterpunt':'drinkwaterpunten'):''];
  const title=words.filter(Boolean).join(' · ');
  if(summary.textContent!==title)summary.textContent=title;
  const prior=new Map([...list.children].map(row=>[row.dataset.facilityId,row]));
  const active=list.contains(document.activeElement)?document.activeElement:null;
  const rows=points.map(poi=>{
    let row=prior.get(poi.id);
    if(row)prior.delete(poi.id);
    else{
      row=el('li'); row.dataset.facilityId=poi.id;
      row.append(link(poi.name,poi.url),el('small'));
    }
    const [anchor,description]=row.children;
    if(anchor.textContent!==poi.name)anchor.textContent=poi.name;
    if(anchor.getAttribute('href')!==poi.url)anchor.href=poi.url;
    const label='km '+fmt(poi.kmAlongRoute)+' · '+Math.round(poi.distanceToRouteKm*1000)+' m van de route';
    if(description.textContent!==label)description.textContent=label;
    return row;
  });
  for(const row of prior.values())row.remove();
  // Insert new rows around the current link, never moving the focused row.
  const pinned=rows.findIndex(row=>active&&row.contains(active));
  let next=pinned<0?null:rows[pinned];
  for(let i=(pinned<0?rows.length:pinned)-1;i>=0;i--){
    const row=rows[i];
    if(row.parentNode!==list||row.nextSibling!==next)list.insertBefore(row,next);
    next=row;
  }
  if(pinned>=0){
    next=rows[pinned];
    for(const row of rows.slice(pinned+1)){
      if(row!==next.nextSibling)list.insertBefore(row,next.nextSibling);
      next=row;
    }
  }else if(active)summary.focus({preventScroll:true});
  const guidance=water?'Toegang en werking kunnen verschillen.':'Opening en toegang kunnen verschillen.';
  if(hint.textContent!==guidance)hint.textContent=guidance;
}
function renderAvailability(view) {
  const missing=[];
  if(view.extras.services==='unavailable')missing.push('alle fietsvoorzieningen');
  if(view.extras.poi==='unavailable')missing.push('extra stopideeën');
  view.extrasStatus.hidden=!missing.length;
  view.extrasStatus.textContent=missing.length?'Niet opgehaald: '+missing.join(' en ')+'.':'';
}
function renderStopBudget(view) {
  const sum=[...view.stops.values()].reduce((total,item)=>total+item.minutes,0), budget=view.model.request.stopBudget;
  const hasBudget=Number.isFinite(budget);
  const text=sum ? 'Circa '+duration(sum)+' aan stops'+(hasBudget?' · voorkeur '+duration(budget):'')+'. Omwegen tellen niet mee.'
    : hasBudget ? 'Voorkeur: '+duration(budget)+' voor stops.' : '';
  view.stopBudget.textContent=text; view.stopBudget.hidden=!text;
  if(hasBudget&&sum>budget)view.stopBudget.append(' Je keuzes duren naar schatting langer.');
}
function syncMarkers(view) {
  view.map?.updateRouteViewMarkers?.({...view.trip,visits:[...view.stops.values()],services:view.services,pois:{items:view.candidates}});
}
function renderStopRows(view) {
  const rows=[...view.stops.values()].sort((a,b)=>a.kmAlongRoute-b.kmAlongRoute);
  view.stopSummary.textContent=rows.length?rows.length+' '+(rows.length===1?'geplande stop':'geplande stops'):'Stops en pauzes';
  view.stopList.hidden=!rows.length;
  const list=el('ul',null,'itinerary-added-list');
  for(const row of rows){
    const item=el('li'); item.dataset.itineraryRole=row.kind;
    const body=el('div',null,'itinerary-stop-text');
    const label=el('strong',row.name);
    if(row.website)label.replaceChildren(link(row.name,row.website));
    body.append(label,el('small','Rond km '+fmt(row.kmAlongRoute)+
      (row.kind==='pause'?' · Pauzeplek zelf kiezen':row.distanceToRouteKm>.01?' · Omweg niet berekend':'')));
    const controls=el('div',null,'itinerary-stop-controls');
    const mins=el('select'); mins.dataset.itineraryStopMinutes=row.key;
    mins.setAttribute('aria-label','Geschatte duur '+row.name);
    for(const value of [...new Set([...stopMinuteOptions,row.minutes])].sort((a,b)=>a-b)){
      const option=el('option',duration(value)); option.value=String(value); option.selected=value===row.minutes; mins.append(option);
    }
    const remove=action('Verwijder','itineraryRemoveStop',row.key); remove.setAttribute('aria-label','Verwijder '+row.name);
    const alternatives=view.candidates.filter(candidate=>!view.stops.has(candidate.key));
    if(alternatives.length){
      const replace=el('select');replace.dataset.replaceStop=row.key;
      replace.setAttribute('aria-label','Wissel '+row.name);
      const placeholder=el('option','Wissel stop…');placeholder.value='';replace.append(placeholder);
      for(const candidate of alternatives){
        const option=el('option',candidate.name);option.value=candidate.key;replace.append(option);
      }
      controls.append(replace);
    }
    controls.append(mins,remove); item.append(body,controls); list.append(item);
  }
  view.stopList.replaceChildren(list); renderStopBudget(view); syncMarkers(view); syncJourney(view);
}
function choices(view,{stopsChanged=false}={}) {
  if(view.controller.signal.aborted || selected!==view)return;
  const request=view.model.request;
  view.candidates=makeStopCandidates(view.trip,cities,view.passage,view.nearby,
    {date:request.date,filters:request,budget:request.stopBudget});
  const previous=view.stopChoice.value, options=[];
  const option=(value,label)=>{ const o=el('option',label); o.value=value; options.push(o); };
  if(!view.stops.has('pause')&&pointAtKm(view.trip))option('pause','Op de route');
  for(const city of view.passage?.cities??[]){
    if(!Array.isArray(city.firstLocation)||view.stops.has('pause:'+city.slug))continue;
    option('pause:'+city.slug,city.name);
  }
  const current=[...view.stopChoice.options];
  if(current.length!==options.length||current.some((item,index)=>
    item.value!==options[index].value||item.textContent!==options[index].textContent)){
    view.stopChoice.replaceChildren(...options);
    if(options.some(opt=>opt.value===previous))view.stopChoice.value=previous;
  }
  view.add.disabled=!options.length;
  view.stopChoice.disabled=!options.length;
  // Late place data should refresh the map, not replace focused stop controls.
  if(stopsChanged)renderStopRows(view);
  else syncMarkers(view);
}
function makeStopEditor(view) {
  const box=el('details',null,'itinerary-band itinerary-details itinerary-stop-editor');
  box.dataset.itineraryStopEditor='';
  const summary=el('summary','Stops en pauzes');
  box.append(summary);
  const list=el('div'); list.dataset.itineraryStops=''; list.hidden=true;
  const budget=el('p',null,'planner-hint'); budget.dataset.itineraryStopBudget=''; budget.setAttribute('aria-live','polite');
  const line=el('div',null,'itinerary-stop-entry');
  const label=el('label','Pauze van 15 min','itinerary-pause-label'); label.htmlFor='itinerary-pause-location';
  const select=el('select'); select.id='itinerary-pause-location'; select.dataset.itineraryStopChoice='';
  const add=action('Voeg pauze toe','itineraryAddStop');
  line.append(select,add); box.append(list,label,line,budget);
  Object.assign(view,{stopEditor:box,stopSummary:summary,stopList:list,stopBudget:budget,stopChoice:select,add});
  box.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(button===add){
      const key=select.value;
      if(key==='pause'||key.startsWith('pause:')){
        const city=view.passage?.cities?.find(x=>'pause:'+x.slug===key);
        const point=city?.firstLocation && Number.isFinite(city.firstKm)
          ? {lon:city.firstLocation[0],lat:city.firstLocation[1],kmAlongRoute:city.firstKm,distanceToRouteKm:0} : pointAtKm(view.trip);
        if(point)view.stops.set(key,{...point,key,kind:'pause',name:city?'Korte pauze bij '+city.name:'Korte pauze',minutes:15});
      }
      choices(view,{stopsChanged:true}); (select.disabled?summary:select).focus();
    }else if(button?.dataset.itineraryRemoveStop){
      view.stops.delete(button.dataset.itineraryRemoveStop); choices(view,{stopsChanged:true}); (select.disabled?summary:select).focus();
    }
  });
  box.addEventListener('change',event=>{
    const input=event.target, key=input.dataset.itineraryStopMinutes;
    if(input.dataset.replaceStop){
      const from=input.dataset.replaceStop;
      const candidate=view.candidates.find(item=>item.key===input.value);
      if(!candidate||!view.stops.has(from)||view.stops.has(candidate.key))return;
      const minutes=view.stops.get(from).minutes;
      view.stops.delete(from);
      view.stops.set(candidate.key,{...candidate,visitKind:candidate.kind,kind:'activity',minutes});
      choices(view,{stopsChanged:true});
      view.stopList.querySelector('[data-itinerary-stop-minutes="'+CSS.escape(candidate.key)+'"]')?.focus();
    }
    if(key&&view.stops.has(key)){
      view.stops.get(key).minutes=Number(input.value); renderStopBudget(view); syncMarkers(view); syncJourney(view);
    }
  });
  return box;
}
function toggleMapStop(view,key) {
  if(selected!==view||view.controller.signal.aborted)return;
  if(view.stops.has(key))view.stops.delete(key);
  else{
    const point=view.candidates.find(candidate=>candidate.key===key);
    if(!point)return;
    view.stops.set(key,{...point,visitKind:point.kind,kind:'activity',minutes:point.effort});
  }
  renderStopRows(view);
}
async function loadPassages(view) {
  try{
    const {routeCityPassages,loadRouteCityBoundaries}=await import('./route-city-passages.js');
    let boundaries=await view.model.boundaryLoad;
    view.controller.signal.throwIfAborted();
    if(boundaries.state==='unavailable')boundaries=await (view.model.boundaryRetry??=
      loadRouteCityBoundaries({origin:location.origin,signal:view.model.controller.signal}));
    view.controller.signal.throwIfAborted();
    view.passage=routeCityPassages(view.trip,boundaries);
  }catch(error){
    if(abort(error)||view.controller.signal.aborted)return;
    view.passage={state:'unavailable',cities:[]};
  }
  if(selected===view){
    renderPassed(view); choices(view);
    if(view.trip.multiDay)return; // No date-sensitive facility suggestions for unplanned stages.
    view.localServices=localRouteServices(view.trip,view.passage);
    if(view.localServices.length)updateServices(view);
    if(view.passage.cities.some(city=>city.slug==='brussel')){
      void loadBrusselsToilets(view);
      void loadBrusselsWater(view);
    }
    if(view.passage.cities.some(city=>city.slug==='antwerpen'))void loadAntwerpToilets(view);
    const regions=view.passage?.regions??[];
    if(regions.includes('Brussels Hoofdstedelijk Gewest'))void loadBrusselsPumps(view);
    const endpoints=[view.trip.startCity?.region,view.trip.destinationCity?.region];
    if(regions.includes('Vlaanderen')||(view.passage?.state!=='ok'&&endpoints.includes('Vlaanderen')))void loadServices(view);
  }
}
async function loadPoi(view) {
  const sequence=view.poiSequence=(view.poiSequence??0)+1;
  const coordinates=routeLegs(view.trip).flatMap(x=>x.coordinates);
  if(view.trip.multiDay || view.model.request.scheduledOnly || view.model.request.include?.length===0 || !coordinates.length)return;
  try{
    const nearby=await findRoutePois({coordinates,km:view.trip.km},{signal:view.controller.signal,activityFilters:view.model.request});
    if(sequence!==view.poiSequence||selected!==view)return;
    view.nearby=nearby;
  }catch(error){
    if(abort(error)||view.controller.signal.aborted||sequence!==view.poiSequence)return;
    if(!(error instanceof RangeError))view.extras.poi='unavailable';
  }
  if(selected===view){choices(view);renderAvailability(view);}
}
async function loadServices(view) {
  try{
    const {findRouteServices}=await import('./route-services.js');
    view.controller.signal.throwIfAborted();
    const data=await findRouteServices({legs:routeLegs(view.trip)},{signal:view.controller.signal});
    if(selected!==view)return;
    view.flemishServices=data.items;
    if(data.coverage.some(x=>x.state==='failed'))view.extras.services='unavailable';
  }catch(error){
    if(abort(error)||view.controller.signal.aborted)return;
    if(!(error instanceof RangeError))view.extras.services='unavailable';
  }
  if(selected===view)updateServices(view);
}
async function loadBrusselsToilets(view) {
  try {
    const points=await findBrusselsToilets(view.trip,view.passage,{signal:view.controller.signal});
    if(selected!==view)return;
    view.brusselsToilets=points;
  } catch(error) {
    if(abort(error)||view.controller.signal.aborted)return;
    // An unavailable optional source does not remove other providers or add a warning block.
    return;
  }
  updateServices(view);
}
async function loadAntwerpToilets(view) {
  try {
    const points=await findAntwerpToilets(view.trip,view.passage,{signal:view.controller.signal});
    if(selected!==view||!points.length)return;
    view.antwerpToilets=points;
  } catch { return; } // Optional municipal data; do not add an error or empty block.
  updateServices(view);
}
async function loadBrusselsPumps(view) {
  try {
    const points=await findBrusselsPumps(view.trip,view.passage,{signal:view.controller.signal});
    if(selected!==view)return;
    view.brusselsPumps=points;
  } catch {
    // Optional catalog: keep any other results available.
    return;
  }
  updateServices(view);
}
async function loadBrusselsWater(view) {
  try {
    const points=await findBrusselsWater(view.trip,view.passage,{signal:view.controller.signal});
    if(selected!==view||!points.length)return;
    view.brusselsWater=points;
  } catch { return; } // Optional municipal data; no extra error or empty block.
  updateServices(view);
}
function updateServices(view) {
  const local=view.localServices??[];
  const points=mergeRouteFacilities([...(view.brusselsToilets??[]),...(view.antwerpToilets??[])],
    [...local.filter(point=>point.category!=='repair'),...(view.flemishServices??[])]);
  const pumps=[...(view.brusselsPumps??[]),...local.filter(point=>point.category==='repair')];
  view.services={items:[...mergeRoutePumps(pumps,points),...(view.brusselsWater??[])]
    .sort((a,b)=>a.kmAlongRoute-b.kmAlongRoute)};
  renderServices(view);syncMarkers(view);renderAvailability(view);
}
function syncJourney(view) {
  if (!view.railSlot || selected!==view) return;
  const stops=[...view.stops.values()].sort((a,b)=>a.kmAlongRoute-b.kmAlongRoute);
  const signature=JSON.stringify([stops.map(({key,minutes})=>[key,minutes]),view.passage?.cities?.map(c=>c.slug)]);
  if(view.rail?.signature===signature)return;
  view.rail?.controller.abort();
  clearTimeout(view.rail?.timer);
  const controller=new AbortController();
  const show=async()=>{
    try {
      const {renderRouteRail}=await import('./route-rail.js');
      if(selected!==view||controller.signal.aborted)return;
      const {originCity,departure}=view.model.request;
      const panel=renderRouteRail(view.trip,originCity,{departure,stops,passages:view.passage?.cities,visitSlugs:view.model.request.visitSlugs,signal:controller.signal});
      if(panel)view.railSlot.replaceChildren(panel);
    } catch(error) { if(!controller.signal.aborted)console.error('Traject kon niet worden getoond.',error); }
  };
  const first=!view.rail;
  view.rail={signature,controller};
  if(first)void show();
  else {
    // Do not leave an obsolete train time visible after changing stop duration.
    view.railSlot.querySelectorAll('.itinerary-rail-time').forEach(el=>el.remove());
    view.rail.timer=setTimeout(show,450);
  }
}

function renderSelected(model,index) {
  if(search!==model||!model.trips[index])return;
  clearSelection(); model.index=index;
  model.choices?.querySelectorAll('[data-distance-route-choice]').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
  const mobility=mobilityFor(model.request.mode);
  const trip={...model.trips[index],distanceDriven:true,multiDay:model.trips[index].km>=mobility.multiDayAt};
  const article=el('article',null,'itinerary-route'); article.dataset.itineraryTrip=''; article.dataset.mode=trip.mode;
  if(trip.date)article.dataset.selectedDate=trip.date;
  const header=el('header',null,'itinerary-route-heading');
  const heading=el('h2',title(trip)), metrics=el('p',null,'itinerary-route-metrics');
  const km=el('strong',fmt(trip.km)+' km'); km.dataset.itineraryKm=String(trip.km);
  const minutes=duration(trip.bikeMinutes);
  const long = trip.multiDay;
  metrics.append(mobility.label+' · ',km,(minutes?' · ca. '+minutes+(long?' totale '+mobility.time:' '+mobility.movement):'')+
    (!long&&trip.date?' · '+dayName.format(new Date(trip.date+'T12:00:00Z')):''));
  header.append(heading,metrics);
  if (model.originWarning) header.append(el('p',model.originWarning,'planner-hint'));
  if (long) header.append(el('p','Eén doorlopend traject. Dagetappes, overnachtingen, openingsuren en tijdelijke afsluitingen zijn niet ingepland of gecontroleerd.','planner-hint'));
  const view={model,trip,controller:new AbortController(),stops:new Map(),candidates:[],nearby:[],extras:{},
    passedSlot:el('div'),serviceSlot:el('div'),extrasStatus:el('p',null,'planner-hint itinerary-extras-status')};
  selected=view;
  view.extrasStatus.hidden=true;view.extrasStatus.setAttribute('role','status');
  view.notices=long||!trip.date?null:renderRouteNotices(trip);
  view.map=renderRouteView(trip,{routeNotices:false,onStopToggle:key=>toggleMapStop(view,key)});
  const railSlot=el('div');
  view.railSlot=railSlot;
  const routeLayout=el('div',null,'itinerary-route-layout');
  article.append(header);
  if(view.notices)article.append(view.notices);
  if(view.railSlot)routeLayout.append(railSlot);
  else routeLayout.classList.add('itinerary-route-layout-solo');
  routeLayout.append(view.map??el('p','De routekaart is niet beschikbaar.','planner-hint'));
  article.append(routeLayout);
  article.append(view.passedSlot,view.serviceSlot,makeStopEditor(view),view.extrasStatus);
  model.routeSlot.replaceChildren(article);
  view.notices?.startRouteNotices?.(); choices(view,{stopsChanged:true});
  // Only the chosen result runs these checks; alternatives stay passive.
  void loadPassages(view); void loadPoi(view);
}
async function calculate(request,{refine=false}={}) {
  if(refine && search?.previous){const old=search;search=old.previous;old.controller.abort();}
  const previous=refine&&search?.trips.length ? search : null;
  if(previous && JSON.stringify(request.viaSlugs)===JSON.stringify(previous.request.viaSlugs)){
    for(const id of ['include','exclude','scheduledOnly'])previous.request[id]=request[id];
    if(selected?.model===previous){ choices(selected); void loadPoi(selected); }
    else renderSelected(previous,previous.index);
    refineStatus.textContent='';
    setStatus('Je route is klaar.','success');
    result.focus();
    return;
  }
  if(!previous)reset();
  const model={request,controller:new AbortController(),trips:[],previous};search=model;
  const mobility=mobilityFor(request.mode);
  const loadingMessage=mobility.routeLabel+' zoeken…';
  baseLoader.stop(); refineLoader.stop();
  setStatus(loadingMessage,'loading');
  if(previous){
    refineStatus.textContent='Nieuwe route zoeken…';
    refineLoader.start(request.mode, refineStatus.textContent);
  }else baseLoader.start(request.mode,loadingMessage);
  // Wait until the visitor asks for a route, but overlap the fixed same-origin
  // asset with routing. It receives no route or visit data. Do not cache errors.
  model.boundaryLoad=import('./route-city-passages.js').then(({loadRouteCityBoundaries})=>
    loadRouteCityBoundaries({origin:location.origin,signal:model.controller.signal})).catch(()=>({state:'unavailable'}));
  try{
    if (request.originAddress) {
      const found=await geocodeDeparture(request.originAddress,{signal:model.controller.signal});
      delete request.originAddress; // Never retain the typed address in the trip model.
      if(search!==model||model.controller.signal.aborted)return;
      if(found.state==='ok') {
        request.originCity={name:'Je vertrekpunt',lon:found.lon,lat:found.lat,privatePoint:true};
      } else {
        const message=found.state==='unavailable'?'Adres zoeken lukt nu niet. Probeer een stad of je locatie.':
          'Geen uniek adres gevonden. Controleer straat, huisnummer en postcode, of kies een stad.';
        if(!request.startSlug){setStatus(message,'error');return;}
        model.originWarning=message+' Hieronder staat alleen je route.';
      }
    }
    const privateOrigin=request.originCity?.privatePoint ? {...request.originCity,slug:'vertrekpunt',places:[],events:[]} : null;
    const routeCities=privateOrigin?[...cities,privateOrigin]:cities;
    if(privateOrigin)request.startSlug=privateOrigin.slug;
    const shape=request.loop===true?'loop':(request.loop||'oneway');
    const data=await generateDistanceRoutes(routeCities,{city:request.startSlug,finish:request.endSlug||undefined,
      date:request.date,mode:request.mode,via:request.viaSlugs,minKm:request.minKm,maxKm:request.maxKm,targetKm:request.targetKm,loop:shape},{signal:model.controller.signal});
    if(search!==model||model.controller.signal.aborted)return;
    model.trips=data.trips;
    if(!data.trips.length){
      const message=data.notes?.[0]||'Geen route gevonden rond deze afstand.';
      if(previous){ search=previous; refineStatus.textContent=message+' Je vorige route blijft staan.'; setStatus('Je route is klaar.','success'); }
      else setStatus(message,'error');
      return;
    }
    if(previous){clearSelection();result.replaceChildren();}
    model.routeSlot=el('div');
    if(model.trips.length>1){
      const choices=el('div',null,'itinerary-route-choices');
      choices.setAttribute('role','group'); choices.setAttribute('aria-label','Routevarianten');
      model.trips.forEach((trip,index)=>{
        const button=action('Route '+(index+1)+' · '+fmt(trip.km)+' km','distanceRouteChoice',String(index));
        button.addEventListener('click',()=>{if(model.index!==index)renderSelected(model,index);});choices.append(button);
      });
      model.choices=choices;result.append(choices);
    }
    const entry=action('Route aanpassen','refineRoute');
    entry.className='itinerary-refine-link';
    entry.addEventListener('click',()=>{
      const details=refinements.querySelector('details'); details.open=true; details.querySelector('summary').focus();
    });
    result.append(entry,model.routeSlot);
    renderSelected(model,0);
    result.hidden=false; refinements.hidden=false; showResult.hidden=false; refineStatus.textContent=''; setStatus('Je route is klaar.','success');
    model.previous=null;
    form.hidden=true;
    document.querySelector('.planner-featured')?.setAttribute('hidden','');
    const edit=document.querySelector('#edit-trip');
    const editRow=document.querySelector('#itinerary-edit-row');
    editRow.querySelector('#itinerary-edit-summary').textContent=[request.originCity?.name,mobility.label,request.targetKm+' km'].filter(Boolean).join(' · ');
    editRow.hidden=false;
    edit.onclick=()=>{editRow.hidden=true;form.hidden=false;form.querySelector('#itinerary-origin').focus();};
    result.focus({preventScroll:true});
    // Start at the results, retaining the adjacent edit action in the same view.
    const top=result.getBoundingClientRect().top;
    if(top<0 || top>window.innerHeight/3)editRow.scrollIntoView({block:'start',behavior:'instant'});
  }catch(error){
    if(search===model&&!model.controller.signal.aborted&&!abort(error)){
      const message=error instanceof RangeError?error.message:'Route zoeken lukt nu niet. Probeer opnieuw.';
      if(previous){search=previous;refineStatus.textContent=message+' Je vorige route blijft staan.';setStatus('Je route is klaar.','success');}
      else setStatus(message,'error');
    }
  }
}
try{
  const catalog=await getJson(new URL(sitePath('/planner-data.json'),location.origin),{credentials:'same-origin'});
  if(!Array.isArray(catalog)||!catalog.length)throw new Error('Geen steden');
  cities=catalog.filter(city=>typeof city?.slug==='string'&&Number.isFinite(city.lat)&&Number.isFinite(city.lon))
    .map(city=>({...city,places:Array.isArray(city.places)?city.places:[],events:Array.isArray(city.events)?city.events:[]}));
  if(!cities.length)throw new Error('Geen steden');
  bindItineraryEditor(form,{cities,startSlug:new URLSearchParams(location.search).get('city')||'',onBuild:calculate,onEdit:()=>{
    if(search)reset('Instellingen gewijzigd. Bereken je route opnieuw.');
  }});
  setStatus('');
}catch{setStatus('De stedenlijst kon niet worden geladen. Laad deze pagina opnieuw.','error');}
