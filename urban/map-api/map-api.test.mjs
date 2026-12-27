import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.env.V139_CANDIDATE;if(!dir)throw Error('Missing built candidate');
const ctx=vm.createContext({});vm.runInContext(readFileSync(join(dir,'MazarRadar.js'),'utf8'),ctx);
const date='2026-12-22T02:49:10Z';
const local={id:193616347,created_at:date,min_lat:36.7054,max_lat:36.7067,min_lon:67.1815,max_lon:67.1842,user:'do-not-persist',tags:{comment:'do-not-persist'}};
const wide={...local,id:1,min_lat:-40,max_lat:80,min_lon:-160,max_lon:170};
const crossing={...local,id:2,min_lon:67.01};
const data=JSON.stringify({changesets:[local,wide,crossing,{...local}]});
function response(status,body){return {getResponseCode:()=>status,getContent:()=>[1],getContentText:()=>body};}
test('current OSM endpoint uses the actual satellite screening city box and fixed 14-day window',()=>{
 const f=ctx.mzRadarSources_().find(x=>x.format==='osm'),u=new URL(f.url);
 assert.equal(u.origin,'https://api.openstreetmap.org');assert.equal(u.pathname,'/api/0.6/changesets.json');assert.equal(u.searchParams.get('bbox'),'67.07,36.63,67.39,36.82');
 assert.ok(u.searchParams.get('time').includes(','));assert.equal(new URL(f.fallbackUrl).origin,'https://overpass-api.de');
});
test('count only local OSM changeset envelopes, deduplicate and show provenance without contributor data',()=>{
 const summary=ctx.mzRadarMetadata_({format:'osm'},data);
 assert.equal(summary.count,1);assert.match(summary.detail,/local map changesets/);assert.match(summary.detail,/2026-12-22/);assert.match(summary.detail,/not physical change/);assert.doesNotMatch(JSON.stringify(summary),/do-not-persist/);
 assert.equal(ctx.mzRadarMetadata_({format:'osm'},'{"changesets":[]}').count,0);
 assert.throws(()=>ctx.mzRadarMetadata_({format:'osm'},'{"changesets":[{}]}'));
 assert.match(ctx.mzRadarMetadata_({format:'osm'},JSON.stringify({changesets:Array.from({length:100},(_,i)=>({...local,id:i+100}))})).detail,/capped/);
});
test('collector uses official API; no fallback needed when real response valid',()=>{
 let fallback=0;ctx.UrlFetchApp={fetchAll:batch=>batch.map(req=>{if(req.url.includes('overpass-api'))fallback++;return req.url.includes('api.openstreetmap.org')?response(200,data):response(503,'');})};
 let m=ctx.mzRadarCollect_(Date.now()).feeds.find(f=>f.source==='OpenStreetMap · recent edits');assert.equal(m.status,'OK');assert.equal(m.count,1);assert.equal(fallback,0);
});
test('fallback distinguishes object count and total failure does not display false zero',()=>{
 ctx.UrlFetchApp={fetchAll:batch=>batch.map(req=>req.url.includes('overpass-api')?response(200,'{"elements":[{"type":"count","tags":{"total":"7"}}]}'):response(503,''))};
 let m=ctx.mzRadarCollect_(Date.now()).feeds.find(f=>f.source==='OpenStreetMap · recent edits');assert.equal(m.status,'OK');assert.equal(m.count,7);assert.match(m.detail,/Overpass fallback/);
 ctx.UrlFetchApp={fetchAll:batch=>batch.map(()=>response(503,''))};m=ctx.mzRadarCollect_(Date.now()).feeds.find(f=>f.source==='OpenStreetMap · recent edits');assert.notEqual(m.status,'OK');
});
test('FIRMS key stays server-side, fixed box, invalid/missing source not success',()=>{
 ctx.PropertiesService={getScriptProperties:()=>({getProperty:k=>k==='MZ_FIRMS_MAP_KEY'?'synthetickey1234567890':null})};
 const f=ctx.mzRadarSources_().find(x=>x.format==='firms');assert.ok(f.url.includes('/VIIRS_SNPP_NRT/67.07,36.63,67.39,36.82/3'));
 ctx.UrlFetchApp={fetchAll:batch=>batch.map(req=>req.url.includes('firms.modaps')?response(200,'latitude,longitude,brightness,acq_date\n36.7,67.1,120,2026-12-26'):response(503,''))};
 const snap=ctx.mzRadarCollect_(Date.now());assert.equal(snap.feeds.find(f=>f.source==='NASA FIRMS').status,'OK');assert.doesNotMatch(JSON.stringify(snap),/synthetickey/);
 delete ctx.PropertiesService;
});
