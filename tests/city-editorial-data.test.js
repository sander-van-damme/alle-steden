import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const dir = new URL('../', import.meta.url);
const editorial = JSON.parse(await readFile(new URL('data/city-editorial.json', dir), 'utf8'));
const licenses = new Map([
  ...['2.0', '2.5', '3.0', '4.0'].flatMap(version => [
    ['CC BY ' + version, '/licenses/by/' + version + '/'],
    ['CC BY-SA ' + version, '/licenses/by-sa/' + version + '/'],
  ]),
  ['CC BY 2.0 BE', '/licenses/by/2.0/be/'],
  ['CC0', '/publicdomain/zero/1.0/'],
  ['Publiek domein', '/publicdomain/mark/1.0/'],
]);

function publicHttps(input) {
  const url = new URL(input);
  assert.equal(url.protocol, 'https:');
  assert.equal(url.username, '');
  assert.equal(url.password, '');
  return url;
}

test('each city has a locally authored, sourced short introduction', async () => {
  const slugs = (await readdir(new URL('cities/', dir))).filter(file=>file.endsWith('.ttl')).map(file=>file.slice(0,-4));
  assert.deepEqual(Object.keys(editorial).sort(), slugs.sort());
  for (const [slug, row] of Object.entries(editorial)) {
    assert.ok(row.summary.length >= 25 && row.summary.length <= 220 && !/[<>\n]/u.test(row.summary), slug);
    publicHttps(row.summarySourceUrl);
  }
});

test('editorial photographs point to unique Wikimedia assets with matching file and reuse links', () => {
  const seen = new Set();
  for (const [slug, row] of Object.entries(editorial)) {
    if (!row.image) continue; // An unavailable or unclear image is safer than a substitute.
    const { url, sourceUrl, author, license, licenseUrl, alt } = row.image;
    assert.ok(author.length > 1 && author.length < 120 && !/[<>\n]/u.test(author), slug);
    assert.ok(alt.length >= 12 && alt.length <= 125 && !/[<>\n]/u.test(alt), slug);
    const source = publicHttps(sourceUrl);
    const media = publicHttps(url);
    const legal = publicHttps(licenseUrl);
    assert.equal(source.hostname, 'commons.wikimedia.org', slug);
    assert.match(source.pathname, /^\/wiki\/File:/u, slug);
    assert.match(media.hostname, /^(?:upload|thumb)\.wikimedia\.org$/u, slug);
    assert.match(media.pathname, /^\/wikipedia\/commons\//u, slug);
    assert.equal(media.search + media.hash, '', slug);
    const file = decodeURIComponent(source.pathname.slice('/wiki/File:'.length)).replaceAll(' ','_');
    assert.ok(media.pathname.split('/').some(segment => decodeURIComponent(segment) === file), slug);
    assert.equal(legal.hostname, 'creativecommons.org', slug);
    assert.equal(legal.pathname, licenses.get(license), slug);
    assert.equal(seen.has(file), false, slug);
    seen.add(file);
  }
  assert.ok(seen.size > 0);
});

test('the ’s-Gravenbrakel example distinguishes credited street scene from the protected former town hall', () => {
  const row = editorial['s-gravenbrakel'];
  assert.match(row.summary, /Hôtel d’Arenberg.*beschermd/u);
  assert.match(row.summarySourceUrl, /55004-CLT-0005-01$/u);
  assert.match(row.image.alt, /kiosk.*stadhuis/u);
  assert.equal(row.image.author.toLowerCase(), 'jean-pol grandmont');
  assert.equal(row.image.license, 'CC BY 2.5');
});
