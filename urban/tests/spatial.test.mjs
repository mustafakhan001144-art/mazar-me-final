import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assembleUrbanUI} from '../spatial.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const bundle=read('../../recovery/apps-script-editor/AsiLibraries.html');
const geo=JSON.parse(read('../../data/mazar_districts_approx_reach.geojson'));

test('build includes the existing Leaflet distribution and 12 local planning boundaries',()=>{
  const ui=assembleUrbanUI(bundle);
  assert.match(ui,/BSD 2-Clause License/);
  assert.match(ui,/Leaflet 1\.9\.4/);
  assert.doesNotMatch(ui,/__Html5QrcodeLibrary__|<script src=|\bfetch\(|tileLayer\(['"]/);
  const data=JSON.parse(ui.match(/const geography=(.*);/)[1]);
  assert.equal(data.length,12);
  assert.deepEqual(data.filter(x=>x.low).map(x=>x.n),[11,12]);
  for (const {n,center,rings} of data) {
    const f=geo.features.find(f=>Number(f.properties.district_number)===n);
    assert.deepEqual(center,[f.properties.label_lat,f.properties.label_lon]);
    assert.deepEqual(rings[0][0],[...f.geometry.coordinates[0][0]].reverse());
  }
});

test('fail the build before a duplicate, malformed or mislabelled district can reach the map',()=>{
  for (const mutate of [
    f=>f.pop(),
    f=>f[0].properties.district_number=2,
    f=>f[10].properties.confidence='medium',
    f=>f[0].geometry.coordinates[0][3].reverse(),
    f=>f[0].properties.label_lon=null
  ]) {
    const copy=structuredClone(geo);
    mutate(copy.features);
    assert.throws(()=>assembleUrbanUI(bundle,JSON.stringify(copy)));
  }
  assert.throws(()=>assembleUrbanUI(''));
});
