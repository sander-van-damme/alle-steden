import { activityCategories } from './planner-activities.js';
import { pointAtKm } from './planner-chosen.js';
import { mobilityFor } from './planner-mobility.js';
import { ravelNoticeSource } from './ravel-source.js';
import { regions } from './planner-regions.js';
import { dateValue, localToday } from './sources.js';
import { makeRouteStopPopover } from './route-stop-popover.js';

const svgNs = 'http://www.w3.org/2000/svg';
const tileUrl = 'https://tile.openstreetmap.org';
const osmUrl = 'https://www.openstreetmap.org/copyright';
const nf = new Intl.NumberFormat('nl-BE', { maximumFractionDigits: 1 });
const int = new Intl.NumberFormat('nl-BE', { maximumFractionDigits: 0 });

const finite = Number.isFinite;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const validPoint = (p) => Array.isArray(p) && finite(p[0]) && finite(p[1]) && Math.abs(p[0]) < 180 && Math.abs(p[1]) < 85;
const validElevation = (n) => finite(n) && n >= -500 && n <= 9000;
const validLeg = (leg) => Array.isArray(leg?.coordinates) && leg.coordinates.length >= 2
  && leg.coordinates.length <= 25_000 && leg.coordinates.every(validPoint);
function routeParts(route) {
  if (Array.isArray(route?.legs) && route.legs.length) return route.legs.every(validLeg) ? route.legs : [];
  return validLeg(route) ? [route] : [];
}
const legsFor = ({route, returnRoute}) => [...routeParts(route), ...routeParts(returnRoute)];

