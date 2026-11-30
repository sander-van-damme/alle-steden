import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchMusicameEvents, musicameFeed, parseMusicameFeed } from '../site/assets/musicame-events.js';
import { extraAgendaJobs } from '../site/assets/agenda-extras.js';
import { calendarEvent, mergeCalendarEvents, eventTime } from '../site/assets/calendar-core.js';

const span={from:'2026-12-01',through:'2026-12-31'};
const allowed=new Set(['gent','brussel']);
const common={origin:{uid:4745243,title:'Musicâme France'},status:1,attendanceMode:1};
const cityFields={countryCode:'be',timezone:'Europe/Brussels'};
const timing=day=>[{start:day+'T19:00:00.000Z',end:day+'T20:15:00.000Z'}];
const canonical=slug=>'https://openagenda.com/concert-musicame-france/events/'+slug+'-tchaikovsky-williams-vivaldi-pachelbel-corelli-monti-bazzini-mercadante-arnold-thomas-martin';
const gent={...common,uid:29249134,updatedAt:'2026-11-05T13:06:47.000Z',title:{de:'Kerstconcert in Gent : Tchaikovsky'},
 canonicalUrl:canonical('29249134_kerstconcert-in-gent'),timings:timing('2026-12-12'),
 location:{...cityFields,uid:31081762,name:'Onze-Lieve-Vrouw-Sint-Pieterskerk',city:'Gand',postalCode:'9000'},description:'not licensed separately'};
const brussels={...common,uid:9932256,updatedAt:'2026-11-06T09:51:19.000Z',title:{fr:'Concert à Bruxelles : Tchaikovsky'},
 canonicalUrl:canonical('9932256_concert-a-bruxelles'),timings:timing('2026-12-13'),
 location:{...cityFields,uid:31152380,name:'Eglise Sainte-Catherine',city:'Bruxelles',postalCode:'1000'}};
const feed=(...events)=>({offset:0,events,total:events.length});

test('only the two licensed city performances; repeat imports do not duplicate',()=>{
 const out=parseMusicameFeed(feed(gent,brussels,{...brussels,uid:74914621}),span,allowed);
 assert.deepEqual(out.map(x=>x.city),['gent','brussel']);
 assert.deepEqual(out.map(x=>x.sourceUpdated),['2026-11-05','2026-11-06']);
 assert.ok(out.every(x=>!x.description&&!x.image));
 const normalized=out.map(x=>calendarEvent(x,x.city));
 assert.equal(mergeCalendarEvents([...normalized,...normalized]).length,2);
 assert.ok(normalized.every(x=>eventTime(x)==='20:00–21:15'));
 assert.deepEqual(parseMusicameFeed(feed(gent,brussels),{from:'2026-12-13',through:span.through},allowed).map(x=>x.city),['brussel']);
 assert.deepEqual(parseMusicameFeed(feed(gent,gent),span,allowed),[]);
 for(const patch of [{status:2},{updatedAt:'2026-11-06T08:00:00.000Z'},{origin:{...common.origin,uid:1}},
  {location:{...gent.location,city:'Uccle'}},{timings:timing('2026-12-14')},{canonicalUrl:'https://example.org/'}]){
   assert.deepEqual(parseMusicameFeed(feed({...gent,...patch}),span,allowed),[]);
 }
 assert.throws(()=>parseMusicameFeed({...feed(gent),total:23},span,allowed),/Onvolledige/);
});

test('scope and transport use the fixed public export, omitting visitor details',async()=>{
 const items=await fetchMusicameEvents({...span,allowed:new Set(['gent']),fetcher:async(url,opts)=>{
   assert.equal(url,musicameFeed);
   assert.equal(new URL(url).pathname,'/agendas/4745243/events.json');
   assert.equal(opts.credentials,'omit');
   assert.equal(opts.referrerPolicy,'no-referrer');
   assert.equal(opts.redirect,'error');
   return Response.json(feed(gent,brussels));
 }});
 assert.equal(items.items.length,1);
 const cities=[{slug:'gent',region:'Vlaanderen'},{slug:'brussel',region:'Brussel'},{slug:'lier',region:'Vlaanderen'}];
 const scheduled=(options)=>extraAgendaJobs(cities,{span,...options}).some(([key])=>key==='musicame');
 assert.ok(scheduled({city:'gent'}));
 assert.ok(!scheduled({city:'lier'}));
 assert.ok(!scheduled({span:{from:'2026-12-14',through:span.through}}));
 await assert.rejects(()=>fetchMusicameEvents({...span,allowed,fetcher:async()=>Response.json({x:'x'.repeat(175000)})}),/te groot/);
});
