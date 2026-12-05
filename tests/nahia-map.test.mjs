import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const asset=JSON.parse(readFileSync(new URL('../data/mazar_districts_approx_reach.geojson',import.meta.url),'utf8'));
const unified=readFileSync(new URL('../UnifiedCenter.html',import.meta.url),'utf8');
const client=readFileSync(new URL('../client/UnifiedCenter.html',import.meta.url),'utf8');
const server=readFileSync(new URL('../server/MazarGeoMaps.gs',import.meta.url),'utf8');

test('bundled GeoJSON contains all twelve approximate Nahia polygons in order',()=>{
  assert.equal(asset.type,'FeatureCollection');
  assert.equal(asset.features.length,12);
  assert.deepEqual(asset.features.map(f=>f.properties.district_number),Array.from({length:12},(_,i)=>i+1));
  for(const feature of asset.features){
    assert.equal(feature.geometry.type,'Polygon');
    assert.equal(feature.properties.status,'APPROXIMATE');
    assert.ok(feature.geometry.coordinates[0].length>=4);
    assert.ok(Number.isFinite(feature.properties.label_lat));
    assert.ok(Number.isFinite(feature.properties.label_lon));
  }
  for(const n of [11,12])assert.equal(asset.features.find(f=>f.properties.district_number===n).properties.confidence,'low');
});

test('HTML carries the same local data in JavaScript and has no private-repository runtime fetch',()=>{
  const marker='const MZ_NAHIA_GEOJSON = ';
  const start=unified.indexOf(marker);
  const end=unified.indexOf(';\\n',start);
  assert.ok(start>=0&&end>start,'embedded JavaScript GeoJSON constant is required');
  assert.deepEqual(JSON.parse(unified.slice(start+marker.length,end)),asset);
  assert.equal(client,unified,'deployment and regression-test copies must stay identical');
  assert.equal(unified.includes('raw.githubusercontent.com/mustafakhan001144-art/mazar-god-eye-view'),false);
  assert.equal(unified.includes('id="mz-nahia-geojson"'),false);
});

test('Nahia dropdown, polygon selection, exact bounds, labels, hide/show and city reset exist',()=>{
  for(const label of ['همه نواحی','انتخاب ناحیه','نمای کامل شهر','نمایش حدود نواحی','پنهان‌کردن حدود نواحی'])assert.ok(unified.includes(label),label);
  for(let n=1;n<=12;n++)assert.ok(asset.features.some(f=>f.properties.district_number===n));
  for(const token of [
    'for(let n=1;n<=12;n++)',
    'L.geoJSON(nahiaGeo',
    "layer.on('click',()=>{if(window.__mzNahiaSelect)window.__mzNahiaSelect(n);});",
    'map.fitBounds(entry.layer.getBounds(),{padding:[26,26]})',
    'map.setView([center.lat,center.lng],mapData.zoom||12)',
    'map.hasLayer(nahiaLayer)',
    "nahiaStatus.textContent=nahiaName(number)+' · حدود تخمینی'",
    'mz-nahia-label'
  ])assert.ok(unified.includes(token),token);
});

test('existing map layers, marker clustering, dossier popups and empty-record behavior remain',()=>{
  for(const token of [
    'markerClusterGroup','window.__mzMapSetBase','window.__mzMapFilter','m.bindPopup','window.__mzOpen',
    'if((mapData.points||[]).length) map.fitBounds(all.getBounds().pad(0.2))',
    'const layers={projects:mkCluster(),inspections:mkCluster(),violations:mkCluster(),findings:mkCluster(),fraud:mkCluster()}'
  ])assert.ok(unified.includes(token),token);
});

test('all OSM tile layers use the canonical tile host and visible contributor attribution',()=>{
  assert.equal(unified.includes('https://{s}.tile.openstreetmap.org/'),false);
  assert.equal(unified.split('https://tile.openstreetmap.org/{z}/{x}/{y}.png').length-1,2);
  assert.equal(unified.split('OpenStreetMap contributors').length-1,2);
  assert.equal(server.includes('https://{s}.tile.openstreetmap.org/'),false);
  assert.ok(server.includes('https://tile.openstreetmap.org/{z}/{x}/{y}.png'));
  assert.ok(server.includes('OpenStreetMap contributors'));
});

test('approximate-boundary warning is visible and no coordinate-to-district assignment is added',()=>{
  assert.ok(unified.includes('مرز رسمی یا مساحی‌شده شاروالی محسوب نمی‌شود'));
  assert.ok(unified.includes('نواحی ۱۱ و ۱۲ اطمینان پایین‌تری دارند'));
  assert.ok(unified.includes('به‌صورت خودکار به ناحیه نسبت داده نمی‌شود'));
  assert.equal(unified.includes('mazar-god-eye-view/src/data/local_data'),false);
});
