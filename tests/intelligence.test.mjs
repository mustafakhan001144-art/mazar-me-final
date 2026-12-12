import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../StaffWorkflow.html',import.meta.url),'utf8');
const code=html.slice(html.indexOf('  function miDistance'),html.indexOf('  function miGPS'));
const {miRoute,miPlace}=new Function('document','boot',code+';return {miRoute,miPlace}')(
  {getElementById:()=>({textContent:readFileSync(new URL('../data/mazar_districts_approx_reach.geojson',import.meta.url),'utf8')})},{projects:[]});
test('approximate district lookup and bounded daily planning with 10,000 projects',()=>{
  const start={lat:36.71,lng:67.12};
  const projects=Array.from({length:10000},(_,i)=>({id:i,point:{lat:start.lat+i/100000,lng:start.lng}})).reverse();
  const before=performance.now();
  const route=miRoute(start,[{},...projects]);
  const elapsed=performance.now()-before;
  console.log('10k route ms',elapsed);
  assert.ok(elapsed<2000);
  assert.deepEqual(route.map(p=>p.id),Array.from({length:12},(_,i)=>i));
  assert.match(miPlace({lat:0,lng:0}),/نامعلوم/);
  assert.doesNotMatch(miPlace(start),/نامعلوم/);
});
