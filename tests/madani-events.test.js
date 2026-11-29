import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchMadaniEvents, madaniFeed, parseMadaniFeed } from '../site/assets/madani-events.js';
import { calendarEvent, mergeCalendarEvents, eventTime } from '../site/assets/calendar-core.js';
import { extraAgendaJobs } from '../site/assets/agenda-extras.js';
import { sources } from '../site/assets/sources.js';

const span={from:'2026-12-01',through:'2026-12-31'};
const timings=['01','04','05','08','11','12','02','03','09','10'].map((day,i)=>({
  start:'2026-12-'+day+(i<6?'T19:30':'T18:30')+':00.000Z',
  end:'2026-12-'+day+(i<6?'T21:15':'T20:15')+':00.000Z',
}));
const published={uid:70002188,updatedAt:'2026-09-01T10:31:33.000Z',status:1,attendanceMode:1,
 origin:{title:'MADANI COMPAGNIE',private:0},canonicalUrl:sources.madani.href,title:{fr:'Nous les minuscules'},
 location:{uid:54041668,name:'Théâtre de Poche',city:'Bruxelles',postalCode:'1000'},timings,
 description:'date unknown',image:'https://example.test/image.jpg',registration:['do not import']};
const feed=(...events)=>({offset:0,total:events.length,events});

test('Brussels sessions from the checked licensed publisher revision only',()=>{
 const shows=parseMadaniFeed(feed({...published,uid:111},published),span);
 assert.equal(shows.length,10);
 assert.equal(eventTime(calendarEvent(shows.at(-1),'brussel'),'2026-12-12'),'20:30–22:15');
 assert.ok(shows.every(x=>x.city==='brussel'&&x.sourceUpdated==='2026-09-01'&&!x.description&&!x.image&&!x.registration));
 assert.deepEqual(parseMadaniFeed(feed(published),{from:'2026-12-13',through:span.through}),[]);
 assert.deepEqual(parseMadaniFeed(feed(),span),[]);
 for(const patch of [{status:2},{updatedAt:'2026-12-01T00:00:00.000Z'},{attendanceMode:2},{origin:{title:'Other',private:0}},{location:{...published.location,city:'Ixelles'}}])
   assert.deepEqual(parseMadaniFeed(feed({...published,...patch}),span),[]);
 assert.throws(()=>parseMadaniFeed({...feed(published),total:21},span),/Onvolledige/);
 assert.throws(()=>parseMadaniFeed(feed(published,published),span),/Dubbele/);
});

test('the same evening from a second feed does not duplicate a legitimate separate matinee',()=>{
 const records=parseMadaniFeed(feed(published),span).map(x=>calendarEvent(x,'brussel'));
 const evening={...records.at(-1),id:'elsewhere',source:'other',end:'2026-12-12T21:30:00.000Z'};
 const matinee={...evening,id:'matinee',start:'2026-12-12T14:30:00.000Z',end:'2026-12-12T16:15:00.000Z'};
 assert.equal(mergeCalendarEvents([...records,evening]).length,10);
 const distinct=mergeCalendarEvents([...records,evening,matinee]);
 assert.equal(distinct.length,11);
 assert.deepEqual(distinct.filter(x=>x.day==='2026-12-12').map(x=>eventTime(x)),['15:30–17:15','20:30–22:15']);
});

test('fixed public HTTPS export with no account, requested date or user details; response bounded',async()=>{
 const result=await fetchMadaniEvents({...span,fetcher:async(url,opts)=>{
   assert.equal(url,madaniFeed);
   assert.equal(new URL(url).pathname,'/agendas/52035888/events.json');
   assert.equal(opts.credentials,'omit');
   assert.equal(opts.referrerPolicy,'no-referrer');
   assert.equal(opts.redirect,'error');
   return Response.json(feed(published));
 }});
 assert.equal(result.items.length,10);
 await assert.rejects(()=>fetchMadaniEvents({...span,fetcher:async()=>Response.json({text:'x'.repeat(171000)})}),/te groot/);
 await assert.rejects(()=>fetchMadaniEvents({...span,fetcher:async()=>new Response('unavailable',{status:503})}),/niet beschikbaar/);
 const cities=[{slug:'brussel',region:'Brussels Hoofdstedelijk Gewest'},{slug:'gent',region:'Vlaanderen'}];
 assert.ok(extraAgendaJobs(cities,{city:'brussel',span}).find(([key])=>key==='madani'));
 assert.ok(!extraAgendaJobs(cities,{city:'gent',span}).find(([key])=>key==='madani'));
 assert.ok(!extraAgendaJobs(cities,{city:'brussel',span:{from:'2026-12-13',through:'2027-01-01'}}).find(([key])=>key==='madani'));
});
