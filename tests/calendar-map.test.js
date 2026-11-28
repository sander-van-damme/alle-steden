import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calendarMapEntries } from '../site/assets/calendar-map.js';
import { belgiumMapPoint, pinTarget } from '../site/assets/belgium-map.js';
import { calendarMain } from '../scripts/calendar-template.mjs';

test('calendar pins reflect the filtered agenda, one marker per city, with same Belgian projection as the city directory', () => {
  const cities = [
    { slug:'gent', name:'Gent', lat:51.054, lon:3.717 },
    { slug:'doornik', name:'Doornik', lat:50.607, lon:3.39 },
    { slug:'blank', name:'Zonder coördinaat', lat:null, lon:null },
    { slug:'eeklo', name:'Eeklo', lat:51.185, lon:3.57 },
  ];
  assert.deepEqual(calendarMapEntries([
    {city:'gent'}, {city:'gent'}, {city:'doornik'}, {city:'blank'}, {city:'unknown'},
  ], cities), [
    {slug:'doornik',name:'Doornik',count:1,center:belgiumMapPoint(3.39,50.607).map(Number)},
    {slug:'gent',name:'Gent',count:2,center:belgiumMapPoint(3.717,51.054).map(Number)},
  ]);
  assert.deepEqual(calendarMapEntries([], cities), []);
});

test('nearby pins split hit targets without masking each other', () => {
  const left = {center:[100, 50]}, right = {center:[120, 50]}, entries = [left,right];
  assert.equal(Math.max(...pinTarget(left.center, entries, 33).map(([x]) => x)), 110);
  assert.equal(Math.min(...pinTarget(right.center, entries, 33).map(([x]) => x)), 110);
});

test('calendar map reuses Belgian regions and keeps SimpleMaps credit out of the interactive content', () => {
  const html = calendarMain({ cities:[], events:[] });
  assert.equal((html.match(/class="calendar-map-land"/g)??[]).length, 3);
  assert.doesNotMatch(html, /openstreetmap|tile\.openstreetmap/i);
  assert.equal((html.match(/SimpleMaps/g)??[]).length, 1);
  assert.match(html, /<h2 id="bronnen">Bronnen<\/h2>[\s\S]+SimpleMaps[\s\S]+CC BY 4\.0[\s\S]+Coördinaten afgerond/);
});
