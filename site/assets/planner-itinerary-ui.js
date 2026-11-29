import { sliderIndexForKm, targetDistanceStepsFor } from './planner-distance-scale.js';
import { mobilityFor } from './planner-mobility.js';
import { parseDepartureAddress, validOriginPoint } from './departure-origin.js';
import { suggestDepartures } from './departure-suggestions.js';
import { bindPlannerPlace } from './planner-place-input.js';
import { maxVisitCities } from './planner-itinerary.js';
import { plannerActivityIds } from './planner-activities.js';

export function bindItineraryEditor(form, { cities, startSlug, initialDate='', onBuild, onEdit }) {
  const refinements=document.getElementById('itinerary-refinements');
  const find=id=>form.querySelector('#'+id) ?? refinements.querySelector('#'+id);
  const start=find('itinerary-start'), origin=find('itinerary-origin');
  const date=find('itinerary-date');
  const finish=find('itinerary-finish');
  const departure=find('itinerary-departure'), target=find('itinerary-target-km');
  const status=find('itinerary-location-status');
  const originNote=find('itinerary-location-note'), submit=find('itinerary-build');
  const modeInputs=[...form.querySelectorAll('[name=itineraryMode]')];
  const mode=()=>modeInputs.find(input=>input.checked)?.value ?? 'cycle';
  const visits=[];
  const inputs=new Map();
  const catalog=new Map(cities.map(city=>[city.slug,city]));
  let point=null, locationAttempt=0;
  function locationStatus(message) { status.textContent=message; status.hidden=!message; }
  function enabled(input, enabled, required=false){
    find(input.id+'-field').hidden=!enabled; input.disabled=!enabled; input.required=enabled&&required;
    if(!enabled)inputs.get(input)?.close();
  }
  function sync(){
    enabled(departure,!!date.value&&mode()==='cycle',true);
    find('itinerary-scheduled-only').disabled=!date.value;
  }
  function clearErrors(){
    for(const input of [start,origin]){
      if(!input.hasAttribute('aria-invalid'))continue;
      input.removeAttribute('aria-invalid');
      (input===origin?status:find(input.id+'-error')).textContent='';
    }
  }
  function edited(){clearErrors();onEdit?.();}
  function useLocation(){
    if(!navigator.geolocation){locationStatus('Locatie niet beschikbaar. Typ een stad of adres.');return;}
    const attempt=++locationAttempt;
    locationStatus('Locatie bepalen…');
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if(attempt!==locationAttempt)return;
      if(!validOriginPoint(coords.longitude,coords.latitude)){locationStatus('Kies een vertrekpunt in België.');return;}
      point={lon:coords.longitude,lat:coords.latitude,name:'Je huidige locatie',privatePoint:true};
      origin.value=point.name; locationStatus(''); sync(); edited();
    },()=>{
      if(attempt===locationAttempt)locationStatus('Geen locatie ontvangen. Typ een stad of adres.');
    },{maximumAge:0,timeout:7000,enableHighAccuracy:false});
  }
  inputs.set(origin,bindPlannerPlace(origin,cities,{
    search:suggestDepartures,currentLocation:useLocation,status:locationStatus,
    onEdit:()=>{point=null;locationAttempt++;locationStatus('');sync();edited();},
    onPick:choice=>{
      locationAttempt++;locationStatus('');
      point=choice.point ? {...choice.point,name:'Je vertrekpunt',privatePoint:true} : null;
      sync();edited();
    },
  }));
  origin.addEventListener('focus',()=>{originNote.hidden=false;});
  const order=find('visit-order');
  function move(index,to){
    if(to<0||to>=visits.length)return;
    visits.splice(to,0,visits.splice(index,1)[0]);renderOrder();edited();
    order.children[to].querySelector('button:not(:disabled)').focus();
  }
  function renderOrder(){
    start.placeholder=visits.length?'Zoek een stad':'Laat de planner kiezen';
    order.replaceChildren(...visits.map((place,i)=>{
      const row=document.createElement('li');
      const name=document.createElement('span');name.textContent=place.name;row.append(name);
      for(const [label,symbol,run,disabled] of [
        ['Omhoog','↑',()=>move(i,i-1),i===0],['Omlaag','↓',()=>move(i,i+1),i===visits.length-1],
        ['Verwijder','×',()=>{visits.splice(i,1);renderOrder();edited();start.focus();},false]
      ]){
        const button=document.createElement('button');button.type='button';button.disabled=disabled;
        button.textContent=symbol;button.setAttribute('aria-label',label+' '+place.name);button.onclick=run;row.append(button);
      }
      name.className='visit-drag';name.onpointerdown=e=>name.setPointerCapture(e.pointerId);
      name.onpointerup=e=>{
        const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('#visit-order li');
        if(target&&target!==row)move(i,Array.from(order.children).indexOf(target));
      };
      return row;
    }));
  }
  function add(place){
    if(!place||visits.some(v=>v.slug===place.slug))return false;
    if(visits.length>=maxVisitCities){
      start.setAttribute('aria-invalid','true');
      find('itinerary-start-error').textContent='Kies maximaal '+maxVisitCities+' bezoeksteden.';
      return false;
    }
    visits.push(place);start.value='';renderOrder();edited();return true;
  }
  inputs.set(start,bindPlannerPlace(start,cities,{onPick:choice=>add(choice.city),onEdit:edited}));
  const city=input=>inputs.get(input)?.city();
  find('visit-add').onclick=()=>{
    if(!add(city(start))&&visits.length<maxVisitCities){find('itinerary-start-error').textContent='Kies een stad die nog niet in de lijst staat.';}
    start.focus();
  };
  function readRequest(){
    const originCity=point??city(origin);
    const startSlug=originCity?.slug??'';
    const ordered=visits.map(v=>v.slug).filter(slug=>slug!==startSlug);
    const endSlug=finish.checked?'':ordered.pop();
    const viaSlugs=ordered;
    const checked=new Set([...refinements.querySelectorAll('[name=itineraryActivity]:checked')].map(input=>input.value));
    const targetKm=targetDistanceStepsFor(mode())[target.valueAsNumber], tolerance=Math.max(2,Math.round(targetKm*.25));
    return {
      date:date.value, mode:mode(), viaSlugs,visitSlugs:visits.map(v=>v.slug), loop:finish.checked,
      targetKm,minKm:Math.max(0,targetKm-tolerance),maxKm:Math.min(mobilityFor(mode()).max,targetKm+tolerance),
      startSlug,...(endSlug&&{endSlug}), originCity,
      originAddress: originCity ? '' : origin.value.trim(),
      departure: departure.disabled ? undefined : departure.value,
      waypoints:[startSlug,...viaSlugs,endSlug].filter(Boolean).map(slug=>({slug,kind:'pass'})),
      stopBudget:null, include:plannerActivityIds.filter(id=>checked.has(id)), exclude:plannerActivityIds.filter(id=>!checked.has(id)),
      scheduledOnly:!!date.value&&find('itinerary-scheduled-only').checked,
    };
  }
  const targets=new Map([['cycle',30],['walk',8]]);
  let selectedMode=mode();
  function renderTarget(km) {
    const values=targetDistanceStepsFor(selectedMode);
    target.max=values.length-1;
    if(km!==undefined) target.value=sliderIndexForKm(km,values);
    const distance=values[target.valueAsNumber];
    targets.set(selectedMode,distance);
    target.setAttribute('aria-valuetext',distance+' kilometer');
    find('itinerary-km-readout').value='± '+distance+' km';
    find('itinerary-target-limit').textContent=values.at(-1)+' km';
  }
  for(const choice of modeInputs)choice.addEventListener('change',()=>{
    selectedMode=mode();
    renderTarget(targets.get(selectedMode));
    find('itinerary-distance-text').textContent=selectedMode==='walk'?'Hoeveel wil je wandelen?':'Hoeveel wil je fietsen?';
    sync();edited();
  });
  renderTarget(targets.get(selectedMode));
  for(const control of [finish,date,departure])control.addEventListener('change',()=>{sync();edited();});
  target.addEventListener('input',()=>{renderTarget();edited();});
  form.addEventListener('submit',event=>{
    event.preventDefault();
    function fail(message,input){
      clearErrors();
      input.setAttribute('aria-invalid','true');
      (input===origin?status:find(input.id+'-error')).textContent=message;
      if(input===origin)status.hidden=false;
      input.focus();
    }
    if(start.value.trim()&&!add(city(start)))return fail(visits.length>=maxVisitCities?'Kies maximaal '+maxVisitCities+' bezoeksteden.':'Kies een nieuwe stad uit de suggesties.',start);
    const request=readRequest();
    if(!origin.value.trim())return fail('Vul je vertrekpunt in.',origin);
    if(request.originAddress&&!parseDepartureAddress(request.originAddress))return fail('Kies een suggestie of typ straat, huisnummer en postcode.',origin);
    onBuild?.(request,{refine:event.submitter?.id==='itinerary-refine-submit'});
  });
  if(catalog.has(startSlug))add(catalog.get(startSlug));
  if(initialDate)date.value=initialDate;
  sync();submit.disabled=false;
  return {readRequest};
}
