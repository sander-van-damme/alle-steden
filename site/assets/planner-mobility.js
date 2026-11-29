// Allowlisted app choices, not arbitrary provider profile names.
const iconPaths = {
  cycle: '<circle cx="5" cy="17" r="3.5"/><circle cx="19" cy="17" r="3.5"/><path d="M5 17l5-8 4 8m-9 0h9l5-9h-3M8 9h4"/>',
  road: '<circle cx="5" cy="17" r="3.5"/><circle cx="19" cy="17" r="3.5"/><path d="M5 17l4-6 5 6m-9 0h9l3-8 2 8m-12-6h4m2-4h4m2 0a2 2 0 0 1 0 4"/>',
  walk: '<circle cx="13" cy="4" r="2"/><path d="M8 22l3-6 4 1 2 5m-6-6 1-7m-5 5 4-5 3 1 2 4 4 1"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.25"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  flag: '<path d="M5 21V4m0 1h14l-3 4 3 4H5"/>',
  loop: '<path d="M6 7h10a4 4 0 0 1 0 8h-3M6 7l3-3M6 7l3 3m9 7H8a3 3 0 0 1-3-3"/>',
  calendar: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 4v4m8-4v4M4 11h16"/>',
  city: '<path d="M3 20h18M5 20V9l7-4v15m0-9 7 3v6m-11-5v2m8 0v1"/>',
  grip: '<path d="M9 6h.02m6 0h.02M9 12h.02m6 0h.02M9 18h.02m6 0h.02" stroke-width="2.8"/>',
  close: '<path d="m7 7 10 10M17 7 7 17"/>',
  up: '<path d="m7 14 5-5 5 5"/>',
  down: '<path d="m7 10 5 5 5-5"/>',
  museum: '<path d="M3 9l9-5 9 5H3Zm2 11h14M7 10v7m5-7v7m5-7v7M4 17h16"/>',
  nature: '<path d="m12 3-5 6h2l-5 6h5l-2 3h10l-2-3h5l-5-6h2l-5-6Zm0 15v4"/>',
  distance: '<path d="M4 17c0-6 7-2 7-8m-7 8v2h2m5-10c0-2 2-3 5-3h4m-3-3 3 3-3 3"/>',
};
export function mobilityIcon(name) {
  return '<svg aria-hidden="true" focusable="false" class="planner-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + (iconPaths[name] ?? '') + '</svg>';
}
export const mobilityModes = Object.freeze({
  cycle: Object.freeze({label:'Fietsen',profile:'trekking',profileLabel:'Trekking',routeLabel:'Fietsroute',movement:'fietsen',time:'fietstijd',gpxType:'cycling',defaultMin:15,defaultMax:45,max:500,multiDayAt:200,distanceLabel:'Fietsafstand',hint:'Recreatief fietsen, met voorkeur voor rustige wegen.'}),
  road: Object.freeze({label:'Wielrennen',profile:'fastbike',profileLabel:'Fastbike',routeLabel:'Wielrenroute',movement:'wielrennen',time:'fietstijd',gpxType:'cycling',defaultMin:40,defaultMax:100,max:500,multiDayAt:200,distanceLabel:'Ritafstand',hint:'Racefietsprofiel met voorkeur voor verhard wegdek.'}),
  walk: Object.freeze({label:'Wandelen',profile:'hiking-beta',profileLabel:'Hiking',routeLabel:'Wandelroute',movement:'wandelen',time:'wandeltijd',gpxType:'walking',defaultMin:2,defaultMax:12,max:40,multiDayAt:35,distanceLabel:'Wandelafstand',hint:'Wandelprofiel, ook over voetpaden. Niet alle paden zijn verhard.'}),
});
export const mobilityFor = (mode) => Object.hasOwn(mobilityModes,mode) ? mobilityModes[mode] : mobilityModes.cycle;
