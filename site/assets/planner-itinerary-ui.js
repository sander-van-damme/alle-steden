import { mobilityFor } from './planner-mobility.js';
import { distanceStepsFor, sliderIndexForKm } from './planner-distance-scale.js';
import { parseDepartureAddress, validOriginPoint } from './departure-origin.js';
import { plannerActivityIds } from './planner-activities.js';

export function bindItineraryEditor(form, {
  cities, startSlug, initialDate = '', onBuild, onEdit,
}) {
  const find = (id) => form.querySelector('#' + id);
  const start = find('itinerary-start');
  const origin = find('itinerary-origin');
  const departure = find('itinerary-departure');
  const departureField = find('itinerary-departure-field');
  const locationButton = find('itinerary-use-location');
  const locationStatus = find('itinerary-location-status');
  const originNote = find('itinerary-location-note');
  let deviceOrigin = null, locationAttempt = 0;
  const end = find('itinerary-end');
  const endField = find('itinerary-end-field');
  const finishes = [...form.querySelectorAll('[name=itineraryFinish]')];
  const modeInputs = [...form.querySelectorAll('[name=itineraryMode]')];
  const mode = () => modeInputs.find(input=>input.checked)?.value ?? 'cycle';
  const vias = ['itinerary-via-first','itinerary-via-next'].map(find);
  const finish = () => finishes.find(input=>input.checked)?.value ?? 'any';
  const date = find('itinerary-date');
  const min = find('itinerary-min-km'), max = find('itinerary-max-km');
  const minSlider = find('itinerary-min-slider'), maxSlider = find('itinerary-max-slider');
  const budget = find('itinerary-stop-budget');
  const submit = find('itinerary-build');
  const error = find('itinerary-form-error');
  const catalog = new Map(cities.map((city) => [city.slug, city]));

  const normalize = value => value.trim().normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('nl-BE');
  const names = new Map();
  for (const city of cities) {
    for (const name of new Set([city.slug,city.name,...(city.names ?? [])].map(normalize))) {
      names.set(name, names.has(name)&&names.get(name)!==city.slug ? null : city.slug);
    }
  }
  const citySlug = input => names.get(normalize(input.value)) ?? '';
  if (catalog.has(startSlug)) start.value = catalog.get(startSlug).name;
  date.value = initialDate;

  function filters() {
    const checked = new Set([...form.querySelectorAll('[name="itineraryActivity"]:checked')].map(({ value }) => value));
    return {
      include: plannerActivityIds.filter((id) => checked.has(id)),
      exclude: plannerActivityIds.filter((id) => !checked.has(id)),
      scheduledOnly: Boolean(date.value) && find('itinerary-scheduled-only').checked,
    };
  }

  function reflectDistance(input, slider) {
    if (!input.validity.valid) return;
    slider.value = sliderIndexForKm(input.valueAsNumber,distanceStepsFor(mode()));
    slider.setAttribute('aria-valuetext', input.value + ' km');
  }

  function reconcileDistance(edited) {
    if (min.validity.valid && max.validity.valid && min.valueAsNumber > max.valueAsNumber) {
      if (edited === min) max.value = min.value;
      else min.value = max.value;
    }
    reflectDistance(min, minSlider);
    reflectDistance(max, maxSlider);
  }

  function syncCities() {
    const showEnd = finish() === 'specific';
    endField.hidden = !showEnd;
    end.disabled = !showEnd;
    end.required = showEnd;
    departure.disabled = departureField.hidden = !date.value || mode()==='walk' || !origin.value.trim() && !deviceOrigin;
    find('itinerary-scheduled-only').disabled = !date.value;
    find('itinerary-coordinate-note').hidden = mode()==='walk' || !date.value;
    originNote.hidden = deviceOrigin ? mode()==='walk' || !date.value : !origin.value.trim() || !!citySlug(origin);
    find('itinerary-address-note').hidden = !!deviceOrigin;
    find('itinerary-nearby-start').hidden = !!start.value.trim() || !deviceOrigin && (!origin.value.trim() || !!citySlug(origin));
    departure.required = !departure.disabled;
  }

  function edited() {
    error.textContent = '';
    onEdit?.();
  }

  function readRequest() {
    const loop = finish() === 'loop';
    const startSlug = citySlug(start) || (!start.value.trim() ? citySlug(origin) : '');
    const endSlug = finish() === 'specific' ? citySlug(end) : '';
    const viaSlugs = vias.map(citySlug).filter(Boolean);
    const waypoints = [startSlug, ...viaSlugs, endSlug].filter(Boolean).map((slug) => ({ slug, kind: 'pass' }));
    return {
      date: date.value, mode: mode(), viaSlugs, loop, minKm: +min.value, maxKm: +max.value,
      startSlug, ...(endSlug && { endSlug }), originCity: deviceOrigin ?? catalog.get(citySlug(origin)), originAddress: !deviceOrigin && !citySlug(origin) && origin.value.trim() || '', departure: departure.disabled ? undefined : departure.value, waypoints,
      stopBudget: budget.value ? +budget.value : null, ...filters(),
    };
  }

  let selectedMode=mode();
  const rememberedRanges = new Map();
  function syncMode() {
    const value=mode(), config=mobilityFor(value), distances=distanceStepsFor(value);
    [min,max].forEach(input=>input.max=String(config.max));
    for(const slider of [minSlider,maxSlider]){
      slider.max=String(distances.length-1);
      slider.closest('.itinerary-slider-scale').classList.toggle('itinerary-scale-uniform',value==='walk');
    }
    const [minimum,maximum] = rememberedRanges.get(value) ?? [config.defaultMin,config.defaultMax];
    min.value=minimum; max.value=maximum;
    find('itinerary-distance-label').textContent=config.distanceLabel;
    find('itinerary-mode-hint').textContent=config.hint;
    min.setAttribute('aria-label','Minimale '+config.distanceLabel.toLowerCase()+' in kilometer');
    max.setAttribute('aria-label','Maximale '+config.distanceLabel.toLowerCase()+' in kilometer');
    minSlider.setAttribute('aria-label','Minimale '+config.distanceLabel.toLowerCase());
    maxSlider.setAttribute('aria-label','Maximale '+config.distanceLabel.toLowerCase());
    reconcileDistance();
    syncCities();
  }
  for(const input of modeInputs) input.addEventListener('change',()=>{
    if(selectedMode!==mode()){
      if(min.validity.valid&&max.validity.valid) rememberedRanges.set(selectedMode,[min.value,max.value]);
      selectedMode=mode();
      syncMode(); edited();
    }
  });
  for (const input of [end,...vias]) input.addEventListener('input', edited);
  start.addEventListener('input',()=>{syncCities();edited();});
  function clearDevice() {
    locationAttempt++;
    deviceOrigin=null;
    locationButton.textContent='Gebruik mijn locatie';
    locationButton.disabled=false;
    locationStatus.textContent='';
  }
  origin.addEventListener('input', () => { clearDevice(); syncCities(); edited(); });
  locationButton.addEventListener('click', () => {
    if(deviceOrigin){clearDevice();syncCities();edited();return;}
    if(!navigator.geolocation){locationStatus.textContent='Locatie is niet beschikbaar. Typ een stad of adres.';return;}
    const attempt=++locationAttempt;
    locationButton.disabled=true;
    locationStatus.textContent='Locatie bepalen…';
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if(attempt!==locationAttempt)return;
      locationButton.disabled=false;
      if(!validOriginPoint(coords.longitude,coords.latitude)){
        locationStatus.textContent='Kies een vertrekpunt in België.';return;
      }
      deviceOrigin={lon:coords.longitude,lat:coords.latitude,name:'Je locatie',privatePoint:true};
      origin.value='';
      locationButton.textContent='Locatie vergeten';
      locationStatus.textContent='Locatie klaar voor deze rit.';
      syncCities();edited();
    },()=>{
      if(attempt!==locationAttempt)return;
      locationButton.disabled=false;
      locationStatus.textContent='Geen locatie ontvangen. Typ een stad of adres.';
    },{maximumAge:0,timeout:7000,enableHighAccuracy:false});
  });
  departure.addEventListener('change', edited);
  for (const control of finishes) control.addEventListener('change', () => {
    syncCities();
    edited();
  });
  for (const [input,slider] of [[min,minSlider],[max,maxSlider]]) {
    input.addEventListener('input', () => { reflectDistance(input,slider); edited(); });
    input.addEventListener('change', () => reconcileDistance(input));
    slider.addEventListener('input', () => {
      input.value = distanceStepsFor(mode())[slider.valueAsNumber];
      reconcileDistance(input);
      edited();
    });
  }
  date.addEventListener('change',()=>{syncCities();edited();});
  for (const control of [budget, ...form.querySelectorAll('[name="itineraryActivity"], #itinerary-scheduled-only')]) {
    control.addEventListener('change', edited);
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    reconcileDistance(document.activeElement === min ? min : max);
    const request = readRequest();
    if (!catalog.has(request.startSlug) && (start.value.trim() || !request.originCity && !request.originAddress)) {
      error.textContent = 'Vul een vertrekpunt in of kies een geldige beginstad voor je route.';
      (start.value.trim()?start:origin).focus();
      return;
    }
    if (finish() === 'specific' && (!catalog.has(request.endSlug) || request.endSlug === request.startSlug)) {
      error.textContent = 'Kies een andere eindstad, of kies Terug naar vertrek.';
      end.focus();
      return;
    }
    for (const input of vias) {
      if (input.value.trim() && !citySlug(input)){
        error.textContent='Kies een tussenstad uit de lijst.';
        input.focus();
        return;
      }
    }
    const selectedCities=[request.startSlug,...request.viaSlugs,request.endSlug].filter(Boolean);
    if(new Set(selectedCities).size!==selectedCities.length){
      error.textContent='Kies verschillende steden voor begin, tussenstops en einde.';
      vias[0].focus();
      return;
    }
    if (request.originAddress && !parseDepartureAddress(request.originAddress)) {
      error.textContent = 'Typ een stad of gebruik dit adresformaat: Straat 12, 9000.';
      origin.focus();
      return;
    }
    onBuild?.(request);
  });
  syncMode();
  submit.disabled = false;
  return { readRequest, setBusy: (active) => { submit.disabled = Boolean(active); } };
}
