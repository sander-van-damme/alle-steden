import test from 'node:test';
import assert from 'node:assert/strict';
import {locationModel,searchLocations,locationFromUrl,writeLocations,selectedCitySlugs} from '../site/assets/location-model.js';

const model=locationModel([
  {slug:'oostende',name:'Oostende',names:['Ostende'],province:'West-Vlaanderen',region:'Vlaanderen'},
  {slug:'brugge',name:'Brugge',province:'West-Vlaanderen',region:'Vlaanderen'},
  {slug:'bilzen-hoeselt',name:'Bilzen-Hoeselt',province:'Limburg',region:'Vlaanderen'},
  {slug:'genk',name:'Genk',province:'Limburg',region:'Vlaanderen'},
  {slug:'luik',name:'Luik',names:['Liège'],province:'Luik',region:'Wallonië'},
  {slug:'lessen',name:'Lessen',names:['Lessines'],province:'Henegouwen',region:'Wallonië'},
  ...['eupen','malmedy','sankt-vith'].map(slug=>({slug,name:slug,province:'Luik',region:'Wallonië'})),
  {slug:'brussel',name:'Brussel',names:['Bruxelles'],region:'Brussels Hoofdstedelijk Gewest'},
]);
const results=(query)=>searchLocations(model,query).flatMap(([,matches])=>matches.map(({key})=>key));
test('search prioritizes real areas, normalizes names and keeps city types distinct',()=>{
  assert.equal(searchLocations(model,'')[0][0],'Streken');
  assert.ok(results('Belgische Kust').includes('area:kust'));
  assert.ok(results('Wapi').includes('area:picardisch-wallonie'));
  assert.ok(results('waals picardie').includes('area:picardisch-wallonie'));
  assert.deepEqual(results('liege'),['city:luik','province:luik']);
  assert.deepEqual(results('bruxelles'),['city:brussel','capital:brussels-hoofdstedelijk-gewest']);
  assert.ok(model.entries.get('area:kust').slugs.has('oostende'));
  assert.ok(model.entries.get('province:west-vlaanderen').slugs.has('oostende'));
  assert.deepEqual([...selectedCitySlugs(model,['area:hoge-kempen','area:haspengouw'])],['bilzen-hoeselt','genk']);
});
test('East Belgium aliases resolve to one destination area including French-speaking Malmedy',()=>{
  for (const query of ['Oost-België','Oostkantons','Ostbelgien','East Belgium','Cantons de l’Est']) {
    assert.deepEqual(results(query), ['area:oost-belgie']);
  }
  const keys=locationFromUrl(model,new URLSearchParams('streek=oost-belgie'));
  assert.deepEqual([...selectedCitySlugs(model,keys)],['eupen','malmedy','sankt-vith']);
});
test('multiple selections round-trip, preserving a day and old location links',()=>{
  const selected=['area:kust','province:limburg','city:luik','capital:brussels-hoofdstedelijk-gewest'];
  const url=writeLocations(model,new URL('https://example.org/kalender/?dag=2026-12-01'),selected);
  assert.equal(url.searchParams.get('dag'),'2026-12-01');
  assert.deepEqual(new Set(locationFromUrl(model,url.searchParams)),new Set(selected));
  assert.deepEqual(locationFromUrl(model,new URLSearchParams('stad=luik&gewest=Walloni%C3%AB')),['city:luik']);
  assert.deepEqual(locationFromUrl(model,new URLSearchParams('gewest=Walloni%C3%AB')),['legacy:Wallonië']);
  assert.deepEqual(locationFromUrl(model,new URLSearchParams('stad=unknown&streek=unknown')),[]);
});