function node(doc, tag, className, content) {
  const el = doc.createElement(tag);
  if (className) el.className = className;
  if (content != null) el.textContent = content;
  return el;
}
function svg(doc, tag, attrs = {}, content) {
  const el = doc.createElementNS(svgNs, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  if (content != null) el.textContent = content;
  return el;
}
function button(doc, label, action, title = label) {
  const el = node(doc, 'button', '', label);
  el.type = 'button';
  el.title = title;
  el.setAttribute('aria-label', title);
  el.addEventListener('click', action);
  return el;
}

function xml(value) {
  const replacements = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
  return Array.from(String(value)).filter((char) => {
    const cp = char.codePointAt(0);
    return [9, 10, 13].includes(cp) || cp >= 32 && cp <= 0xD7ff
      || cp >= 0xE000 && cp <= 0xfffd || cp >= 0x10000;
  }).join('').replace(/[&<>"']/g, (char) => replacements[char]);
}

export function createRouteGpx(trip) {
  const legs = legsFor(trip);
  if (!routeParts(trip.route).length || trip.returnRoute && !routeParts(trip.returnRoute).length) return null;
  const mobility=mobilityFor(trip.mode);
  const name = (trip.cities ?? []).map((c) => c.name).filter(Boolean).join(' → ') || mobility.routeLabel;
  const origin=trip.startCity?.privatePoint ? stopPoint(trip.startCity) : null;
  const publicPoint=p=>!origin || Math.hypot((p[0]-origin[0])*70,(p[1]-origin[1])*111)>.5;
  const optional = trip.visits ?? [];
  const asId = (id) => String(id).replace(/^https?:\/\/www\.wikidata\.org\/(?:wiki|entity)\//i, '');
  const highlights = (trip.landmarks ?? []).filter(place => !optional.some(visit => visit.id && asId(visit.id) === asId(place.id)));
  const waypoints = (trip.edited === true || trip.exactStops === true || trip.distanceDriven === true) ? [...highlights.map(place => ({...place,kind:'landmark'})), ...optional].flatMap((visit) => {
    if (visit.kind === 'through') return [];
    const p = stopPoint(visit);
    const offRoute = trip.distanceDriven === true && visit.kind === 'activity' && visit.distanceToRouteKm > .01;
    const desc = offRoute ? '<desc>'+xml(Math.round(visit.distanceToRouteKm*1000)+' m hemelsbreed van de route; omweg niet berekend.')+'</desc>' : visit.kind === 'landmark' ? '<desc>Buitenaanzicht langs de route, geen stop ingepland.</desc>' : '';
    return p && publicPoint(p) && visit.name ? [`<wpt lat="${p[1].toFixed(7)}" lon="${p[0].toFixed(7)}"><name>${xml(visit.name)}</name>${desc}</wpt>`] : [];
  }) : [];
  const segments=[];
  for(const leg of legs){
    let points=[];
    function finish(){
      if(points.length>=2)segments.push('<trkseg>\n'+points.join('\n')+'\n</trkseg>');
      points=[];
    }
    leg.coordinates.forEach(([lon,lat],i)=>{
      if(!publicPoint([lon,lat])){finish();return;}
      const elevation=leg.elevationM?.[i];
      points.push(`<trkpt lat="${lat.toFixed(7)}" lon="${lon.toFixed(7)}">${validElevation(elevation)?`<ele>${elevation}</ele>`:''}</trkpt>`);
    });
    finish();
  }
  if(!segments.length)return null;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx xmlns="http://www.topografix.com/GPX/1/1" version="1.1" creator="Alle Steden">
<metadata><name>${xml(name)}</name><desc>Routering: BRouter ${xml(mobility.profileLabel)}; kaartgegevens: OpenStreetMap-bijdragers.</desc><link href="${osmUrl}"><text>OpenStreetMap-bijdragers</text></link></metadata>
${waypoints.join('\n')}
<trk><name>${xml(name)}</name><type>${mobility.gpxType}</type>\n${segments.join('\n')}\n</trk>\n</gpx>\n`;
}

export function surfaceBreakdown(trip) {
  const legs = legsFor(trip);
  if (!legs.length || legs.some((leg) => !finite(leg.km) || leg.km <= 0)) return null;
  const km = legs.reduce((sum, leg) => sum + leg.km, 0);
  let paved = 0, unpaved = 0;
  for (const leg of legs) {
    const p = leg.signals?.pavedKm, u = leg.signals?.unpavedKm;
    if (!finite(p) || !finite(u) || p < 0 || u < 0 || p + u > leg.km + 1e-8) continue;
    paved += p;
    unpaved += u;
  }
  return { km, paved, unpaved, unknown: Math.max(0, km - paved - unpaved) };
}

const surfaceKinds = [['paved', 'Verhard'], ['unpaved', 'Onverhard'], ['unknown', 'Onbekend']];
const surfaceKeys = new Set(surfaceKinds.map(([key]) => key));

export function surfaceTimeline(trip) {
  const outbound = routeParts(trip.route), inbound = routeParts(trip.returnRoute);
  if (!outbound.length || trip.returnRoute && !inbound.length) return null;
  const segments = [];
  const totals = { paved: 0, unpaved: 0, unknown: 0 };
  let metres = 0, returnAtM = null;
  for (const [direction, legs] of [[0, outbound], [1, inbound]]) {
    if (direction && legs.length) returnAtM = metres;
    for (const leg of legs) {
      if (!finite(leg.km) || leg.km <= 0 || !Array.isArray(leg.surfaceSegments) || segments.length + leg.surfaceSegments.length > 2000) return null;
      let currentM = 0;
      for (const segment of leg.surfaceSegments) {
        const { kind, startM, endM } = segment ?? {};
        if (!surfaceKeys.has(kind) || startM !== currentM || !Number.isSafeInteger(endM) || endM <= startM) return null;
        segments.push({ kind, startM: startM + metres, endM: endM + metres });
        totals[kind] += endM - startM;
        currentM = endM;
      }
      if (currentM <= 0 || Math.abs(currentM - leg.km * 1000) > 1e-6) return null;
      metres += currentM;
    }
  }
  return { segments, metres, returnAtM,
    breakdown: { km: metres / 1000, paved: totals.paved / 1000, unpaved: totals.unpaved / 1000, unknown: totals.unknown / 1000 } };
}

function segmentKm([lonA, latA], [lonB, latB]) {
  return 111.195 * Math.hypot((lonA - lonB) * Math.cos((latA + latB) * Math.PI / 360), latA - latB);
}

export function elevationProfile(trip) {
  const legs = legsFor(trip);
  const series = [];
  let min = Infinity, max = -Infinity, km = 0, known = 0, total = 0, coveredKm = 0, ascent = 0;
  let ascentKnown = !!legs.length;
  for (const leg of legs) {
    const geometry = leg.coordinates;
    const traced = [0];
    for (let i = 1; i < geometry.length; i++) traced.push(traced.at(-1) + segmentKm(geometry[i - 1], geometry[i]));
    const length = traced.at(-1);
    const legKm = finite(leg.km) && leg.km > 0 ? leg.km : length;
    const ratio = length > 0 ? legKm / length : 0;
    let active = [];
    for (let i = 0; i < geometry.length; i++) {
      total++;
      const height = leg.elevationM?.[i];
      if (!validElevation(height)) {
        if (active.length) series.push(active);
        active = [];
        continue;
      }
      known++;
      min = Math.min(min, height);
      max = Math.max(max, height);
      if (active.length) coveredKm += (traced[i] - traced[i - 1]) * ratio;
      active.push([km + traced[i] * ratio, height]);
    }
    if (active.length) series.push(active);
    if (finite(leg.signals?.ascentM) && leg.signals.ascentM >= 0) ascent += leg.signals.ascentM;
    else ascentKnown = false;
    km += legKm;
  }
  return { series, min: known ? min : null, max: known ? max : null, known, total, km, coveredKm,
    ascent: ascentKnown ? ascent : null };
}

const formatKm = (km) => (km > 0 && km < 0.05 ? '<0,1' : nf.format(km)) + ' km';
function renderSurface(doc, trip) {
  const figure = node(doc, 'figure', 'route-insight route-surface');
  const timeline = surfaceTimeline(trip);
  const breakdown = timeline?.breakdown ?? surfaceBreakdown(trip);
  const title = node(doc, 'figcaption', '', 'Wegdek');
  figure.append(title);
  if (!breakdown) {
    figure.append(node(doc, 'p', 'route-view-hint', 'Ondergrond niet beschikbaar voor deze route.'));
    return figure;
  }
  const ordered = !!(timeline && breakdown.paved + breakdown.unpaved > 0);
  figure.dataset.surfaceView = ordered ? 'distance' : 'composition';
  const graphic = node(doc, 'div', 'route-surface-graphic');
  graphic.setAttribute('aria-hidden', 'true');
  const bar = node(doc, 'div', 'route-surface-bar');
  const slices = ordered ? timeline.segments.map(({ kind, startM, endM }) => ({kind, width: (endM - startM) / timeline.metres,
    label: `${formatKm(startM / 1000)}–${formatKm(endM / 1000)} · ${surfaceKinds.find(([key]) => key === kind)[1]}`}))
    : surfaceKinds.map(([kind]) => ({ kind, width: breakdown[kind] / breakdown.km }));
  for (const {kind, width, label} of slices) {
    if (width <= 0) continue;
    const segment = node(doc, 'span', 'route-surface-' + kind);
    segment.style.flexGrow = String(width);
    if (label) segment.title = label;
    bar.append(segment);
  }
  graphic.append(bar);
  if (ordered) {
    const scale = node(doc, 'div', 'route-surface-scale');
    scale.append(node(doc, 'span', '', 'Start · 0 km'), node(doc, 'span', '', formatKm(breakdown.km / 2)),
      node(doc, 'span', '', formatKm(breakdown.km)));
    graphic.append(scale);
    if (timeline.returnAtM != null) {
      const divider = node(doc, 'span', 'route-surface-return');
      divider.style.left = 100 * timeline.returnAtM / timeline.metres + '%';
      divider.title = 'Start terugrit · ' + formatKm(timeline.returnAtM / 1000);
      bar.append(divider);
    }
  }
  const legend = node(doc, 'ul', 'route-insight-legend');

  for (const [key, name] of surfaceKinds) {
    const km = breakdown[key];
    if(!km)continue;
    const item = node(doc, 'li', 'route-surface-' + key);
    const swatch = node(doc, 'span', 'route-surface-swatch');
    swatch.setAttribute('aria-hidden', 'true');
    const content = node(doc, 'span', 'route-surface-stat');
    const details = node(doc, 'span', 'route-surface-stat-detail');
    details.append(node(doc, 'span', '', name), node(doc, 'span', 'route-surface-km', formatKm(km)));
    content.append(details);
    item.append(swatch, content);
    legend.append(item);
  }
  if(!ordered)figure.append(node(doc,'small','','Verdeling over de hele route'));
  figure.append(graphic,legend);
  return figure;
}

function renderElevation(doc, profile) {
  const figure = node(doc, 'figure', 'route-insight route-altitude');
  figure.append(node(doc, 'figcaption', '', 'Hoogteprofiel'));
  if (!profile.known || !profile.km) {
    figure.append(node(doc, 'p', 'route-view-hint', 'Hoogtepunten niet beschikbaar voor deze route.'));
    return figure;
  }
  const lower = Math.floor((profile.min - 4) / 10) * 10;
  const upper = Math.ceil((profile.max + 4) / 10) * 10;
  const width = 340, height = 45, left = 0, top = 4, right = 0, bottom = 2;
  const plotBottom = height - bottom, plotRight = width - right;
  const x = (km) => left + km / profile.km * (plotRight - left);
  const y = (m) => top + (upper - m) / (upper - lower) * (plotBottom - top);
  const chart = svg(doc, 'svg', { class: 'route-elevation-chart', viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true',preserveAspectRatio:'none' });
  for (const points of profile.series) {
    if (points.length === 1) {
      chart.append(svg(doc, 'circle', { cx: x(points[0][0]), cy: y(points[0][1]), r: 2.5, class: 'route-chart-dot' }));
      continue;
    }
    const path = points.map(([km, m]) => `${x(km).toFixed(2)},${y(m).toFixed(2)}`).join(' L');
    chart.append(svg(doc, 'path', { class: 'route-chart-fill', d: `M${x(points[0][0])},${plotBottom} L${path} L${x(points.at(-1)[0])},${plotBottom} Z` }),
      svg(doc, 'path', { class: 'route-chart-line', d: 'M' + path }));
  }
  figure.append(chart);
  if(profile.ascent!=null){
    const values=[int.format(profile.ascent)+' m stijgen'];
    if(profile.known===profile.total){
      const delta=profile.series.reduce((sum,part)=>sum+part.at(-1)[1]-part[0][1],0);
      values.push(int.format(Math.max(0,profile.ascent-delta))+' m dalen');
    }
    figure.append(node(doc,'small','','Ca. '+values.join(' · ')));
  }
  return figure;
}

function project([lon, lat]) {
  const sin = Math.sin(lat * Math.PI / 180);
  return [(lon + 180) / 360, (1 - Math.log((1 + sin) / (1 - sin)) / (2 * Math.PI)) / 2];
}

function stopPoint(place) {
  const lon = place?.lon, lat = place?.lat;
  return lon != null && lat != null && lon !== '' && lat !== '' && validPoint([Number(lon), Number(lat)])
    ? [Number(lon), Number(lat)] : null;
}

const iconPaths={
  Natuur:'M-6 4Q-7 -4 6 -6Q7 5 -3 5 M-6 7L3 -2',
  Evenement:'M-6 -5H6V6H-6Z M-6 -1H6 M-3 -7V-3 M3 -7V-3',
  Fietspomp:'M-6 6H3 M-2 5V-3H1V5 M0 -3V-7 M-4 -7H4 M1 3Q6 7 6 1V-2',
  WC:'M-6 -6H-2V1H6Q5 5 1 5H0V7H-4V3L-6 1Z M-6 -2H-2 M0 1H6',
  Drinkwater:'M0 -7Q-9 3 -4 6Q1 10 5 5Q8 2 0 -7Z',
  Museum:'M-7 -3L0 -7L7 -3Z M-5 -1V4 M0 -1V4 M5 -1V4 M-7 6H7',
  Gebouw:'M-7 6V-5H-4V-2H-1V-5H2V-2H5V-5H7V6Z M-2 6V2Q0 -1 2 2V6',
  Stop:'M0 7Q-8 -1 -4 -5Q0 -9 4 -5Q8 -1 0 7Z M-1 -2H1',
  Pauze:'M-6 -4H3V2Q3 6 -1 6Q-6 6 -6 2Z M4 -3Q9 -3 6 1H3'
};
function categoryIcon(place){
  const tags=activityCategories(place,place.kind==='event'?'event':'place');
  if(tags.includes('museum'))return 'Museum';
  if(tags.includes('heritage'))return 'Gebouw';
  if(tags.includes('nature'))return 'Natuur';
  if(tags.includes('event'))return 'Evenement';
  return 'Stop';
}

function routeMarkers(trip, outbound, editable = false) {
  const selected = trip.selectedPoi ?? null;
  let cities;
  if (trip.distanceDriven === true) {
    const start=outbound[0].coordinates[0], end=outbound.at(-1).coordinates.at(-1);
    cities=[{ point:start,name:trip.startCity?.name?'Vertrek · '+trip.startCity.name:'Vertrek',icon:'A',type:'city' }];
    if (Math.abs(start[0]-end[0])+Math.abs(start[1]-end[1])>.00005) {
      const role=trip.returnRoute?'Keerpunt':'Aankomst';
      cities.push({point:end,name:trip.destinationCity?.name?role+' · '+trip.destinationCity.name:role,icon:'B',type:'city'});
    }
  } else if (trip.edited === true || trip.exactStops === true) {
    const start = stopPoint(trip.startCity ?? trip.cities?.[0]) ?? outbound[0].coordinates[0];
    cities = [{ point: start, name: 'Vertrek', icon: 'S', type: 'city' }];
  } else {
    cities = (trip.cities ?? []).map((city, i) => {
      const anchor = i === 0 ? outbound[0].waypoints?.[0] ?? outbound[0].coordinates[0]
        : i === trip.cities.length - 1 ? outbound.at(-1).waypoints?.at(-1) ?? outbound.at(-1).coordinates.at(-1) : null;
      return { point: validPoint(anchor) ? anchor : stopPoint(city), name: city.name, icon: String(i + 1), type: 'city' };
    });
  }
  const allVisits=(trip.visits??[]).filter(({kind})=>kind!=='through');
  const visits=editable?allVisits:allVisits.slice(0,12);

  const visitMarkers=visits.map((visit)=>{
    if(editable && visit.kind==='activity' && visit.key){
      return {point:stopPoint(visit),name:visit.name,icon:categoryIcon(visit),type:'planned-stop',key:visit.key,visit,planned:true};
    }
    const type=visit.kind==='pause'?'pause':'visit';
    return {point:stopPoint(visit),name:visit.name,icon:type==='pause'?'Pauze':categoryIcon(visit),type};
  });
  const landmarks = (trip.landmarks ?? []).map(place => ({
    point:stopPoint(place), name:'Langs '+place.name, icon:'Gebouw', type:'landmark',
  }));
  const pois = (trip.pois?.items ?? []).slice(0, 12);
  if (selected && !pois.some((poi) => poi === selected || selected.id && selected.id === poi.id)) pois.unshift(selected);
  const poiMarkers = pois.filter((poi) => !visits.some((visit) => editable && poi.key && visit.key
    ? poi.key === visit.key : poi.id && poi.id === visit.id
      || poi.name === visit.name && stopPoint(poi)?.join(',') === stopPoint(visit)?.join(','))).map((poi, i) => ({
    point: stopPoint(poi), name: poi.name, icon:categoryIcon(poi),
    ...(editable&&poi.key?{key:poi.key,visit:poi,planned:false}:{}),
    type: selected && (poi === selected || selected.id && selected.id === poi.id) ? 'selected' : 'poi',
  }));
  const symbols = { toilet: 'WC', repair: 'Fietspomp', water: 'Drinkwater' };

  const facilities = trip.services?.items ?? [];
  const services = [...facilities.filter(x=>x.category!=='water').slice(0,12), ...facilities.filter(x=>x.category==='water').slice(0,4)]
    .filter(item=>Object.hasOwn(symbols,item.category)).map((item) => ({
    point: stopPoint(item), name: item.name, type: 'service-' + item.category,
    icon: symbols[item.category],
  }));
  const arranged=editable?[...cities,...visitMarkers.filter(marker=>!marker.key),...services,...poiMarkers,...landmarks,
    ...visitMarkers.filter(marker=>marker.key)]:[...cities,...visitMarkers,...poiMarkers,...landmarks,...services];
  return arranged.filter((marker) => marker.point && marker.name);
}

let stopPopoverSequence=0;
function createMap(doc, outbound, inbound, markers, label, edited, compact = false, onStopToggle, routeLabel='Fietsroute') {
  const win = doc.defaultView;
  const figure = node(doc, 'figure', 'route-map');
  const viewport = node(doc, 'div', 'route-map-viewport');
  viewport.tabIndex = 0;
  viewport.setAttribute('role', 'region');
  viewport.setAttribute('aria-label', label + '. Pijltjestoetsen verschuiven de kaart; plus en min zoomen.');
  const tiles = node(doc, 'div', 'route-map-tiles');
  tiles.setAttribute('aria-hidden', 'true');
  const overlay = svg(doc, 'svg', { class:'route-map-overlay',
    role:'group','aria-label':'Punten op de kaart' });
  const frame = node(doc, 'div', 'route-map-frame');
  const controls = node(doc, 'div', 'route-map-controls');
  const credit = node(doc, 'a', 'route-map-credit', '© OpenStreetMap-bijdragers');
  credit.href = osmUrl;
  credit.target = '_blank';
  credit.rel = 'noopener';
  const tileStatus = node(doc, 'span', 'route-map-status');
  const live = node(doc, 'span', 'route-map-live');
  live.setAttribute('role', 'status');
  const cursor=svg(doc,'circle',{r:6,fill:'#fff',stroke:'#252525','stroke-width':3,visibility:'hidden','pointer-events':'none'});
  overlay.append(cursor);let cursorPoint;
  const entries = new Map();
  const projected = [...outbound, ...inbound].map((leg) => leg.coordinates.map(project));
  let west = Infinity, east = -Infinity, north = Infinity, south = -Infinity;
  for (const line of projected) for (const [x, y] of line) {
    west = Math.min(west, x); east = Math.max(east, x);
    north = Math.min(north, y); south = Math.max(south, y);
  }
  for (const {point, type} of markers) {
    if (type === 'poi' || type.startsWith('service-')) continue; // Optional suggestions should not zoom out the actual route.
    const [x, y] = project(point);
    west = Math.min(west, x); east = Math.max(east, x);
    north = Math.min(north, y); south = Math.max(south, y);
  }
  const origin = [(west + east) / 2, (north + south) / 2];
  const drawingScale = 256 * 2 ** 16;
  const drawing = svg(doc, 'g', {'aria-hidden':'true'});
  const layers = projected.map((line, i) => {
    const d = 'M' + line.map(([x, y]) => `${((x - origin[0]) * drawingScale).toFixed(2)},${((y - origin[1]) * drawingScale).toFixed(2)}`).join('L');
    return [svg(doc, 'path', { class: 'route-map-line route-map-halo', d }),
      svg(doc, 'path', { class: `route-map-line route-map-line-${i < outbound.length ? 0 : 1}`, d })];
  });
  const outwardLines = layers.slice(0, outbound.length).map(([, color]) => color);
  const returnLines = layers.slice(outbound.length).map(([, color]) => color);
  // Separate the return dashes from the solid line even on shared roads.
  const returnEdges = returnLines.map(line => svg(doc, 'path', {
    class: 'route-map-line route-map-return-edge', d: line.getAttribute('d')
  }));
  drawing.append(...layers.map(([outline]) => outline), ...outwardLines, ...returnEdges, ...returnLines);
  overlay.append(drawing);
  let width = 0, height = 0, center = [...origin];
  let zoom = 10, fitted = true, enabled = false, renderId = 0, selected = null;
  const drag = new Map();
  let markerNodes=[], restoreMarkerFocus=null;
  const markerKey=({key,type,point,name})=>key?'stop:'+key:[type,...point,name].join('');
  const popup=onStopToggle?makeRouteStopPopover(doc,{id:'route-stop-popup-'+(++stopPopoverSequence),onToggle:onStopToggle,onClose:closePopup}):null;
  const facilityCard=node(doc,'section','route-stop-popup route-facility-popup');
  facilityCard.hidden=true;
  facilityCard.id='route-facilities-'+(++stopPopoverSequence);
  facilityCard.setAttribute('role','dialog');
  const facilityTitle=node(doc,'h3');
  facilityTitle.id=facilityCard.id+'-title';
  facilityCard.setAttribute('aria-labelledby',facilityTitle.id);
  const facilityList=node(doc,'ul','route-facility-list');
  const facilityClose=button(doc,'×',()=>closeFacilities(true),'Sluit voorzieningen');
  facilityClose.classList.add('route-stop-popup-close');
  facilityCard.append(facilityTitle,facilityClose,facilityList);
  let facilityTrigger=null;
  function closeFacilities(restore=false) {
    if(facilityCard.hidden)return;
    facilityCard.hidden=true;
    facilityTrigger?.node.setAttribute('aria-expanded','false');
    if(restore)(facilityTrigger?.visible?facilityTrigger.node:viewport).focus({preventScroll:true});
    facilityTrigger=null;
  }
  function openFacilities(entry) {
    const restore=facilityTrigger===entry;
    closeFacilities(restore);
    if(restore)return;
    selectMarker(null);
    facilityTrigger=entry;
    facilityTitle.textContent=entry.groupLabel;
    facilityClose.setAttribute('aria-label',entry.marker.key?'Sluit mogelijke stops':'Sluit voorzieningen');
    facilityList.replaceChildren(...entry.group.map(({entry:member})=>{
      const item=node(doc,'li');
      item.append(button(doc,member.marker.name,()=>{
        const key=markerKey(member.marker);
        const current=markerNodes.find(value=>markerKey(value.marker)===key);
        if(!current){closeFacilities(true);return;}
        closeFacilities();
        activateMarker(current.marker);
        if(current.marker.key){schedule();return;}
        zoom=Math.max(zoom,15);
        restoreMarkerFocus=key;
        viewport.focus({preventScroll:true});
        schedule();
      }));
      return item;
    }));
    facilityCard.hidden=false;
    entry.node.setAttribute('aria-expanded','true');
    facilityClose.focus({preventScroll:true});
  }
  function closePopup() {
    const previous=selected;
    selectMarker(null);
    const entry=previous&&markerNodes.find(value=>markerKey(value.marker)===markerKey(previous));
    if(entry?.visible)entry.node.focus({preventScroll:true});
    else viewport.focus({preventScroll:true});
  }
  function activateMarker(marker) {
    closeFacilities();
    if(marker.key&&popup){
      selectMarker(marker);
      popup.action.focus({preventScroll:true});
      return;
    }
    const previous=selected===marker?null:marker;
    selectMarker(previous);
    if(previous){center=project(marker.point); fitted=false; zoom=Math.max(zoom,13); schedule();}
  }
  function pointerStop(event, fallback) {
    if (!fallback.marker.key || !event.detail) return fallback;
    // The 44 px touch targets can overlap. For pointer input, prefer the
    // visible center nearest the tap, not the last-painted transparent halo.
    const distance = (node) => {
      const m=node?.hasAttribute('transform') && node.getScreenCTM();
      return m ? (m.e-event.clientX)**2+(m.f-event.clientY)**2 : Infinity;
    };
    let closest=fallback, best=distance(fallback.node);
    for (const entry of markerNodes) {
      if (!entry.visible || !entry.marker.key || entry===fallback) continue;
      const next=distance(entry.node);
      if (next<best) { best=next; closest=entry; }
    }
    return closest;
  }
  function makeMarker(marker) {
    const label=marker.key?(marker.planned?'Geplande stop · ':'Mogelijke stop · ')+marker.name:marker.icon+' '+marker.name;
    const mark=svg(doc,'g',{class:`route-pin route-pin-${marker.type}`,'data-route-marker':marker.icon,display:'none',
      ...(marker.key?{role:'button',tabindex:'-1','aria-label':label,'aria-expanded':'false','aria-controls':popup.panel.id,
        'data-route-stop-key':marker.key,'data-route-stop-state':marker.planned?'planned':'suggested'}:{role:'button',tabindex:'-1','aria-label':label})});
    const style=marker.planned?svg(doc,'rect',{x:-10,y:-10,width:20,height:20,rx:3,class:'route-pin-stop-body'}):
      svg(doc,'circle',{r:marker.type==='city'?12:10,...(marker.key?{class:'route-pin-stop-body'}:{})});
    const leader=svg(doc,'line',{class:'route-pin-leader',x1:0,y1:0,x2:0,y2:0,hidden:'','aria-hidden':'true'});
    mark.append(leader);
    if(marker.key)mark.append(svg(doc,'circle',{r:22,class:'route-pin-target','aria-hidden':'true'}));
    const count=svg(doc,'text',{x:10,y:-8,'text-anchor':'middle','aria-hidden':'true',class:'route-facility-count',display:'none'});
    mark.append(style,iconPaths[marker.icon]?svg(doc,'path',{d:iconPaths[marker.icon],fill:'none',stroke:'white','stroke-width':1.6}):svg(doc,'text',{'text-anchor':'middle',y:4,'aria-hidden':'true'},marker.icon));
    if(marker.type.startsWith('service-')||marker.type==='poi'&&marker.key)mark.append(count);
    const entry={node:mark,marker,leader,label,count,group:null,visible:false,projected:project(marker.point)};
    const activate=(event)=>{ const target=pointerStop(event,entry); if(target.group)openFacilities(target);else activateMarker(target.marker); };
    overlay.append(mark);
    mark.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' '){
        event.preventDefault();event.stopPropagation();activate(event);
      }
    });
    mark.addEventListener('click',activate);
    return entry;
  }

  const zoomIn = button(doc, '+', () => adjustZoom(1), 'Inzoomen');
  const zoomOut = button(doc, '−', () => adjustZoom(-1), 'Uitzoomen');
  const reset = button(doc, 'Hele route', () => { fitted = true; fit(); closeFacilities(); selectMarker(null); schedule(); }, 'Toon de hele route');
  controls.append(zoomIn, zoomOut, reset);
  viewport.append(tiles, overlay);
  frame.append(viewport, controls, credit, tileStatus);
  if(popup)frame.append(popup.panel);
  frame.append(facilityCard);
  frame.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    if(!facilityCard.hidden){event.stopPropagation();closeFacilities(true);}
    else if(popup && !popup.panel.hidden){event.stopPropagation(); closePopup();}
  });
  figure.append(frame, live);
  function setMarkers(next) {
    const previous=selected?markerKey(selected):null;
    const focused=markerNodes.find(({node:pin})=>doc.activeElement===pin);
    const hadPopupFocus=popup?.panel.contains(doc.activeElement);
    const facilityKey=facilityTrigger?markerKey(facilityTrigger.marker):null;
    for (const {node:pin} of markerNodes) pin.remove();
    markerNodes=next.map(makeMarker);
    if(facilityKey!==null){
      facilityTrigger=markerNodes.find(entry=>markerKey(entry.marker)===facilityKey)??null;
      if(!facilityTrigger)closeFacilities(facilityCard.contains(doc.activeElement));
    }
    selectMarker(previous?next.find(marker=>markerKey(marker)===previous)??null:null);
    if (focused) {
      restoreMarkerFocus=markerKey(focused.marker);
      viewport.focus({preventScroll:true});
    } else if(hadPopupFocus && popup.panel.hidden)viewport.focus({preventScroll:true});
    schedule();
  }
  setMarkers(markers);

  function selectMarker(marker) {
    selected = marker;
    for (const m of markerNodes) {
      const open=m.marker===marker;
      if(!m.group)m.node.setAttribute(m.marker.key?'aria-expanded':'aria-pressed',String(open));
      m.node.classList.toggle('route-pin-active',open);
    }
    popup?.show(marker?.key ? marker : null);
    live.textContent = marker&&!marker.key ? marker.name : '';
    live.classList.toggle('route-map-place-name',!!marker&&!marker.key);
  }
  function fit() {
    const dx = Math.max(0.000001, east - west), dy = Math.max(0.000001, south - north);
    const margin = Math.min(45, width / 5, height / 5);
    zoom = clamp(Math.floor(Math.log2(Math.min((width - 2 * margin) / dx, (height - 2 * margin) / dy) / 256)), 5, 16);
    center = [...origin];
  }
  function schedule() {
    if (!renderId && width && height && figure.isConnected) renderId = win.requestAnimationFrame(render);
  }
  function adjustZoom(delta, offset = [0, 0]) {
    const oldScale = 256 * 2 ** zoom;
    const previous = zoom;
    zoom = clamp(zoom + delta, 5, 18);
    if (zoom === previous) return;
    const newScale = 256 * 2 ** zoom;
    center = center.map((n, i) => n + offset[i] * (1 / oldScale - 1 / newScale));
    fitted = false; schedule();
  }
  function pan(dx, dy) {
    const scale = 256 * 2 ** zoom;
    center = [center[0] + dx / scale, center[1] + dy / scale];
    fitted = false; schedule();
  }
  function updateTiles(scale, left, top) {
    // Lazy-load only visible views. Keep the last viewport’s bounded tile set
    // during brief scroll/layout changes; evict it normally on the next visible render.
    if (!enabled) return;
    const positions = new Set();
    const z = Math.floor(zoom), world = 2 ** z, piece = scale / world;
    const fromX = Math.max(0, Math.floor(left / piece)), toX = Math.min(world - 1, Math.floor((left + width - 1) / piece));
    const fromY = Math.max(0, Math.floor(top / piece)), toY = Math.min(world - 1, Math.floor((top + height - 1) / piece));
    for (let x = fromX; x <= toX; x++) for (let y = fromY; y <= toY; y++) {
      const key = `${z}/${x}/${y}`;
      positions.add(key);
      if (!entries.has(key)) {
        const image = node(doc, 'img', 'route-map-tile');
        image.alt = '';
        image.draggable = false;
        image.referrerPolicy = 'strict-origin-when-cross-origin';
        const tile = { image, state: 'pending' };
        image.addEventListener('load', () => { tile.state = 'ok'; image.classList.add('route-map-tile-ready'); updateStatus(); });
        image.addEventListener('error', () => { tile.state = 'error'; updateStatus(); });
        entries.set(key, tile);
        image.src = `${tileUrl}/${key}.png`;
        tiles.append(image);
      }
      const { image } = entries.get(key);
      image.style.cssText = `left:${x * piece - left}px;top:${y * piece - top}px;width:${piece + .4}px;height:${piece + .4}px`;
    }
    for (const [key, {image}] of entries) if (!positions.has(key)) { image.remove(); entries.delete(key); }
    updateStatus();
  }
  function updateStatus() {
    const result = [...entries.values()].map(({state}) => state);
    const hasTiles = result.includes('ok'), pending = result.includes('pending');
    const message = pending && !hasTiles ? 'Achtergrondkaart laden…'
      : !pending && result.includes('error')
        ? hasTiles ? 'Achtergrondkaart deels beschikbaar' : 'Achtergrondkaart niet beschikbaar' : '';
    if (tileStatus.textContent !== message) tileStatus.textContent = message;
  }
  function render() {
    renderId = 0;
    if (!viewport.isConnected || !width || !height) return;
    const scale = 256 * 2 ** zoom;
    center = [clamp(center[0], width / (2 * scale), 1 - width / (2 * scale)),
      clamp(center[1], height / (2 * scale), 1 - height / (2 * scale))];
    const left = center[0] * scale - width / 2;
    const top = center[1] * scale - height / 2;
    overlay.setAttribute('viewBox', `0 0 ${width} ${height}`);
    drawing.setAttribute('transform', `translate(${origin[0] * scale - left} ${origin[1] * scale - top}) scale(${scale / drawingScale})`);
    if(cursorPoint){cursor.setAttribute('cx',cursorPoint[0]*scale-left);cursor.setAttribute('cy',cursorPoint[1]*scale-top);overlay.append(cursor);}
    const positions=markerNodes.map(entry=>({entry, anchor:[entry.projected[0]*scale-left,entry.projected[1]*scale-top]}));
    const priority=({entry:{marker:{type}}})=>type==='city'?0:
      ['planned-stop','visit','pause'].includes(type)?1:type==='landmark'?2:type.startsWith('service-')?4:3;
    const reserved=[];
    const inside=(p,inset=0)=>p[0]>=inset&&p[0]<=width-inset&&p[1]>=inset&&p[1]<=height-inset;
    // Group like facilities, and optional stops of the same icon at overview scale.
    // Never group endpoints, passing landmarks, planned stops or an open stop.
    const groupKind=({type,key,icon})=>type.startsWith('service-')?type:type==='poi'&&key&&zoom<15?'poi:'+icon:null;
    const grouped=new Set(), assigned=new Set();
    const nearby=positions.filter(({entry,anchor})=>groupKind(entry.marker)&&entry.marker!==selected&&inside(anchor,14));
    for(const {entry} of positions)entry.group=null;
    for(const seed of nearby){
      if(assigned.has(seed))continue;
      const close=nearby.filter(other=>other!==seed&&!assigned.has(other)&&groupKind(other.entry.marker)===groupKind(seed.entry.marker)
        &&Math.hypot(other.anchor[0]-seed.anchor[0],other.anchor[1]-seed.anchor[1])<(seed.entry.marker.key?32:40));
      if(!close.length)continue;
      seed.entry.group=[seed,...close];
      assigned.add(seed);
      close.forEach(other=>{grouped.add(other);assigned.add(other);});
    }
    const facilityNames={'service-toilet':'toiletten','service-repair':'fietsherstelpunten','service-water':'drinkwaterpunten'};
    // Anchor the endpoints. At crowded zoom levels, reserve space for planned
    // stops first and keep each moved symbol tied to its verified location.
    // Only the symbols move: the route line and exported waypoints do not.
    for(const position of positions.sort((a,b)=>priority(a)-priority(b))){
      const {entry,anchor}=position, rank=priority(position);
      let at=anchor;
      if(!grouped.has(position)&&inside(anchor)){
        const clear=p=>reserved.every(other=>Math.hypot(p[0]-other.point[0],p[1]-other.point[1])>=(other.city?27:24));
        if(rank!==0&&!clear(anchor)){
          const directions=[0,Math.PI,Math.PI/2,-Math.PI/2,Math.PI/4,-Math.PI/4,3*Math.PI/4,-3*Math.PI/4];
          const room=[24,29,41,53,65].flatMap(radius=>directions
            .map(angle=>[anchor[0]+radius*Math.cos(angle),anchor[1]+radius*Math.sin(angle)]));
          at=room.find(p=>inside(p,14)&&clear(p))??anchor;
        }
        reserved.push({point:at,city:rank===0});
      }
      entry.leader.toggleAttribute('hidden',at===anchor);
      if(at!==anchor){
        entry.leader.setAttribute('x2',(anchor[0]-at[0]).toFixed(1));
        entry.leader.setAttribute('y2',(anchor[1]-at[1]).toFixed(1));
      }
      // A point beyond the viewport must not receive keyboard or pointer input.
      const visible=!grouped.has(position)&&inside(at);
      if(rank===4||entry.marker.type==='poi'&&entry.marker.key){
        entry.node.classList.toggle('route-pin-facility-group',!!entry.group);
        if(entry.group){
          entry.groupLabel=entry.group.length+' '+(entry.marker.key?'mogelijke stops':facilityNames[entry.marker.type]);
          entry.count.textContent=String(entry.group.length);
          entry.count.removeAttribute('display');
          entry.node.setAttribute('aria-controls',facilityCard.id);
          entry.node.setAttribute('aria-expanded',String(facilityTrigger===entry));
          entry.node.removeAttribute('aria-pressed');
        }else{
          entry.count.setAttribute('display','none');
          if(entry.marker.key){
            entry.node.setAttribute('aria-controls',popup.panel.id);
            entry.node.setAttribute('aria-expanded',String(selected===entry.marker));
          }else{
            entry.node.removeAttribute('aria-controls');
            entry.node.removeAttribute('aria-expanded');
            entry.node.setAttribute('aria-pressed',String(selected===entry.marker));
          }
        }
        entry.node.setAttribute('aria-label',entry.group?entry.groupLabel:entry.label);
      }
      if(!visible && doc.activeElement===entry.node)viewport.focus({preventScroll:true});
      entry.visible=visible;
      if(visible)entry.node.removeAttribute('display');
      else entry.node.setAttribute('display','none');
      entry.node.setAttribute('tabindex',visible?'0':'-1');
      entry.node.setAttribute('transform',`translate(${at[0].toFixed(1)} ${at[1].toFixed(1)})`);
    }
    if(facilityTrigger&&(!facilityTrigger.visible||!facilityTrigger.group))closeFacilities(facilityCard.contains(doc.activeElement));
    if(restoreMarkerFocus!==null){
      if(doc.activeElement===viewport){
        markerNodes.find(entry=>entry.visible&&markerKey(entry.marker)===restoreMarkerFocus)?.node.focus({preventScroll:true});
      }
      restoreMarkerFocus=null;
    }
    zoomIn.disabled = zoom >= 18; zoomOut.disabled = zoom <= 5;
    updateTiles(scale, left, top);
  }

  viewport.addEventListener('keydown', (event) => {
    const shifts = { ArrowLeft: [-48, 0], ArrowUp: [0, -48], ArrowRight: [48, 0], ArrowDown: [0, 48] };
    if (shifts[event.key]) pan(...shifts[event.key]);
    else if (event.key === '+' || event.key === '=') adjustZoom(1);
    else if (event.key === '-') adjustZoom(-1);
    else return;
    event.preventDefault();
  });
  viewport.addEventListener('wheel', (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const rect = viewport.getBoundingClientRect();
    adjustZoom(event.deltaY < 0 ? 1 : -1, [event.clientX - rect.left - width / 2, event.clientY - rect.top - height / 2]);
  }, { passive: false });
  viewport.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || drag.size >= 2 || event.target.closest?.('.route-pin')) return;
    viewport.setPointerCapture?.(event.pointerId);
    drag.set(event.pointerId, [event.clientX, event.clientY]);
    viewport.classList.add('route-map-dragging');
  });
  viewport.addEventListener('pointermove', (event) => {
    const before = drag.get(event.pointerId);
    if (!before) return;
    const after = [event.clientX, event.clientY];
    const other = [...drag.entries()].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      const prior = Math.hypot(before[0] - other[0], before[1] - other[1]);
      const next = Math.hypot(after[0] - other[0], after[1] - other[1]);
      const rect = viewport.getBoundingClientRect();
      if (prior > 8 && next > 8) adjustZoom(Math.log2(next / prior), [
        (other[0] + after[0]) / 2 - rect.left - width / 2,
        (other[1] + after[1]) / 2 - rect.top - height / 2,
      ]);
      pan((before[0] - after[0]) / 2, (before[1] - after[1]) / 2);
    } else pan(before[0] - after[0], before[1] - after[1]);
    drag.set(event.pointerId, after);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    viewport.addEventListener(type, ({pointerId}) => {
      drag.delete(pointerId);
      if (!drag.size) viewport.classList.remove('route-map-dragging');
    });
  }
  viewport.addEventListener('dblclick', (event) => {
    const rect = viewport.getBoundingClientRect();
    adjustZoom(1, [event.clientX - rect.left - width / 2, event.clientY - rect.top - height / 2]);
  });

  // Observe the parent only while it has a layout box. On removal, clear observer to avoid leaking
  // maps when the planner replaces cards after a new search.
  function size() {
    const w = viewport.clientWidth, h = viewport.clientHeight;
    if (!w || !h) return;
    if (w !== width || h !== height) {
      width = w; height = h;
      if (fitted) fit();
    }
    schedule();
  }
  // The intersection observer fires only after insertion: hidden/closed details have no tile traffic.
  let attached = false;
  const intersection = new win.IntersectionObserver(([entry]) => {
    enabled = entry.isIntersecting;
    if (figure.isConnected) attached = true;
    else if (attached) return dispose();
    if (enabled) size();
  });
  const resize = new win.ResizeObserver(size);
  intersection.observe(viewport);
  resize.observe(viewport);
  function dispose() {
    intersection.disconnect(); resize.disconnect();
    if (renderId) win.cancelAnimationFrame(renderId);
    entries.clear();
  }
  return { figure, dispose, setMarkers,inspect(point){if(!point)return;cursorPoint=project([point.lon,point.lat]);cursor.setAttribute('visibility','visible');schedule();} };
}

const noticeDates = new Intl.DateTimeFormat('nl-BE', { day:'numeric', month:'long', timeZone:'UTC' });
const noticeDay = day => noticeDates.format(new Date(day + 'T12:00:00Z'));
const box = ([x,y],[a,b]) => [Math.min(x,a),Math.min(y,b),Math.max(x,a),Math.max(y,b)];
const boxesTouch = (a,b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
const turn = (a,b,c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const edgesTouch = (a,b,c,d) => boxesTouch(box(a,b),box(c,d)) &&
  turn(a,b,c)*turn(a,b,d) <= 0 && turn(c,d,a)*turn(c,d,b) <= 0;
const walloonRings = regions.find(({name})=>name==='Wallonië')?.polygons.map(([ring]) => ({
  ring, bounds:ring.reduce(([w,s,e,n],[a,b])=>[Math.min(w,a),Math.min(s,b),Math.max(e,a),Math.max(n,b)],
    [Infinity,Infinity,-Infinity,-Infinity]),
})) ?? [];

function ringContains(ring,[x,y]) {
  let inside = false;
  for (let i=1;i<ring.length;i++) {
    const [a,b] = ring[i-1], [c,d] = ring[i];
    if ((b>y)!==(d>y) && x < (c-a)*(y-b)/(d-b)+a) inside = !inside;
  }
  return inside;
}

// No end-point guess and no external boundary call: even legs with both ends
// outside Wallonia are considered if their actual track crosses the region.
export function relevantWalloonRoute(legs) {
  return walloonRings.some(({ring,bounds})=>legs.some(({coordinates})=>{
    const first = coordinates[0];
    if (boxesTouch(box(first,first),bounds) && ringContains(ring,first)) return true;
    for (let i=1;i<coordinates.length;i++) {
      const a=coordinates[i-1], b=coordinates[i];
      if (!boxesTouch(box(a,b),bounds)) continue;
      if (ring.some((c,j)=>j && edgesTouch(a,b,c,ring[j-1]))) return true;
    }
    return false;
  }));
}

const forestMap = {href:'https://www.chasseonweb.be/',label:'Bekijk de officiële jachtkaart'};
const ravelMap = {href:ravelNoticeSource.overview,label:'Bekijk alle RAVeL-meldingen'};

function noticeLink(doc,href,text) {
  const a=node(doc,'a','',text);
  a.href=href;
  return a;
}
function noticeRow(doc,map,label,summary,limited,body,source) {
  const row=node(doc,'li',map===forestMap?'route-forest-notices':'route-ravel-notices');
  const details=node(doc,'details','route-notice-disclosure');
  const toggle=node(doc,'summary');
  const text=node(doc,'span','route-notice-summary',label+' · '+(summary||'Controle onvolledig'));
  if (summary && limited) text.append(node(doc,'span','route-notice-limited',' · controle onvolledig'));
  const indicator=node(doc,'span','route-notice-toggle-mark');
  indicator.setAttribute('aria-hidden','true');
  toggle.append(indicator,text);
  details.append(toggle);
  const expanded=node(doc,'div','route-notice-detail');
  expanded.append(...body);
  if (limited) expanded.append(node(doc,'p','','Niet alle meldingen konden worden opgehaald. Raadpleeg de officiële kaart.'));
  if (summary) expanded.append(node(doc,'p','',map===forestMap
    ? 'Bekijk de officiële kaart vóór vertrek en volg de borden ter plaatse.'
    : 'Bekijk de officiële meldingen en omleidingen vóór vertrek en volg de borden ter plaatse.'));
  expanded.append(noticeLink(doc,map.href,map.label));
  details.append(expanded);
  row.append(details);
  return row;
}
function forestMatch(doc,result,source,date,limited) {
  const count=result?.count??0;
  const body=count?[node(doc,'p','','De route raakt op '+noticeDay(date)+' '+(count===1?'een terrein':'terreinen')+
    ' met goedgekeurde aanvragen voor tijdelijke afsluiting van boswegen. Welke paden eventueel dicht zijn, staat er niet bij.')]:[];
  return noticeRow(doc,forestMap,'Jacht',count===1?'1 terrein nabij de route':count?count+' terreinen nabij de route':'',limited,body,source);
}
function ravelMatch(doc,result,limited) {
  const count=result?.count??0;
  const body=[];
  if (count) {
    const list=node(doc,'ul','route-ravel-list');
    for (const item of result.items) {
      const li=node(doc,'li');
      const a=noticeLink(doc,item.url,item.name);
      a.lang='fr';
      li.append(a,node(doc,'span','',(item.kind==='CHT'?'Werken':'Incident')+' · '+noticeDay(item.from)+'–'+noticeDay(item.through)+' (voorzien)'));
      list.append(li);
    }
    body.push(list);
    if (count>result.items.length) body.push(node(doc,'p','','Dit zijn de '+result.items.length+' dichtstbijzijnde meldingen.'));
  }
  return noticeRow(doc,ravelMap,'RAVeL',count===1?'1 melding nabij de route':count?count+' meldingen nabij de route':'',limited,body,ravelNoticeSource);
}

export function renderRouteNotices(trip,{document:doc=globalThis.document}={}) {
  const outbound=routeParts(trip.route), inbound=routeParts(trip.returnRoute);
  const legs=[...outbound,...inbound], day=trip.date;
  if (!doc || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !dateValue(day) || day<localToday() ||
      !outbound.length || (trip.returnRoute && !inbound.length) || !relevantWalloonRoute(legs)) return null;
  const area=node(doc,'div','route-notices');
  const matches=node(doc,'ul','route-notice-matches');
  const announcement=node(doc,'p','route-notice-announcement');
  const run=new AbortController();
  let started=false;
  matches.hidden=true;
  announcement.setAttribute('role','status');
  area.append(matches,announcement);
  const checkConnected=()=>{
    run.signal.throwIfAborted();
    if (!area.isConnected) throw new DOMException('Route verwijderd','AbortError');
  };
  const announce=()=>{
    if (matches.childElementCount) announcement.textContent=[...matches.querySelectorAll('summary')]
      .map(summary=>summary.textContent).join('. ')+'.';
  };
  area.startRouteNotices=async()=>{
    if (started || run.signal.aborted || !area.isConnected) return;
    started=true;
    let forestLimited=false, ravelLimited=false;
    await Promise.all([
      import('./route-forest-notices.js').then(async module=>{
        checkConnected();
        const result=await module.findForestNotices(legs,day,{signal:run.signal});
        return {result,source:module.forestNoticeSource};
      }).catch(()=>null).then(value=>{
        if (run.signal.aborted || !area.isConnected) return;
        forestLimited=value?.result.state!=='ok';
        if (!forestLimited && !value?.result.count) return;
        matches.prepend(forestMatch(doc,value?.result,value?.source,day,forestLimited));
        matches.hidden=false;
        announce();
      }),
      import('./route-ravel-notices.js').then(module=>{
        checkConnected();
        return module.findRavelNotices(legs,day,{signal:run.signal});
      }).catch(()=>null).then(result=>{
        if (run.signal.aborted || !area.isConnected) return;
        ravelLimited=!result || result.limited;
        if (!ravelLimited && !result.count) return;
        matches.append(ravelMatch(doc,result,ravelLimited));
        matches.hidden=false;
        announce();
      }),
    ]);
    if (run.signal.aborted || !area.isConnected) return;
    area.hidden=!matches.childElementCount;
    area.dataset.routeNoticeState=forestLimited||ravelLimited?'partial':'ready';
  };
  area.dismissRouteNotices=()=>{run.abort();area.hidden=true;};
  return area;
}

export function renderRouteView(trip, { document: doc = globalThis.document, routeNotices = true, onStopToggle } = {}) {
  const outbound = routeParts(trip.route), inbound = routeParts(trip.returnRoute);
  if (!outbound.length || !doc?.defaultView) return null;
  const view = node(doc, 'section', 'route-view');
  const header = node(doc, 'header', 'route-view-header');
  const mobility=mobilityFor(trip.mode);

  let gpx = createRouteGpx(trip), currentTrip = trip;
  if (gpx) {
    const download = node(doc, 'a', 'route-view-gpx', 'Download GPX');
    download.href = '#download-gpx';
    download.addEventListener('click', (event) => {
      if (!gpx) {event.preventDefault();return;}
      const url = doc.defaultView.URL.createObjectURL(new doc.defaultView.Blob([gpx], { type: 'application/gpx+xml' }));
      download.href = url;
      doc.defaultView.setTimeout(() => {
        doc.defaultView.URL.revokeObjectURL(url);
        if (download.href === url) download.href = '#download-gpx';
      }, 30_000);
    });
    const slug = (trip.cities ?? []).map(({ name }) => name).join('-').toLowerCase().normalize('NFKD')
      .replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s-]+/g, '-').slice(0, 96);
    download.download = (slug || 'alle-steden-'+mobility.routeLabel.toLowerCase()) + '.gpx';
    header.append(download);
  }
  const label = mobility.routeLabel+' ' + (trip.cities ?? []).map(({name}) => name).join(' naar ') + (inbound.length ? ' en terug' : '');
  const charts = node(doc, 'div', 'route-insights');
  charts.append(renderElevation(doc, elevationProfile(trip)),renderSurface(doc, trip));
  const map = createMap(doc, outbound, inbound, routeMarkers(trip, outbound,Boolean(onStopToggle)), label,
    trip.edited === true || trip.exactStops === true || trip.distanceDriven === true, trip.distanceDriven === true, onStopToggle,mobility.routeLabel);
  const surface=charts.querySelector('[data-surface-view="distance"] .route-surface-bar');
  if(surface){
    const control=node(doc,'input','route-inspect-control');
    control.type='range';control.min='0';control.max=String(surfaceTimeline(trip).metres);control.step='1';control.value='0';
    control.setAttribute('aria-label','Positie op de route');
    surface.parentElement.removeAttribute('aria-hidden');surface.append(control);
    const inspect=()=>{
      const km=Number(control.value)/1000;
      const ratio=Number(control.value)/Number(control.max);
      control.setAttribute('aria-valuetext',formatKm(km));
      charts.style.setProperty('--inspection',ratio*100+'%');
      charts.setAttribute('data-inspecting','');map.inspect(pointAtKm(trip,km));
    };
    control.oninput=inspect;control.onfocus=inspect;
    control.addEventListener('keydown',event=>{
      const dir={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[event.key];
      if(!dir)return;
      event.preventDefault();
      const max=Number(control.max);
      const step=Math.max(1,Math.round(max*(event.shiftKey ? .05 : .01)));
      control.value=String(clamp(Number(control.value)+dir*step,0,max));
      inspect();
    });
    control.addEventListener('pointermove',event=>{
      if(event.pointerType!=='mouse'||event.buttons)return;
      const box=control.getBoundingClientRect();
      control.value=Math.round(clamp((event.clientX-box.left)/box.width,0,1)*Number(control.max));inspect();
    });
  }
  view.updateRouteViewMarkers=(next)=>{
    if (next?.route!==trip.route || next.returnRoute!==trip.returnRoute) return false;
    if (next.visits!==currentTrip.visits) gpx=createRouteGpx(next);
    currentTrip=next;
    map.setMarkers(routeMarkers(next,outbound,Boolean(onStopToggle)));
    return true;
  };
  view.append(header, ...(trip.distanceDriven ? [map.figure, charts] : [charts, map.figure]));
  const notices = routeNotices ? renderRouteNotices(trip,{document:doc}) : null;
  let details, disposed = false;
  const start = () => {
    if (disposed || !view.isConnected) return;
    for (let parent = view.parentElement; parent; parent = parent.parentElement) {
      if (parent.tagName === 'DETAILS' && !parent.open) {
        details = parent;
        details.addEventListener('toggle',start,{once:true});
        return;
      }
    }
    notices?.startRouteNotices();
  };
  if (notices) {
    view.append(notices);
    queueMicrotask(start);
  }
  view.dismissRouteView = () => {
    disposed=true;
    details?.removeEventListener('toggle',start);
    notices?.dismissRouteNotices();
    map.dispose();
  };
  if (trip.returnRoute && !inbound.length) view.append(node(doc, 'p', 'route-view-hint', 'Geometrie voor de terugrit ontbreekt; de kaart toont alleen de heenrit.'));
  return view;
}
