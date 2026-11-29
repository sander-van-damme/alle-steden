import { sliderIndexForKm, targetDistanceStepsFor } from './planner-distance-scale.js';
import { mobilityFor, mobilityIcon } from './planner-mobility.js';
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
  const orderStatus=document.createElement('p');
  orderStatus.className='visually-hidden';
  orderStatus.setAttribute('role','status');
  order.after(orderStatus);
  let activeDrag;
  const alphabet='ABCDEFGH';
  function move(index,to){
    if(to===index||to<0||to>=visits.length)return;
    const [place]=visits.splice(index,1);
    visits.splice(to,0,place);
    renderOrder();edited();
    order.children[to].querySelector('.visit-grip').focus({preventScroll:true});
    orderStatus.textContent=place.name+' staat op positie '+alphabet[to]+'.';
  }

  function renderOrder(){
    activeDrag?.();
    start.placeholder=visits.length?'Zoek een stad':'Laat de planner kiezen';
    order.replaceChildren(...visits.map((place,index)=>{
      const row=document.createElement('li');
      const line=document.createElement('div');line.className='visit-row';
      const name=document.createElement('span');name.className='visit-name';name.textContent=place.name;
      function iconButton(icon,label,className){
        const control=document.createElement('button');control.type='button';control.className=className;
        control.innerHTML=mobilityIcon(icon);control.setAttribute('aria-label',label+' '+place.name);return control;
      }
      const grip=iconButton('grip','Verplaats','visit-grip visit-control');
      grip.disabled=visits.length<2;
      const positions=document.createElement('div');positions.hidden=true;positions.className='visit-positions';
      positions.id='visit-positions-'+index;
      positions.setAttribute('role','group');positions.setAttribute('aria-label','Nieuwe positie voor '+place.name);
      grip.setAttribute('aria-expanded','false');grip.setAttribute('aria-controls',positions.id);
      function closePositions(){
        positions.hidden=true;grip.setAttribute('aria-expanded','false');
      }
      function togglePositions(){
        if(!positions.hidden){closePositions();return;}
        for(const item of order.querySelectorAll('.visit-positions:not([hidden])')){
          item.hidden=true;item.parentElement.querySelector('.visit-grip').setAttribute('aria-expanded','false');
        }
        positions.hidden=false;grip.setAttribute('aria-expanded','true');
        positions.querySelector('button')?.focus({preventScroll:true});
      }
      for(const [to,other] of visits.entries()){
        if(to===index)continue;
        const choice=document.createElement('button');choice.type='button';
        choice.textContent=alphabet[to]+' · '+(to<index?'Vóór ':'Na ')+other.name;
        choice.addEventListener('click',()=>move(index,to));
        positions.append(choice);
      }
      positions.addEventListener('keydown',event=>{
        if(event.key==='Escape'){event.stopPropagation();closePositions();grip.focus();}
      });

      const buttons=document.createElement('div');buttons.className='visit-step-controls';
      for(const [icon,label,delta] of [['up','Omhoog',-1],['down','Omlaag',1]]){
        const button=iconButton(icon,label,'visit-control');button.disabled=!visits[index+delta];
        button.addEventListener('click',()=>move(index,index+delta));buttons.append(button);
      }
      const remove=iconButton('close','Verwijder','visit-remove visit-control');
      remove.addEventListener('click',()=>{
        visits.splice(index,1);renderOrder();edited();
        (order.children[Math.min(index,visits.length-1)]?.querySelector('.visit-remove')??start).focus();
        orderStatus.textContent=place.name+' verwijderd.';
      });
      line.append(name,grip,buttons,remove);row.append(line,positions);

      let pointer, startX, startY, x, y, moving, drop, animation, ignoreClick=false;
      function clearDrop(){
        if(drop)delete order.children[drop.target]?.dataset.drop;
        drop=null;
      }
      function update(){
        clearDrop();
        const bounds=order.getBoundingClientRect();
        if(x<bounds.left-24||x>bounds.right+24||y<bounds.top-30||y>bounds.bottom+30)return;
        const rows=[...order.children];
        let target=rows.findIndex(node=>{
          const area=node.getBoundingClientRect();
          return y<(area.top+area.bottom)/2;
        });
        const after=target===-1;
        if(after)target=rows.length-1;
        const slot=target+Number(after);
        const to=slot-Number(index<slot);
        if(to!==index){drop={target,to};rows[target].dataset.drop=after?'after':'before';}
      }
      function tick(){
        animation=0;
        if(!moving)return;
        const viewport=document.documentElement.clientHeight;
        const bounds=order.getBoundingClientRect();
        const dy=y<55 && bounds.top<0?-9:y>viewport-55 && bounds.bottom>viewport?9:0;
        if(dy){window.scrollBy(0,dy);update();}
        animation=requestAnimationFrame(tick);
      }
      function cancel() {
        if(pointer===undefined)return;
        const id=pointer;pointer=undefined;
        if(moving&&grip.hasPointerCapture(id))grip.releasePointerCapture(id);
        delete row.dataset.dragging;
        clearDrop();
        cancelAnimationFrame(animation);
        animation=0;moving=false;activeDrag=null;
      }
      grip.addEventListener('pointerdown',event=>{
        if(!event.isPrimary||event.button!==0||grip.disabled)return;
        activeDrag?.();activeDrag=cancel;ignoreClick=false;
        pointer=event.pointerId;startX=event.clientX;startY=event.clientY;
      });
      grip.addEventListener('pointermove',event=>{
        if(event.pointerId!==pointer)return;
        x=event.clientX;y=event.clientY;
        if(!moving&&Math.hypot(x-startX,y-startY)<8)return;
        if(!moving){
          moving=true;ignoreClick=true;row.dataset.dragging='';
          grip.setPointerCapture(pointer);
          closePositions();
          animation=requestAnimationFrame(tick);
        }
        update();
      });
      grip.addEventListener('pointerup',event=>{
        if(event.pointerId!==pointer)return;
        if(moving){x=event.clientX;y=event.clientY;update();}
        const to=drop?.to;
        const tap=!moving&&event.pointerType==='touch'&&grip.contains(document.elementFromPoint(event.clientX,event.clientY));
        cancel();
        if(to!==undefined)move(index,to);
        else if(tap){ignoreClick=true;togglePositions();}
      });
      for(const type of ['pointercancel','lostpointercapture'])grip.addEventListener(type,event=>{
        if(event.pointerId===pointer)cancel();
      });
      grip.addEventListener('click',event=>{
        if(ignoreClick&&(event.detail||event.pointerType)){ignoreClick=false;return;}
        togglePositions();
      });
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
