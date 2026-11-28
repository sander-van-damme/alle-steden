import { mobilityFor } from './planner-mobility.js';
import { parseDepartureAddress, validOriginPoint } from './departure-origin.js';
import { suggestDepartures } from './departure-suggestions.js';
import { bindPlannerPlace } from './planner-place-input.js';
import { plannerActivityIds } from './planner-activities.js';

export function bindItineraryEditor(form, { cities, startSlug, initialDate='', onBuild, onEdit }) {
  const refinements=document.getElementById('itinerary-refinements');
  const find=id=>form.querySelector('#'+id) ?? refinements.querySelector('#'+id);
  const start=find('itinerary-start'), end=find('itinerary-end'), origin=find('itinerary-origin');
  const date=find('itinerary-date'), dateChoice=find('itinerary-date-choice');
  const finish=find('itinerary-finish'), startChoice=find('itinerary-start-choice');
  const departure=find('itinerary-departure'), target=find('itinerary-target-km');
  const status=find('itinerary-location-status'), error=find('itinerary-form-error');
  const originNote=find('itinerary-location-note'), submit=find('itinerary-build');
  const first=find('itinerary-step-one'), second=find('itinerary-step-two'), actions=find('itinerary-step-actions');
  const modeInputs=[...form.querySelectorAll('[name=itineraryMode]')];
  const mode=()=>modeInputs.find(input=>input.checked)?.value ?? 'cycle';
  const vias=['itinerary-via-first','itinerary-via-next'].map(find);
  const inputs=new Map();
  const catalog=new Map(cities.map(city=>[city.slug,city]));
  let point=null, locationAttempt=0;
  function locationStatus(message) { status.textContent=message; status.hidden=!message; }
  function enabled(input, enabled, required=false){
    find(input.id+'-field').hidden=!enabled; input.disabled=!enabled; input.required=enabled&&required;
    if(!enabled)inputs.get(input)?.close();
  }
  function sync(){
    enabled(start,startChoice.value==='specific',true);
    enabled(end,finish.value==='specific',true);
    enabled(date,dateChoice.value==='date',true);
    enabled(departure,!date.disabled&&!!date.value&&mode()==='cycle'&&!!origin.value.trim(),true);
    find('itinerary-coordinate-note').hidden=departure.disabled || !(point?.privatePoint || parseDepartureAddress(origin.value.trim()));
    find('itinerary-scheduled-only').disabled=date.disabled||!date.value;
    find('itinerary-trip-summary').textContent=[origin.value.trim(),mobilityFor(mode()).label].filter(Boolean).join(' · ');
  }
  function edited(){error.textContent='';onEdit?.();}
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
    onEdit:()=>{if(!vias.includes(input))edited();},
    onPick:()=>{if(!vias.includes(input))edited();},
  }));
  const city=input=>inputs.get(input)?.city();
  function readRequest(){
    const explicitStart=start.disabled ? undefined : city(start);
    const originCity=point??city(origin);
    const startSlug=explicitStart?.slug??originCity?.slug??'';
    const endSlug=end.disabled ? '' : city(end)?.slug;
    const viaSlugs=vias.map(input=>city(input)?.slug).filter(Boolean);
    const checked=new Set([...refinements.querySelectorAll('[name=itineraryActivity]:checked')].map(input=>input.value));
    const targetKm=target.valueAsNumber, tolerance=Math.max(2,Math.round(targetKm*.25));
    return {
      date:date.disabled ? '' : date.value, mode:mode(), viaSlugs, loop:finish.value==='loop',
      targetKm,minKm:Math.max(0,targetKm-tolerance),maxKm:Math.min(mobilityFor(mode()).max,targetKm+tolerance),
      startSlug,...(endSlug&&{endSlug}), originCity,
      originAddress: originCity ? '' : origin.value.trim(),
      departure: departure.disabled ? undefined : departure.value,
      waypoints:[startSlug,...viaSlugs,endSlug].filter(Boolean).map(slug=>({slug,kind:'pass'})),
      stopBudget:null, include:plannerActivityIds.filter(id=>checked.has(id)), exclude:plannerActivityIds.filter(id=>!checked.has(id)),
      scheduledOnly:!date.disabled&&!!date.value&&find('itinerary-scheduled-only').checked,
    };
  }
  const targets=new Map([['cycle',30],['walk',8]]);
  let selectedMode=mode();
  for(const choice of modeInputs)choice.addEventListener('change',()=>{
    if(target.validity.valid)targets.set(selectedMode,target.valueAsNumber);
    selectedMode=mode();
    target.max=mobilityFor(selectedMode).max;target.value=targets.get(selectedMode);
    find('itinerary-distance-label').textContent=selectedMode==='walk'?'Hoeveel wil je wandelen?':'Hoeveel wil je fietsen?';
    sync();edited();
  });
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
  for(const control of [startChoice,finish,dateChoice,date,departure])control.addEventListener('change',()=>{sync();edited();});
  target.addEventListener('input',edited);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(first.hidden===false){find('itinerary-next').click();return;}
    const request=readRequest();
    function fail(message,input){
      const output=refinements.contains(input)?find('itinerary-refine-status'):error;
      output.textContent=message;input.focus();
    }
    if(!start.disabled&&!city(start))return fail('Kies een beginstad uit de suggesties.',start);
    if(!catalog.has(request.startSlug)&&!request.originCity&&!request.originAddress){
      return fail('Kies een beginstad of vul je vertrekpunt in.',startChoice);
    }
    if(finish.value==='specific'&&(!catalog.has(request.endSlug)||request.startSlug===request.endSlug)){
      return fail('Kies een andere eindstad, of kies Terug naar het begin.',end);
    }
    for(const input of vias)if(input.value.trim()&&!city(input))return fail('Kies een tussenstad uit de suggesties.',input);
    const ordered=[request.startSlug,...request.viaSlugs,request.endSlug].filter(Boolean);
    if(new Set(ordered).size!==ordered.length)return fail('Kies verschillende steden voor begin, tussenstops en einde.',vias[0]);
    if(request.originAddress&&!parseDepartureAddress(request.originAddress)){
      transition(1);locationStatus('Kies een suggestie, of typ een volledig adres: Straat 12, 9000.');return;
    }
    onBuild?.(request,{refine:event.submitter?.id==='itinerary-refine-submit'});
  });
  if(catalog.has(startSlug)){startChoice.value='specific';start.value=catalog.get(startSlug).name;}
  if(initialDate){dateChoice.value='date';date.value=initialDate;}
  transition(catalog.has(startSlug)||initialDate ? 2 : 1,{focus:false});
  submit.disabled=false; find('itinerary-next').disabled=false;
  return {readRequest};
}
