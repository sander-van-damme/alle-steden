import test from 'node:test';
import assert from 'node:assert/strict';
import {suggestDepartures} from '../site/assets/departure-suggestions.js';

const row={L0:'BE',TF:'BOTERMARKT',LD:'1',PC:'9000',L2:'GENT',XY:[3.72529,51.05449]};
test('regional public address lookup only returns plausible Belgian candidates',async()=>{
  const payload={results:[{...row,L0:'NL'}, {...row,TF:'Andere straat'}, {...row,XY:[4,57]}, {...row,LD:'8'},
    {...row,LD:'1 0002'}, row]};
  const result=await suggestDepartures('Botermar 1 Gen',{fetcher:async(url,options)=>{
    assert.equal(new URL(url).origin,'https://gisco-services.ec.europa.eu');
    assert.equal(new URL(url).searchParams.get('q'),'Botermar 1 Gen');
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    assert.equal(options.cache,'no-store');
    return Response.json(payload);
  }});
  assert.deepEqual(result,[{name:'Botermarkt 1, 9000 Gent',detail:'Adres',point:{lon:3.72529,lat:51.05449}}]);
});
test('explicit Brussels queries use the dedicated house-number provider, never a street centroid',async()=>{
  const first={LocationType:'urbis_huisnummer',Thoroughfarename:'Wetstraat',Housenumber:'16',Zipcode:'1000',
    Municipality:'Brussel',Location:{Lon_WGS84:4.3665,Lat_WGS84:50.846}};
  const payload={LocationResult:[{...first,LocationType:'urbis_straat'},first]};
  const result=await suggestDepartures('Wetstraat 16 1000',{fetcher:async(url)=>{
    assert.equal(new URL(url).origin,'https://geo.api.vlaanderen.be');
    return Response.json(payload);
  }});
  assert.equal(result.length,1);
  assert.equal(result[0].name,'Wetstraat 16, 1000 Brussel');
  assert.deepEqual(await suggestDepartures('Wet',{fetcher:()=>assert.fail('short query is local only')}),[]);
});

test('street prefixes retry the regional provider, return approximate streets, and discard fuzzy nonmatches',async()=>{
  const v4={LocationType:'basisregisters_straat',Thoroughfarename:'Veldstraat',Housenumber:null,Zipcode:'9000',
    Municipality:'Gent',Location:{Lon_WGS84:3.722,Lat_WGS84:51.052}};
  const calls=[];
  const result=await suggestDepartures('Veldstr Gent',{fetcher:async(url,opts)=>{
    const host=new URL(url).host;calls.push(host);
    assert.equal(opts.credentials,'omit');
    assert.equal(opts.referrerPolicy,'no-referrer');
    return Response.json(host==='gisco-services.ec.europa.eu'?{results:[]}:
      {LocationResult:[{...v4,Thoroughfarename:'Andere straat'}, {...v4,LocationType:'basisregisters_gemeente'}, v4]});
  }});
  assert.deepEqual(calls,['gisco-services.ec.europa.eu','geo.api.vlaanderen.be']);
  assert.deepEqual(result,[{name:'Veldstraat, 9000 Gent',detail:'Straat · bij benadering',point:{lon:3.722,lat:51.052}}]);
});

test('Brussels-only partial streets can be suggested without an invented house number or postcode',async()=>{
  const result=await suggestDepartures('Rue de la Lo Bruxelles',{fetcher:async()=>Response.json({
    LocationResult:[{LocationType:'urbis_straat',Thoroughfarename:'Wetstraat',Municipality:'Brussel',
      FormattedAddress:'Rue de la Loi, Bruxelles',
      Location:{Lon_WGS84:4.368,Lat_WGS84:50.846}}],
  })});
  assert.equal(result[0].name,'Rue de la Loi, Bruxelles');
  assert.equal(result[0].detail,'Straat · bij benadering');
});
