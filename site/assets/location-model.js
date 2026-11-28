export const locationSearchKey = (value = '') => String(value).toLocaleLowerCase('nl-BE')
  .replaceAll('œ','oe').replaceAll('æ','ae').normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim();
const slugify = (name) => locationSearchKey(name).replaceAll(' ','-');
const provinceAliases = {
  'antwerpen':'anvers antwerp', 'brussels-hoofdstedelijk-gewest':'brussel bruxelles brussels',
  'henegouwen':'hainaut', 'luik':'liège liege lüttich', 'namen':'namur', 'luxemburg':'luxembourg',
  'oost-vlaanderen':'flandre orientale east flanders', 'west-vlaanderen':'flandre occidentale west flanders',
  'vlaams-brabant':'brabant flamand flemish brabant', 'waals-brabant':'brabant wallon walloon brabant',
  'limburg':'limbourg',
};
const areas = [
  ['kust','Kust','Belgische kust De Kust Noordzee Zeebrugge côte belge',['blankenberge','brugge','nieuwpoort','oostende'],'https://www.kustportaal.be/nl/de-belgische-kust'],
  ['picardisch-wallonie','Picardisch Wallonië','Wallonie picarde Waals Picardië Wapi',['aat','doornik','edingen','lessen','moeskroen','peruwelz'],'https://www.visitwapi.be/la-wallonie-picarde/'],
  ['vlaamse-ardennen','Vlaamse Ardennen','Ardennes flamandes Flemish Ardennes',['geraardsbergen','oudenaarde','ronse','zottegem'],'https://www.visitvlaamseardennen.be/logeren'],
  ['ardennen','Ardennen','Ardenne Ardennes',['bastenaken','beauraing','bouillon','couvin','dinant','durbuy','houffalize','la-roche-en-ardenne','marche-en-famenne','neufchateau','rochefort','saint-hubert'],'https://interreg.visitardenne.com/images/Brochure-Ardenne.pdf'],
  ['brugse-ommeland','Brugse Ommeland','ommeland',['damme','gistel','oudenburg','tielt','torhout'],'https://cms.westtoer.be/sites/default/files/2025-12/WESTTOER_KerncijfersFlyer2024_BrugseOmmeland_Digitaal.pdf'],
  ['haspengouw','Haspengouw','Hesbaye fruitstreek',['bilzen-hoeselt','hasselt','sint-truiden','tongeren-borgloon'],'https://www.visitlimburg.be/nl/haspengouw'],
  ['oost-belgie','Oost-België','Oostkantons Ostbelgien East Belgium Cantons de l’Est',['eupen','malmedy','sankt-vith'],'https://www.ostbelgien.eu/nl/beleven/uitstapjes/gemeenten-touristinfo'],
  ['hoge-kempen','Hoge Kempen','Nationaal Park High Kempen',['bilzen-hoeselt','bree','dilsen-stokkem','genk','maaseik'],'https://www.nationaalparkhogekempen.be/nl/over-ons'],
];
export const tourismRegions = Object.freeze(areas.map(([id,name,aliases,slugs,source]) => Object.freeze({id,name,aliases,slugs:Object.freeze(slugs),source})));
const collator = new Intl.Collator('nl-BE');
const comparison = (a,b) => collator.compare(a.name,b.name);

export function locationModel(cities) {
  const entries = new Map(), provinceGroups = new Map();
  const make = (kind,id,name,aliases,slugs) => {
    const entry = { kind, id, name, key:kind + ':' + id, search:locationSearchKey(name + ' ' + aliases), slugs:new Set(slugs) };
    entries.set(entry.key,entry);
    return entry;
  };
  const cityList = [...cities].sort(comparison).map(({ slug,name,names,province,region }) => {
    const entry = make('city',slug,name,Array.isArray(names) ? names.join(' ') : names ?? '',[slug]);
    const label = province || (slug === 'brussel' ? 'Brussels Hoofdstedelijk Gewest' : '');
    if (label) {
      const id = slugify(label);
      if (!provinceGroups.has(id)) provinceGroups.set(id,{ name:label, slugs:[], kind:province ? 'province' : 'capital' });
      provinceGroups.get(id).slugs.push(slug);
    }
    entry.hint = slug === 'brugge' ? 'West-Vlaanderen · kust via Zeebrugge' : label || region;
    return entry;
  });
  const provinces = [...provinceGroups].map(([id,{name,slugs,kind}]) => make(kind,id,name,provinceAliases[id] ?? '',slugs)).sort(comparison);
  const citySlugs = new Set(cityList.map(({ id }) => id));
  const areas = tourismRegions.map(({id,name,aliases,slugs}) => make('area',id,name,aliases,slugs.filter(slug=>citySlugs.has(slug))))
    .filter(({slugs})=>slugs.size);
  const regions = new Map();
  for (const {slug,region} of cities) {
    if (!region) continue;
    if (!regions.has(region)) regions.set(region,[]);
    regions.get(region).push(slug);
  }
  for (const [name,slugs] of regions) make('legacy',name,name,'',slugs);
  const groups = [['Streken',areas],['Steden',cityList],['Provincies',provinces.filter(({kind})=>kind==='province')],
    ['Hoofdstedelijk gewest',provinces.filter(({kind})=>kind==='capital')]];
  return { entries,groups };
}

const params = { area:'streek',city:'stad',province:'provincie',capital:'provincie',legacy:'gewest' };
export function locationFromUrl(model, query) {
  const result = [];
  for (const key of ['area','city','province','capital']) {
    for (const value of query.getAll(params[key])) if (model.entries.has(key + ':' + value)) result.push(key + ':' + value);
  }
  // A city link used to contain both city and region; the city is still exact.
  if (!result.length) for (const value of query.getAll('gewest')) if (model.entries.has('legacy:' + value)) result.push('legacy:' + value);
  return [...new Set(result)];
}
export function writeLocations(model, url, keys) {
  for (const param of new Set(Object.values(params))) url.searchParams.delete(param);
  for (const key of keys) {
    const match = model.entries.get(key);
    if (match) url.searchParams.append(params[match.kind],match.id);
  }
  return url;
}

export function selectedCitySlugs(model, keys) {
  return keys.length ? new Set(keys.flatMap((key) => [...(model.entries.get(key)?.slugs ?? [])])) : null;
}
export function searchLocations(model, query) {
  const tokens = locationSearchKey(query).split(' ').filter(Boolean);
  return model.groups.map(([label,entries])=>[label,entries.filter(({search})=>tokens.every((word)=>search.includes(word)))])
    .filter(([,entries])=>entries.length);
}
