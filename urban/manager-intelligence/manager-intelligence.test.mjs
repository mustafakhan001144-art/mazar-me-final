import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canAccessConfidential, assertConfidential, stripConfidential,
  scopeCommandBoard, mayorApprovedReport, CONFIDENTIAL_CATEGORIES} from './policy.mjs';
import {patchGeoMaps, patchOfficeOps, applyManagerIntelligence} from './overlay.mjs';

const admin={id:'owner',name:'Owner',role:'admin',unit:'ME'};
const expert={id:'e1',name:'Expert One',role:'expert',unit:'ME'};
const expert2={id:'e2',name:'Expert Two',role:'expert',unit:'ME'};
const mayor={id:'m1',name:'Mayor',role:'leadership',unit:''};
const dept={id:'d1',name:'Dept',role:'department',unit:'D1'};
const board={people:[{id:'e1',name:'Expert One'}],
  tasks:[{id:'t1',ownerId:'e1',ownerName:'Expert One'},{id:'t2',ownerId:'e2',ownerName:'Expert Two'}],
  projects:[{id:'p1',unit:'ME',budget:'999'},{id:'p2',unit:'D9',budget:'888'}],
  audit:[{actor:'e1',action:'x'}], kpis:{openFindings:3}};

test('only verified owner/admin receives every confidential category',()=>{
  for(const c of CONFIDENTIAL_CATEGORIES){
    assert.equal(canAccessConfidential(admin,c),true);
    for(const u of [expert,mayor,dept,null,{role:'admin',active:'no'}])
      assert.equal(canAccessConfidential(u,c),false);
    assert.throws(()=>assertConfidential(expert,c),/ACCESS/);
    assert.throws(()=>assertConfidential(mayor,c),/ACCESS/);
  }
});
test('direct RPC command board: expert assigned only, no budget/audit/people',()=>{
  const out=scopeCommandBoard(expert,structuredClone(board));
  assert.deepEqual(out.tasks.map(t=>t.id),['t1']);
  assert.deepEqual(out.projects.map(p=>p.id),['p1']);
  assert.ok(!('budget' in out.projects[0]));
  assert.deepEqual([out.people,out.audit],[[],[]]);
  assert.deepEqual(scopeCommandBoard(expert2,structuredClone(board)).tasks.map(t=>t.id),['t2']);
});
test('direct RPC command board: Mayor aggregates only, dept/anon denied, admin full',()=>{
  const m=scopeCommandBoard(mayor,structuredClone(board));
  assert.deepEqual([m.tasks,m.projects,m.people,m.audit],[[],[],[],[]]);
  assert.equal(m.approvedReportOnly,true);
  assert.throws(()=>scopeCommandBoard(dept,board),/ACCESS/);
  assert.throws(()=>scopeCommandBoard(null,board),/ACCESS/);
  assert.equal(scopeCommandBoard(admin,board),board);
});
test('confidential keys never serialize to staff/Mayor browsers',()=>{
  const payload={executive:{finance:{budget:1},risks:[1]},ok:2,nested:{audit:[1],staffPerformance:9}};
  for(const u of [expert,mayor,dept]){
    const s=JSON.stringify(stripConfidential(payload,u));
    assert.ok(!/finance|budget|risks|audit|staffPerformance|executive/.test(s),s);
    assert.ok(s.includes('"ok":2'));
  }
  assert.equal(stripConfidential(payload,admin),payload);
});
test('Mayor sees approved management reports only',()=>{
  assert.equal(mayorApprovedReport(mayor,{title:'x'}),null);
  const ok=mayorApprovedReport(mayor,{approvedForMayor:true,title:'x',budget:5});
  assert.equal(ok.title,'x'); assert.ok(!('budget' in ok));
  assert.throws(()=>mayorApprovedReport(expert,{approvedForMayor:true}),/ACCESS/);
});
test('overlay restricts mzExecutiveAnalytics_ to admin, idempotent, fail-closed',()=>{
  const src="function mzExecutiveAnalytics_(ctx) {\n  if(!['admin','expert','leadership'].includes(ctx.user.role)) return null;\n}";
  const once=patchGeoMaps(src);
  assert.match(once,/ctx\.user\.role!=='admin'/);
  assert.ok(!once.includes("'expert','leadership'"));
  assert.equal(patchGeoMaps(once),once);
  assert.throws(()=>patchGeoMaps('drifted'),/anchor drift/);
});
test('overlay scopes mazarCommandBoard and is idempotent',()=>{
  const src=`function mazarCommandBoard() {
  var ctx = ucContext_(['users']);
  check_(ctx && ctx.user, 'access', 'Sign-in is required.');
  return {preview: false, people: people, tasks: tasks, projects: projects, audit: audit, kpis: {waste: null, located: null, openFindings: 0, closedFindings: 0, withCause: 0}};
}`;
  const once=patchOfficeOps(src);
  assert.match(once,/approvedReportOnly/);
  assert.match(once,/delete q\.budget/);
  assert.equal(patchOfficeOps(once),once);
  assert.throws(()=>patchOfficeOps('drifted'),/anchor drift/);
  const all=applyManagerIntelligence({'server/MazarGeoMaps.gs':
    "  if(!['admin','expert','leadership'].includes(ctx.user.role)) return null;"});
  assert.match(all['server/MazarGeoMaps.gs'],/MANAGER-INTELLIGENCE/);
});
