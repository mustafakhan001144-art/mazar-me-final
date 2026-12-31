import test from 'node:test';
import assert from 'node:assert/strict';
import {PILOT_SHELL_DEFAULT,PILOT_SLOTS,can,complaintToTask,complaintPostpone,focalSave,loopStatus} from './pilot.mjs';
const seed=()=>({complaints:[{id:'CMP-1',nahia:8,status:'new',summary:'Synthetic'}],tasks:[],focals:[4,6,11].map(n=>({nahia:n,name:'',whatsapp:''})),audit:[]});
test('flag defaults off and pilot slots are placeholders',()=>{assert.equal(PILOT_SHELL_DEFAULT,false);assert.deepEqual(PILOT_SLOTS,['owner','staff1','staff2','mayor'])});
test('mayor read-only, staff and owner can act',()=>{assert.equal(can('mayor','complaints:task'),false);assert.equal(can('staff','focal:write'),true);assert.equal(can('owner','admin'),true);assert.equal(can('unknown','complaints:read'),false)});
test('complaint to task exactly once',()=>{const s=seed();complaintToTask(s,'owner','CMP-1');complaintToTask(s,'staff','CMP-1');assert.equal(s.tasks.length,1);assert.equal(loopStatus(s).task,1)});
test('postpone requires until and reason',()=>{const s=seed();assert.throws(()=>complaintPostpone(s,'staff','CMP-1',{}),/UNTIL_REASON/);complaintPostpone(s,'staff','CMP-1',{until:'2027-01-05',reason:'Field visit'});assert.equal(loopStatus(s).postponed,1)});
test('focal 4/6/11 writable, others rejected, mayor forbidden',()=>{const s=seed();focalSave(s,'staff',{nahia:4,name:'Synthetic Focal',whatsapp:'0700000000'});assert.equal(loopStatus(s).focalsComplete,1);assert.throws(()=>focalSave(s,'staff',{nahia:1}),/NAHIA_NOT_PILOT/);assert.throws(()=>focalSave(s,'mayor',{nahia:6}),/FORBIDDEN/)});
import {intentSynthesize,anomalySimulate,terrainAt} from './pilot.mjs';
test('future paradigm synthetic intent/anomaly/terrain',()=>{
  assert.equal(intentSynthesize('شکایت های جدید').panel,'complaints');
  assert.equal(intentSynthesize('show decision').panel,'mayor');
  const s=seed(); assert.equal(anomalySimulate(s).focalsMissing,3);
  assert.ok(terrainAt(4,12)>=0&&terrainAt(4,12)<=100);
});
