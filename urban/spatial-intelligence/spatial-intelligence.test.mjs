import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {applySpatialIntelligence} from './overlay.mjs';
const d=JSON.parse(readFileSync(new URL('./public-lines.json',import.meta.url),'utf8'));
const dir=process.env.V139_CANDIDATE;if(!dir)throw Error('Missing built candidate');
const html=readFileSync(join(dir,'MazarUrbanUI.html'),'utf8');
test('public geospatial snapshot has verifiable provenance, actual major road/waterway lines and explicit unavailable layers',()=>{
 assert.equal(d.sourceAt,'2026-12-26T22:13:08Z');assert.equal(d.features.length,445);assert.equal(d.licenseUrl,'https://www.openstreetmap.org/copyright');
 assert.equal(Object.keys(d.districtExtents).length,12);assert.deepEqual(d.partialDistricts,[]);for(const [s,w,n,e] of Object.values(d.districtExtents)){assert.ok(s>=d.bbox[0]&&w>=d.bbox[1]&&n<=d.bbox[2]&&e<=d.bbox[3])}
 assert.equal(d.buildingCoverage,'SOURCE_BUSY');assert.equal(d.facilityCoverage,'SOURCE_BUSY');
 const count={roads:0,water:0};const ids=new Set();for(const f of d.features){assert.ok(Number.isSafeInteger(f.id));assert.ok(!ids.has(f.id));ids.add(f.id);count[f.kind]++;assert.ok(f.paths.length);for(const path of f.paths){assert.ok(path.length>=2);for(const p of path){assert.ok(p[0]>=d.bbox[0]-1e-5&&p[0]<=d.bbox[2]+1e-5);assert.ok(p[1]>=d.bbox[1]-1e-5&&p[1]<=d.bbox[3]+1e-5)}}}
 assert.equal(count.roads,420);assert.equal(count.water,25);assert.equal(d.totals.roads.km,345.48);assert.equal(d.totals.water.km,30.17);
 for(const k of ['roads','water']){assert.ok(d.districts['0'][k]>0);const sum=Object.values(d.districts).reduce((a,r)=>a+r[k],0);assert.ok(Math.abs(sum-d.totals[k].km)<0.1);}
});
test('overlay leaves V154 agent and radar intact, is idempotent and only applies to correct deployment target',()=>{
 assert.ok(html.includes('MZ_MANAGER_AGENT_V1'));assert.ok(html.includes('MZ_RADAR_PANEL_V4'));assert.equal(html.split('MZ_SPATIAL_EVIDENCE_V1').length,2);
 const dir=mkdtempSync(join(tmpdir(),'mu-gis-'));
 try{writeFileSync(join(dir,'MazarUrbanUI.html'),html);writeFileSync(join(dir,'.clasp.json'),JSON.stringify({scriptId:'1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww',rootDir:'.'}));applySpatialIntelligence(dir);assert.equal(readFileSync(join(dir,'MazarUrbanUI.html'),'utf8'),html);writeFileSync(join(dir,'.clasp.json'),'{}');assert.throws(()=>applySpatialIntelligence(dir),/Wrong deployment target/)}finally{rmSync(dir,{recursive:true,force:true})}
});
test('spatial map uses fixed public geometry, OSM attribution and privacy-preserving authorized links',()=>{
 assert.ok(html.includes('https://tile.openstreetmap.org/{z}/{x}/{y}.png'));assert.ok(html.includes('Cached vectors'));assert.ok(html.includes('data-geo-layer'));assert.ok(html.includes("if(page==='map')window.MazarSpatial?.mountRoute(api,esc,num)"));
 assert.ok(html.includes('!confidential(r)?list(r.layers).filter(usable):[]'));assert.ok(html.includes('Locations are never inferred from names.'));assert.ok(html.includes('physical changes not established'));assert.ok(html.includes('Open original case'));assert.ok(html.includes('Existing map, satellite and GIS tools (preserved)'));
 const source=html.slice(html.indexOf('/* MZ_SPATIAL_EVIDENCE_V1'),html.indexOf('  return {mount,clear,mountRoute}'));assert.doesNotMatch(source,/UrlFetchApp|XMLHttpRequest|sendBeacon|\bfetch\(|api\.rpc/);
});
