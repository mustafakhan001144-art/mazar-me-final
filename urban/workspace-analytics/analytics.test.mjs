import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
const server=readFileSync(new URL('./server.txt',import.meta.url),'utf8');
function runtime(admin=true){
 const ctx={admin,user:{role:admin?'admin':'expert'},today:'2026-12-27',db:{projects:[
  {id:'A',state:'open',unit:'U1',name:'A',planned:100,reported:0,verified:null,budget:100,snapshot:{metrics:{spent:0}},fake:999},
  {id:'B',state:'open',unit:'U1',name:'B',budget:null,reported:'',verified:0},
  {id:'C',state:'draft',name:'C',budget:999},{id:'private',state:'open',budget:999},{id:'removed',state:'deleted',budget:999}],
  contracts:[{id:'C1',project:'A',state:'open',amount:40},{id:'C2',project:'A',state:'open',amount:10},{id:'private',project:'A',state:'open',amount:999},{id:'C3',project:'B',state:'open',amount:null}],
  reports:[{id:'R1',name:'Report',state:'verified',unit:'U1'},{id:'R2',state:'draft',unit:'U1'},{id:'private',state:'verified'}]}};
 const sandbox={unContext_:()=>ctx,unAdmin_:u=>u.role==='admin',mzRadarAdmin_:c=>c.admin,unCan_:(_,__,k,r)=>r.id!=='private',entryValue_:(_,r)=>r.id==='A'?0:null,console};
 vm.createContext(sandbox);vm.runInContext(server,sandbox);return {ctx,call:req=>JSON.parse(JSON.stringify(sandbox.mzWorkspaceAnalyticsRpc_(req)))}
}
test('not permitted to read analytics as an expert or using extra parameters',()=>{
 assert.equal(runtime(false).call({op:'urbanWorkspaceAnalytics'}).code,'ACCESS');
 assert.equal(runtime().call({op:'urbanWorkspaceAnalytics',unit:'U1'}).code,'INVALID');
});
test('read-only project amounts preserve absence and actual zero; exact contract joins; drafts separate',()=>{
 const {ctx,call}=runtime(),before=JSON.stringify(ctx.db),r=call({op:'urbanWorkspaceAnalytics'});assert.equal(r.ok,true);
 assert.equal(JSON.stringify(ctx.db),before);assert.equal(r.value.drafts,1);assert.deepEqual(r.value.projects.map(x=>x.id),['A','B']);
 const [a,b]=r.value.projects;assert.equal(a.budget,100);assert.equal(a.contract,50);assert.equal(a.paid,0);assert.equal(a.spent,0);assert.equal(a.reported,0);assert.equal(a.verified,null);
 assert.equal(b.budget,null);assert.equal(b.contract,null);assert.equal(b.paid,null);assert.equal(b.reported,null);assert.equal(b.verified,0);
 assert.deepEqual(r.value.reports.map(x=>x.id),['R1']);assert.equal(JSON.stringify(r).includes('private'),false);
});
test('duplicated project identifiers stop projection instead of inflating amounts',()=>{
 const {ctx,call}=runtime();ctx.db.projects.push({...ctx.db.projects[0]});assert.equal(call({op:'urbanWorkspaceAnalytics'}).code,'SERVICE')
});

test('Apps Script server additions avoid syntax newer than conservative V8 parser baseline',()=>{
 assert.doesNotMatch(server,/\|\|=|&&=|\?\?=|\?\.|\?\?/);
});
