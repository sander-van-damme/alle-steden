import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchRoute } from '../site/assets/planner-routing.js';
import { generateDistanceRoutes } from '../site/assets/planner-itinerary.js';
import { createRouteGpx } from '../site/assets/planner-route-view.js';
import { walkingDistanceSteps, sliderIndexForKm } from '../site/assets/planner-distance-scale.js';
import { makeStopCandidates } from '../site/assets/planner-chosen.js';

const cities = [
  {slug:'gent',name:'Gent',lon:3.72528,lat:51.05361},
  {slug:'deinze',name:'Deinze',lon:3.5267,lat:50.9833},
  {slug:'tielt',name:'Tielt',lon:3.3277,lat:50.9979},
];
const data=(points)=>({features:[{geometry:{type:'LineString',coordinates:points},properties:{'track-length':25_000,'total-time':10_800}}]});
test('actual requests select allowlisted BRouter profiles and mode-specific GPX metadata',async()=>{
  for(const [mode,profile,type] of [['cycle','trekking','cycling'],['road','fastbike','cycling'],['walk','hiking-beta','walking']]){
    const route=await fetchRoute(cities.slice(0,2),{mode,fetcher:async url=>{
      assert.equal(url.searchParams.get('profile'),profile);
      return Response.json(data(cities.slice(0,2).map(({lon,lat})=>[lon,lat])));
    }});
    const gpx=createRouteGpx({cities:cities.slice(0,2),route,mode});
    assert.ok(gpx.includes('<type>'+type+'</type>'));
    assert.ok(gpx.includes(route.source.label.replace(' · ',' ')));
    if(mode!=='cycle')assert.ok(!gpx.includes('BRouter Trekking'));
  }
  await assert.rejects(fetchRoute(cities.slice(0,2),{mode:'car-fast'}),/Kies fietsen/);
});
test('via cities remain in order and an undated route has no same-day claims',async()=>{
  const fetchRoute=async(points,{mode})=>{
    assert.equal(mode,'walk');
    return {coordinates:points.map(({lon,lat})=>[lon,lat]), km:25, minutes:340};
  };
  const options={city:'gent',via:['deinze'],finish:'tielt',mode:'walk',minKm:20,maxKm:40,departure:540,limit:1};
  const {trips:[trip]}=await generateDistanceRoutes(cities,options,{fetchRoute});
  assert.deepEqual(trip.cities.map(({slug})=>slug),['gent','deinze','tielt']);
  assert.deepEqual(trip.route.coordinates,[...cities.map(({lon,lat})=>[lon,lat])]);
  assert.equal(trip.date,'');
  assert.ok(!Object.hasOwn(trip,'departure'));
  assert.deepEqual(makeStopCandidates(trip,[{...cities[0],places:[{...cities[0],name:'Museum',id:'museum'}]}],null,[],{date:''}),[]);
  await assert.rejects(generateDistanceRoutes(cities,{...options,maxKm:41},{fetchRoute}),/40 km/);
  await assert.rejects(generateDistanceRoutes(cities,{...options,via:['gent']},{fetchRoute}),/verschillende steden/);
  assert.equal(walkingDistanceSteps[sliderIndexForKm(27,walkingDistanceSteps)],27);
});
