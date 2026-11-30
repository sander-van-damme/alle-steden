import { dateValue, localToday, sources } from './sources.js';

const edition = { id:70002188, version:'2026-09-01T10:31:33.000Z', venueId:54041668,
  first:'2026-12-01', last:'2026-12-12', city:'brussel' };
const agenda = 52035888;
const exportUrl = new URL('https://openagenda.com/agendas/'+agenda+'/events.json');
exportUrl.searchParams.append('relative[0]', 'current');
exportUrl.searchParams.append('relative[1]', 'upcoming');
export const madaniFeed = exportUrl.href;
export const madaniInScope = ({from,through}) => from <= edition.last && through >= edition.first;
const utc = /^2026-12-\d{2}T[0-2]\d:[0-5]\d:00\.000Z$/u;

// The public browser JSON does not expose rights. Admit only the exact
// version whose producer, status and licence were checked in the public v2
// CSV. A modified or absent record is not shown until it can be verified.
export function parseMadaniFeed(doc,{from,through}) {
  if(doc?.offset!==0 || !Array.isArray(doc.events) || !Number.isInteger(doc.total) ||
    doc.total>20 || doc.total!==doc.events.length) throw new Error('Onvolledige theateragenda');
  const matches=doc.events.filter(item=>item?.uid===edition.id);
  if(matches.length>1)throw new Error('Dubbele theatervoorstelling');
  const row=matches[0];
  if(!row || row.updatedAt!==edition.version || row.status!==1 || row.attendanceMode!==1 ||
    row.origin?.title!=='MADANI COMPAGNIE' || row.origin?.private!==0 ||
    row.canonicalUrl!==sources.madani.href || row.title?.fr!=='Nous les minuscules' ||
    row.location?.uid!==edition.venueId || row.location?.name!=='Théâtre de Poche' ||
    row.location.city!=='Bruxelles'||row.location.postalCode!=='1000'||
    !Array.isArray(row.timings)||row.timings.length>12) return [];
  const shows=new Map();
  for(const timing of row.timings){
    const {start,end}=timing??{};
    if(!utc.test(start??'')||!utc.test(end??'')||!dateValue(start)||!dateValue(end))continue;
    const day=localToday(new Date(start));
    if(day!==localToday(new Date(end))||day<edition.first||day>edition.last||
      (+new Date(end)-+new Date(start))!==105*60_000||day<from||day>through) continue;
    shows.set(start,{city:edition.city,id:'madani:'+edition.id+':'+start,source:'madani',
      name:row.title.fr,website:row.canonicalUrl,venue:'Théâtre de Poche',category:'Theater',
      start,end,sourceUpdated:edition.version.slice(0,10)});
  }
  return [...shows.values()].sort((a,b)=>a.start.localeCompare(b.start));
}

export async function fetchPublicAgendaJson(url,fetcher=fetch){
  const response=await fetcher(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(7500)});
  if(!response.ok||!response.body||!response.headers.get('content-type')?.startsWith('application/json')) {
    throw new Error('Theateragenda niet beschikbaar');
  }
  const reader=response.body.getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let raw='', bytes=0;
  try {
    for(let chunk;!(chunk=await reader.read()).done;){
      bytes+=chunk.value.byteLength;
      if(bytes>160*1024)throw new Error('Theateragenda te groot');
      raw+=decoder.decode(chunk.value,{stream:true});
    }
    raw+=decoder.decode();
  }finally{await reader.cancel().catch(()=>{});}
  return JSON.parse(raw);
}

export async function fetchMadaniEvents({fetcher,from,through}){
  return {items:parseMadaniFeed(await fetchPublicAgendaJson(madaniFeed,fetcher),{from,through})};
}
