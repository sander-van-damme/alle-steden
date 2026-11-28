import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cityPage } from '../scripts/pages.mjs';
import { cityEditorial } from '../scripts/city-editorial.mjs';
import { belgiumMapPoint } from '../site/assets/belgium-map.js';

const city = { slug:'gent', name:'Gent', names:['Gent','Gand'], code:'44021',
  region:'Vlaanderen', province:'Oost-Vlaanderen', coordinates:{latitude:'51.053',longitude:'3.726'},
  cityUrl:'https://www.wikidata.org/wiki/Q1296', places:[
    {name:'Een museum', activity:{activityTags:['museum']}, url:'https://example.org/museum'},
    {name:'Een plein', exterior:true},
  ], events:[{name:'Gents feest', start:'2097-09-12', url:'https://example.org/organisator'}] };
const image = {url:'https://upload.wikimedia.org/wikipedia/commons/a/ab/Gent.jpg',
  sourceUrl:'https://commons.wikimedia.org/wiki/File:Gent.jpg', author:'Auteur & fotograaf',
  license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',alt:'Een stadsgezicht in Gent'};

test('city editorial content is optional and only admits attributed photos on expected hosts', () => {
  assert.deepEqual(cityEditorial({image:{...image,url:'https://example.org/photo.jpg'}}),{summary:'',summarySourceUrl:undefined});
  assert.equal(cityEditorial({image:{...image,sourceUrl:''}}).image, undefined);
  assert.equal(cityEditorial({image:{...image,url:'/assets//../secret.png'}}).image, undefined);
  assert.equal(cityEditorial({image:{...image,url:'/assets/cities/gent.webp'}}).image?.url,'/assets/cities/gent.webp');
  assert.equal(cityEditorial({image}).image?.url,image.url);
  assert.ok(cityEditorial({image:{...image,url:'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Gent.jpg/960px-Gent.jpg'}}).image);
  assert.ok(cityEditorial({summary:'Een stad in België.',summarySourceUrl:'https://www.wikidata.org/wiki/Q1296'}).summarySourceUrl);
});
test('city page renders one activity list, editorial credits, and an actual city locator', () => {
  const [x,y]=belgiumMapPoint(3.726,51.053);
  const base = cityPage(city);
  assert.doesNotMatch(base,/class="city-cover"/);
  const page = cityPage(city, new Map(), {summary:'Gent ligt aan de Leie & Schelde.',summarySourceUrl:'https://stad.gent/nl',image});
  assert.match(page, /Gent ligt aan de Leie &amp; Schelde\./);
  assert.match(page, /<img[^>]+alt="Een stadsgezicht in Gent"/);
  assert.match(page, /Wikimedia Commons · foto: Auteur &amp; fotograaf/);
  assert.match(page, /SimpleMaps.*CC BY 4\.0/);
  assert.match(page, /Stad Gent/);
  assert.ok(page.includes(`class="city-locator-pin" cx="${x}" cy="${y}"`));
  assert.equal((page.match(/data-activity-results/g)??[]).length,1);
  assert.match(page, /data-activity-kind="museum"/);
  assert.match(page, /data-activity-kind="sight"/);
  assert.match(page, /data-activity-kind="event"/);
  assert.match(page, /class="entry-outdoors" data-exterior>Buiten te zien/);
  assert.match(page, /https:\/\/example\.org\/organisator/);
  assert.match(page, /data-visit-city="gent"/);
  assert.doesNotMatch(page, /Bekijk op de kaart|Bekijk de kalender voor|class="back"/);
});
