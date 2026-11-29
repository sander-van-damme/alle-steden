import { validOriginPoint } from './departure-origin.js';

const endpoint='https://gisco-services.ec.europa.eu/addressapi/search';
const regionalEndpoint='https://geo.api.vlaanderen.be/geolocation/v4/Location';
const isBrusselsQuery=query=>/\b(?:bruss\p{L}*|brux\p{L}*|1[0-2]\d{2})\b/iu.test(query);
const text = value => typeof value==='string' ? value.trim().replace(/\s+/g,' ') : '';
const key = value => value.toLocaleLowerCase('nl-BE').normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const displayName=value=>value===value.toLocaleUpperCase('nl-BE')
  ? value.toLocaleLowerCase('nl-BE').replace(/(^|[\s-])\p{L}/gu,part=>part.toLocaleUpperCase('nl-BE')) : value;

async function fetchMatches(query,regional,signal,fetcher,brusselsOnly=false){
  const timeout=AbortSignal.timeout(regional ? 12_000 : 8_000);
  const url=regional ? regionalEndpoint+'?'+new URLSearchParams({q:query,c:'6'})
    : endpoint+'?'+new URLSearchParams({q:query});
  const response=await fetcher(url,{
    signal:signal?AbortSignal.any([signal,timeout]):timeout, credentials:'omit', cache:'no-store',
    referrerPolicy:'no-referrer',redirect:'error',
  });
  if(!response.ok)throw new Error('Address autocomplete unavailable');
  const data=await response.json();
  const results=regional ? data.LocationResult?.filter(row=>/^(?:urbis_(?:huisnummer|straat)|basisregisters_(?:huisnummer(?:_.+)?|aangeduidDoorBeheerder|afgeleidVanObject|geïnterpoleerd|straat))$/u.test(row?.LocationType) &&
    (!brusselsOnly||row.LocationType.startsWith('urbis_'))).map(row=>({
    L0:'BE', TF:row.Thoroughfarename, LD:row.Housenumber, PC:row.Zipcode, L2:row.Municipality,
    streetOnly:row.LocationType.endsWith('_straat'),
    XY:[row.Location?.Lon_WGS84,row.Location?.Lat_WGS84],
  })) : data.results;
  signal?.throwIfAborted();
  if(!Array.isArray(results))throw new Error('Invalid address autocomplete response');
  const values=new Map(), tokens=key(query).split(' ').filter(Boolean);
  for(const row of results.slice(0,80)){
    const [lon,lat]=Array.isArray(row?.XY)?row.XY:[];
    if(row?.L0!=='BE'||!validOriginPoint(lon,lat))continue;
    const street=text(row.TF), number=text(row.LD).split(' ')[0], city=text(row.L2), post=text(row.PC);
    const streetOnly=row.streetOnly===true;
    if(!street||!city||(!streetOnly&&(!/^\d{1,5}[\p{L}]?$/u.test(number)||!/^\d{4}$/.test(post))))continue;
    const name=displayName(street)+(streetOnly?'':' '+number)+', '+(post?post+' ':'')+displayName(city);
    const normalized=key(name), words=normalized.split(' ');
    const streetWords=key(street).split(' '), typedPost=tokens.find(t=>/^[1-9]\d{3}$/.test(t));
    const typedNumber=tokens.find(t=>/^\d{1,3}[a-z]?$/.test(t));
    const streetKeys=tokens.filter(t=>t.length>=2&&!/\d/u.test(t)&&!['de','la','le','du','des','van','den','rue','avenue','straat','laan','boulevard','place','plein','allee'].includes(t));
    if(typedPost&&typedPost!==post || typedNumber&&(streetOnly||!key(number).startsWith(typedNumber)) ||
      streetKeys.length&&!streetKeys.some(token=>streetWords.some(word=>word.startsWith(token))))continue;
    const match=tokens.reduce((sum,token)=>sum+(words.includes(token)?2:words.some(word=>word.startsWith(token))?1:0),0);
    if(!values.has(normalized)) values.set(normalized,{name,detail:streetOnly?'Straat · bij benadering':'Adres',point:{lon,lat},match});
  }
  return [...values.values()].sort((a,b)=>b.match-a.match).slice(0,4).map(({match,...place})=>place);
}

export async function suggestDepartures(value,{signal,fetcher=globalThis.fetch}={}){
  const query=text(value);
  if(query.length<5||query.length>150||!/[\p{L}]/u.test(query))return [];
  const brussels=isBrusselsQuery(query);
  // Don't replace a specifically requested Brussels street with a namesake
  // elsewhere in Belgium. For other searches retry the official Flemish and
  // Brussels geocoder when the all-Belgium address search has no match.
  let primaryError;
  try{
    const exact=await fetchMatches(query,brussels,signal,fetcher,brussels);
    if(exact.length||brussels)return exact;
  }catch(error){
    signal?.throwIfAborted();
    if(brussels)throw error;
    primaryError=error;
  }
  try{
    const suggestions=await fetchMatches(query,true,signal,fetcher);
    if(suggestions.length||!primaryError)return suggestions;
    throw primaryError;
  }catch(error){
    signal?.throwIfAborted();
    if(!primaryError)return [];
    throw error;
  }
}
