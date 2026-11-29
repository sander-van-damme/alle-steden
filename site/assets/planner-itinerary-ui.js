import { sliderIndexForKm, targetDistanceStepsFor } from './planner-distance-scale.js';
import { mobilityFor } from './planner-mobility.js';
import { parseDepartureAddress, validOriginPoint } from './departure-origin.js';
import { suggestDepartures } from './departure-suggestions.js';
import { bindPlannerPlace } from './planner-place-input.js';
import { plannerActivityIds } from './planner-activities.js';

export function bindItineraryEditor(form, { cities, startSlug, initialDate='', onBuild, onEdit }) {
  const refinements=document.getElementById('itinerary-refinements');
  const find=id=>form.querySelector('#'+id) ?? refinements.querySelector('#'+id);
  const start=find('itinerary-start'), end=find('itinerary-end'), origin=find('itinerary-origin');
  const date=find('itinerary-date');
  const finish=find('itinerary-finish'), toggleEnd=find('itinerary-toggle-end');
  const departure=find('itinerary-departure'), target=find('itinerary-target-km');
  const status=find('itinerary-location-status');
  const originNote=find('itinerary-location-note'), submit=find('itinerary-build');
  const first=find('itinerary-step-one'), second=find('itinerary-step-two'), actions=find('itinerary-step-actions');
  const modeInputs=[...form.querySelectorAll('[name=itineraryMode]')];
  const mode=()=>modeInputs.find(input=>input.checked)?.value ?? 'cycle';
  const vias=['itinerary-via-first','itinerary-via-next'].map(find);
  const inputs=new Map();
  const catalog=new Map(cities.map(city=>[city.slug,city]));
  let point=null, locationAttempt=0, showEnd=false;
  function locationStatus(message) { status.textContent=message; status.hidden=!message; }
  function enabled(input, enabled, required=false){
    find(input.id+'-field').hidden=!enabled; input.disabled=!enabled; input.required=enabled&&required;
    if(!enabled)inputs.get(input)?.close();
  }
  function sync(){
    enabled(end,showEnd&&!finish.checked,true);
    toggleEnd.hidden=finish.checked;
    toggleEnd.setAttribute('aria-expanded',String(!end.disabled));
    toggleEnd.innerHTML=showEnd ? 'Eindstad weghalen' : '<span aria-hidden="true">+</span> Eindstad toevoegen';
    enabled(departure,!!date.value&&mode()==='cycle'&&!!origin.value.trim(),true);
    find('itinerary-coordinate-note').hidden=departure.disabled || !(point?.privatePoint || parseDepartureAddress(origin.value.trim()));
    find('itinerary-scheduled-only').disabled=!date.value;
    find('itinerary-trip-summary').textContent=[origin.value.trim(),mobilityFor(mode()).label].filter(Boolean).join(' · ');
  }
  function clearErrors(){
    for(const input of [start,end,...vias]){
      if(!input.hasAttribute('aria-invalid'))continue;
      input.removeAttribute('aria-invalid');
      find(input.id+'-error').textContent='';
    }
  }
  function edited(){clearErrors();onEdit?.();}
  function transition(step,{focus=true}={}){
    first.hidden=step!==1; second.hidden=actions.hidden=step!==2;
    if(focus)(step===1?first:second).querySelector('h3').focus();
    sync();
  }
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
  for(const input of [start,end,...vias]) inputs.set(input,bindPlannerPlace(input,cities,{
    onEdit:()=>{if(!vias.includes(input))edited();else clearErrors();},
    onPick:()=>{if(!vias.includes(input))edited();else clearErrors();},
  }));
  const city=input=>inputs.get(input)?.city();
  function readRequest(){
    const explicitStart=city(start);
    const originCity=point??city(origin);
    const startSlug=explicitStart?.slug??originCity?.slug??'';
    const endSlug=end.disabled ? '' : city(end)?.slug;
    const viaSlugs=vias.map(input=>city(input)?.slug).filter(Boolean);
    const checked=new Set([...refinements.querySelectorAll('[name=itineraryActivity]:checked')].map(input=>input.value));
    const targetKm=targetDistanceStepsFor(mode())[target.valueAsNumber], tolerance=Math.max(2,Math.round(targetKm*.25));
    return {
      date:date.value, mode:mode(), viaSlugs, loop:finish.checked,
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
  // Avoid reflow between tapping a choice and the click while the mobile keyboard closes.
  for(const control of [find('itinerary-next'),...form.querySelectorAll('.itinerary-mode')]){
    control.addEventListener('pointerdown', event=>{
      if(document.activeElement===origin)event.preventDefault();
    });
  }
  find('itinerary-next').addEventListener('click',()=>{
    inputs.get(origin).close();
    if(origin.value.trim()&&!point&&!city(origin)&&!parseDepartureAddress(origin.value.trim())){
      locationStatus('Kies een suggestie, of typ een volledig adres: Straat 12, 9000.');
      return;
    }
    transition(2);
  });
  find('itinerary-back').addEventListener('click',()=>transition(1));
  toggleEnd.addEventListener('click',()=>{
    showEnd=!showEnd;
    if(!showEnd)end.value='';
    sync();edited();
    if(showEnd)end.focus();
  });
  for(const control of [finish,date,departure])control.addEventListener('change',()=>{sync();edited();});
  target.addEventListener('input',()=>{renderTarget();edited();});
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(first.hidden===false){find('itinerary-next').click();return;}
    const request=readRequest();
    function fail(message,input){
      clearErrors();
      input.setAttribute('aria-invalid','true');
      find(input.id+'-error').textContent=message;
      input.focus();
    }
    if(start.value.trim()&&!city(start))return fail('Kies een bezoekstad uit de suggesties.',start);
    if(!catalog.has(request.startSlug)&&!request.originCity&&!request.originAddress){
      return fail('Kies een bezoekstad of vul je vertrekpunt in.',start);
    }
    if(!end.disabled&&(!catalog.has(request.endSlug)||request.startSlug===request.endSlug)){
      return fail('Kies een andere eindstad of maak een lus.',end);
    }
    for(const input of vias)if(input.value.trim()&&!city(input))return fail('Kies een tussenstad uit de suggesties.',input);
    const used=new Set([request.startSlug,request.endSlug].filter(Boolean));
    for(const input of vias){
      const slug=city(input)?.slug;
      if(!slug)continue;
      if(used.has(slug))return fail('Deze stad staat al op je route. Kies een andere tussenstad.',input);
      used.add(slug);
    }
    if(request.originAddress&&!parseDepartureAddress(request.originAddress)){
      transition(1);locationStatus('Kies een suggestie, of typ een volledig adres: Straat 12, 9000.');return;
    }
    onBuild?.(request,{refine:event.submitter?.id==='itinerary-refine-submit'});
  });
  if(catalog.has(startSlug))start.value=catalog.get(startSlug).name;
  if(initialDate)date.value=initialDate;
  transition(catalog.has(startSlug)||initialDate ? 2 : 1,{focus:false});
  submit.disabled=false; find('itinerary-next').disabled=false;
  return {readRequest};
}
