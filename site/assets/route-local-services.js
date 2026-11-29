import { positionOnTrip } from './planner-chosen.js';

// Public facilities identified by the city map and matched to OSM point geometry on 2026-11-26.
// Do not infer opening or accessible entry from these points.
const ath = Object.freeze([
  { id:'osm-n13200724524', name:'Toilet · Square Saint-Julien', lon:3.7754086, lat:50.6287233,
    url:'https://www.openstreetmap.org/node/13200724524' },
  { id:'osm-n12060857285', name:'Toilet · Esplanade', lon:3.7813302, lat:50.6320083,
    url:'https://www.openstreetmap.org/node/12060857285' },
]);
export const grasleiPumpSource = Object.freeze({
  label:'De Fietsambassade Gent · Fietspompen',
  url:'https://fietsambassade.gent.be/nl/fietspompen-gent',
});

const graslei = Object.freeze({
  id:'gent:graslei-pump', name:'Fietspomp · Graslei', type:'Fietspomp', category:'repair',
  // Street-level approach to the ramp, not the underground pump. OSM node 1235812683.
  lon:3.7211679, lat:51.0540043,
  url:'https://stad.gent/nl/openingsuren-adressen/de-fietsambassade-gent-fietsenparking-graslei',
  source:grasleiPumpSource,
});

export function localRouteServices(trip, passage) {
  const cities=passage?.cities??[];
  const places=cities.some(city=>city.slug==='aat')
    ? ath.map(place=>({...place,category:'toilet'})) : [];
  if (trip.mode!=='walk' && !trip.multiDay && trip.km<=100 && cities.some(city=>city.slug==='gent')) {
    places.push(graslei);
  }
  return places.flatMap(place=>{
    const along=positionOnTrip(trip,place);
    return along&&along.distanceToRouteKm<=.65
      ? [{...place,...along}] : [];
  });
}
