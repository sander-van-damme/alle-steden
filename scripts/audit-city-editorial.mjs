// Compare committed editorial photos with the public Wikimedia Commons file API.
// The audit is read-only; it never updates prose, credits or URLs automatically.
import { readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const catalog = JSON.parse(await readFile(new URL('../data/city-editorial.json', import.meta.url), 'utf8'));
const requested = process.argv.slice(2);
for (const slug of requested) if (!Object.hasOwn(catalog, slug)) throw new Error('Onbekende stad: ' + slug);
const all = requested.length ? requested : Object.keys(catalog);
const fileTitle = value => decodeURIComponent(new URL(value).pathname.slice('/wiki/'.length)).replaceAll('_', ' ');
const licenseName = value => value === 'CC BY 2.0 be' ? 'CC BY 2.0 BE' : value === 'Public domain' ? 'Publiek domein' : value;
const cleanUrl = value => {
  if (!value) return '';
  const url = new URL(value);
  url.search=''; url.hash='';
  return url.href;
};
let checked=0, errors=0;
const photoSlugs = all.filter(slug=>catalog[slug].image);
for (let offset=0; offset<photoSlugs.length; offset+=22) {
  const slugs = photoSlugs.slice(offset,offset+22);
  const titles = slugs.map(slug=>fileTitle(catalog[slug].image.sourceUrl));
  const params = new URLSearchParams({
    action:'query', prop:'imageinfo', titles:titles.join('|'), redirects:'1', format:'json', formatversion:'2',
    iiprop:'url|size|mime|extmetadata', iiurlwidth:'960',
    iiextmetadatafilter:'Artist|Attribution|LicenseShortName|LicenseUrl|Restrictions|ImageDescription',
  });
  const { stdout } = await exec('curl', [
    '--fail','--silent','--show-error','--max-time','35',
    '--user-agent','AlleStedenEditorial/1.0 (https://github.com/sander-van-damme/alle-steden)',
    'https://commons.wikimedia.org/w/api.php?' + params.toString(),
  ], { maxBuffer:3_000_000 });
  const response=JSON.parse(stdout);
  if (!response.query?.pages) throw new Error('Geen Commons-bestandsgegevens; probeer later opnieuw.');
  const pages=new Map(response.query.pages.map(page=>[page.title,page.imageinfo?.[0]]));
  const redirects=new Map([...(response.query.normalized??[]),...(response.query.redirects??[])].map(({from,to})=>[from,to]));
  for (const [index,slug] of slugs.entries()) {
    const image=catalog[slug].image;
    const title=redirects.get(titles[index])??titles[index];
    const live=pages.get(title);
    const value=name=>live?.extmetadata?.[name]?.value;
    const expected=cleanUrl(live?.thumburl ?? (live?.width<=960?live.url:''));
    const mismatches=[];
    if (!live || live.mime!=='image/jpeg') mismatches.push('bestand');
    if (title!==titles[index]) mismatches.push('bestandsnaam');
    if (value('Restrictions')) mismatches.push('beperkingen');
    if (image.license!==licenseName(value('LicenseShortName'))) mismatches.push('licentie');
    if (cleanUrl(image.url)!==expected) mismatches.push('miniatuur-URL');
    // Geldenaken and several older images have the author in the file page
    // prose rather than in the standardized Artist field; audit manually when empty.
    if (!value('Artist') && !value('Attribution')) console.warn(slug + ': open de bestandspagina om de auteursvermelding na te kijken.');
    if (mismatches.length) {
      console.error(slug + ': controleer ' + mismatches.join(', ') + ' · ' + image.sourceUrl);
      errors++;
    }
    checked++;
  }
  if(offset+22<photoSlugs.length)await setTimeout(600);
}
console.log(`${checked} Commons-foto’s nagekeken, ${errors} mogelijke wijzigingen.`);
process.exitCode = errors ? 1 : 0;
