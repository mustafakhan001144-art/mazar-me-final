import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const geo=JSON.parse(readFileSync(new URL('../data/mazar_districts_approx_reach.geojson',import.meta.url),'utf8'));
const html=readFileSync(new URL('../UnifiedCenter.html',import.meta.url),'utf8');
const client=readFileSync(new URL('../client/UnifiedCenter.html',import.meta.url),'utf8');
const embedded=html.match(/<script type="application\/json" id="mz-nahia-boundaries">([\s\S]*?)<\/script>/);
test('static boundary asset has 12 features and marks Nahias 11 and 12 low-confidence',()=>{
 assert.equal(geo.type,'FeatureCollection');assert.equal(geo.features.length,12);
 assert.deepEqual(geo.features.map(f=>Number(f.properties.district_number)).sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i+1));
 for(const n of [11,12]){const f=geo.features.find(x=>Number(x.properties.district_number)===n);assert.equal(f.properties.confidence,'low');assert.match(f.properties.confidence_note,/low confidence/i);}
});
test('dashboard embeds local GeoJSON and exposes select, hide and city reset controls',()=>{
 assert.ok(embedded);assert.equal(JSON.parse(embedded[1]).features.length,12);
 for(const phrase of ['همه نواحی','نمای کامل شهر','__mzMapSelectNahia','__mzMapToggleBoundaries','__mzMapReset','نواحی ۱۱ و ۱۲'])assert.ok(html.includes(phrase),phrase);
 assert.doesNotMatch(html,/fetch\([^)]*mazar_districts/);assert.equal(html,client);
});
test('selection zooms and styles polygons while existing layers, Esri and dossier action remain',()=>{
 assert.match(html,/map\.fitBounds\(layer\.getBounds\(\)/);assert.match(html,/World_Imagery\/MapServer\/tile/);
 assert.match(html,/mapData\.points\|\|\[\]/);assert.match(html,/mzMapFilter=function/);assert.match(html,/mz-open-dossier/);
 assert.doesNotMatch(html,/p\.district\s*=|p\.nahia\s*=|district_number\s*=/);
});
test('OSM uses canonical tiles and contributor attribution',()=>{
 assert.match(html,/https:\/\/tile\.openstreetmap\.org\/\{z\}\/\{x\}\/\{y\}\.png/);
 assert.match(html,/OpenStreetMap contributors/);assert.doesNotMatch(html,/\{s\}\.tile\.openstreetmap\.org/);
});
