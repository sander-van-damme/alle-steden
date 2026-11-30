// Only the individual revisions licensed by the producer in the public v2 CSV
// may be used. The keyless browser JSON does not expose the licence fields.
import { fetchPublicAgendaJson } from './madani-events.js';

const publisher = 4745243;
const url = new URL('https://openagenda.com/agendas/'+publisher+'/events.json');
url.searchParams.append('relative[0]', 'current');
url.searchParams.append('relative[1]', 'upcoming');
export const musicameFeed = url.href;

const editions = [
  {id:29249134, version:'2026-11-05T13:06:47.000Z', venueId:31081762, city:'gent', sourceCity:'Gand', postcode:'9000',
    day:'2026-12-12', titleField:'de', titlePrefix:'Kerstconcert in Gent : ',
    venue:'Onze-Lieve-Vrouw-Sint-Pieterskerk',
    slug:'kerstconcert-in-gent-tchaikovsky-williams-vivaldi-pachelbel-corelli-monti-bazzini-mercadante-arnold-thomas-martin'},
  {id:9932256, version:'2026-11-06T09:51:19.000Z', venueId:31152380, city:'brussel', sourceCity:'Bruxelles', postcode:'1000',
    day:'2026-12-13', titleField:'fr', titlePrefix:'Concert à Bruxelles : ',
    venue:'Eglise Sainte-Catherine',
    slug:'concert-a-bruxelles-tchaikovsky-williams-vivaldi-pachelbel-corelli-monti-bazzini-mercadante-arnold-thomas-martin'},
];

export const musicameEditionsInScope = ({from,through},allowed) =>
  editions.filter(e=>allowed.has(e.city)&&from<=e.day&&e.day<=through);

export function parseMusicameFeed(doc,span,allowed){
  if(doc?.offset!==0 || !Array.isArray(doc.events) || !Number.isInteger(doc.total) ||
    doc.total>20 || doc.total!==doc.events.length) throw new Error('Onvolledige concertagenda');
  return musicameEditionsInScope(span,allowed).flatMap(e=>{
    const matches=doc.events.filter(row=>row?.uid===e.id);
    if(matches.length!==1)return [];
    const row=matches[0], place=row.location;
    const website='https://openagenda.com/concert-musicame-france/events/'+e.id+'_'+e.slug;
    const start=e.day+'T19:00:00.000Z', end=e.day+'T20:15:00.000Z';
    if(row.updatedAt!==e.version || row.status!==1 || row.attendanceMode!==1 ||
      row.origin?.uid!==publisher || row.origin.title!=='Musicâme France' || row.canonicalUrl!==website ||
      !row.title?.[e.titleField]?.startsWith?.(e.titlePrefix) ||
      place?.uid!==e.venueId || place.name!==e.venue || place.city!==e.sourceCity ||
      place.postalCode!==e.postcode || place.countryCode!=='be' || place.timezone!=='Europe/Brussels' ||
      !Array.isArray(row.timings) || row.timings.length!==1 ||
      row.timings[0]?.start!==start || row.timings[0]?.end!==end) return [];
    return [{id:'musicame:'+e.id,city:e.city,source:'musicame',name:'Kerstconcert van Musicâme France',
      category:'Concert',venue:e.venue,website,start,end,sourceUpdated:e.version.slice(0,10)}];
  });
}

export async function fetchMusicameEvents({fetcher,allowed,...span}){
  if(!musicameEditionsInScope(span,allowed).length)return {items:[]};
  return {items:parseMusicameFeed(await fetchPublicAgendaJson(musicameFeed,fetcher),span,allowed)};
}
