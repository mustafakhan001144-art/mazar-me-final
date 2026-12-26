import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const dir=process.env.V139_CANDIDATE;
const context=()=>{
  const c=vm.createContext({});
  for(const src of ['UnityCore','MazarUrban','MazarOperations','MazarRadar'])
    new vm.Script(readFileSync(dir+'/'+src+'.js','utf8'),{filename:src}).runInContext(c);
  const user={id:'A',active:'yes',role:'admin',email:'test@example.invalid'};
  c.unContext_=()=>({admin:true,user,config:{book:'demo-test',mode:'live',owner:'test@example.invalid'}});
  c.isManager_=u=>u.id==='A';
  return c;
};
test('actual RPC denies spoofed identities, staff, inactive managers and leadership before any privileged read',()=>{
  const c=context();
  const ctx=c.unContext_();c.unContext_=()=>ctx;
  let calls=0;
  c.muComplaintsHealth_=c.mzRadarView_=c.mzRadarRefresh_=()=>calls++;
  assert.equal(c.unityRpc({op:'urbanIntelligence',admin:true}).code,'INVALID');
  for(const [role,active] of [['admin','no'],['expert','yes'],['department','yes'],['leadership','yes']]){
    Object.assign(ctx.user,{role,active});
    assert.equal(c.unityRpc({op:'urbanRadarReview',state:'watch',version:0,id:'SIG-'+'a'.repeat(32),related:''}).code,'ACCESS');
    for(const op of ['urbanIntelligence','urbanRefresh'])assert.equal(c.unityRpc({op}).code,'ACCESS');
  }
  assert.equal(calls,0);
});
test('manager receives scoped instruction totals with no letter payloads and explicit missing fields',()=>{
  const c=context();
  c.muComplaintsHealth_=()=>({ok:true,open:3});c.mzRadarView_=()=>({items:[]});
  c.unAuthority_=()=>({letterCount:2,instructionCount:3,letters:[
    {Subject:'private',Responsible_Unit:'A',instructions:[{}, {Deadline:'raw date',Responsible_Unit:'B'}]},
    {instructions:[{Details:'private'}]}]});
  const r=c.unityRpc({op:'urbanIntelligence'});
  assert(r.ok);assert(!JSON.stringify(r).includes('private'));assert.equal(r.value.authority.instructions,3);
  assert.equal(r.value.authority.missingDate,2);assert.equal(r.value.authority.missingUnit,1);
  assert.equal(r.value.complaints.open,3);
});
test('approved snapshots are projected without replacing the existing approved report list',()=>{
  const c=context();
  const user={id:'L',role:'leadership'};
  c.unityVisible_=()=>[{id:'V',state:'verified',from:'2026-01-01',to:'2026-02-01',snapshot:{pending:0,notes:'secret'}}];
  const r={today:'2026-02-01',admin:false,account:user,approved:[{id:'V'}]};
  c.muAttach_({user},r);
  assert.equal(r.urban.approved.snapshot.pending,0);
  assert.deepEqual(r.approved,[{id:'V'}]);assert(!JSON.stringify(r).includes('secret'));
});
