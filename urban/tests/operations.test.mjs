import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

// Run with the real V142 private helpers. No network, spreadsheet or Drive stubs.
const ctx = vm.createContext({});
const path = file => new URL(file, import.meta.url);
const unity = process.env.V139_CANDIDATE ? path('file://'+process.env.V139_CANDIDATE+'/UnityCore.js') : [path('../src/UnityCore.js'),path('../../functional/v142base/UnityCore.js')].find(existsSync);
for (const file of [unity,path('../src/MazarOperations.js')]) {
  vm.runInContext(readFileSync(file,'utf8'),ctx,{filename:file.pathname});
}
const project = data => JSON.parse(JSON.stringify(ctx.muOperations_(data)));
const load = (records,role='admin') => ({
  account:{id:'me',role,unit:'U01'},admin:role==='admin',today:'2028-02-28',records,
  operational:[{id:'U01',fa:'اداره اول'},{id:'U02',fa:'اداره دوم'}],
  executive:{projects:[{id:'P1',risks:['delay','finance']},{id:'P2',risks:[]}]}
});
const row = (id,due,extra={}) => ({
  k:'tasks',id,unit:'U01',state:'active',title:id,phase:'assigned',owner:'user1',due,allowed:[],...extra
});
const districtBoard = {ready:true,rows:Array.from({length:12},(_,i)=>({
  key:String(i+1).padStart(2,'0'),status:i<4?'جواب ثبت شده':'ناموجود',quality:i===0?'تأیید شده':'ناموجود'
}))};

test('real Unity helpers, canonical links, workload and exact 7-day deadline projection',()=>{
  const late = row('T1','2028-02-27',{districts:['N01','N01','N12','N13'],unit:'U02'});
  const data = {...load([
    late,late,row('T1','2028-02-29',{k:'complaints',districts:['N12'],title:'PRIVATE'}),
    row('P1','2028-03-06',{k:'projects',owner:'',phase:'unassigned'}),
    row('P2','2028-03-07',{k:'projects'}),row('T2','2028-02-28',{phase:'reviewed',allowed:['approve','reject']}),
    row('T3','2028-02-30',{phase:'changed',allowed:['assign']}),
    row('T4','2028-02-26',{state:'verified'}),row('T5','2028-02-26',{phase:'finished'}),
    row('T6','2028-02-26',{state:'draft'}),row('T7','2028-02-26',{state:'deleted'}),
    row('sample-task','2028-02-26')
  ]),districtBoard};
  const before = structuredClone(data), out = project(data);
  assert.deepEqual(data,before);
  assert.equal(out.role,'manager');
  assert.deepEqual(out.totals,{total:8,open:6,overdue:1,today:1,soon:2,undated:1,
    unassigned:2,complaints:1,approvals:1,projects:2});
  assert.deepEqual(out.coverage,{reported:4,verified:1,located:2});
  assert.equal(out.districts.length,12);
  assert.equal(out.districts[0].open,1);
  assert.equal(out.districts[11].open,2);
  assert.equal(out.districts[11].complaints,1);
  assert.equal(out.departments[0].name,'اداره دوم');
  assert.equal(out.departments[1].unassigned,2);
  assert.deepEqual(out.workload,[{owner:'user1',open:4,overdue:1,soon:1}]);
  assert.equal(out.riskProjects,1);
  assert.equal(out.actions[0].days,-1);
  assert.deepEqual(out.actions[1].allowed,['approve','reject']);
  assert.equal(out.actions.find(a=>a.id==='T3').days,null);
  assert.equal(out.forecast.byDay[0].date,'2028-02-29');
  assert.deepEqual(out.forecast.byDay.map(x=>x.count),[1,0,0,0,0,0,1]);
  assert.equal(out.forecast.next7,2);
  assert.equal(out.forecast.exposed,4);
  assert.doesNotMatch(JSON.stringify(out),/PRIVATE/);
});

test('staff receives only its queue, scoped totals, no admin permissions or citizen text',()=>{
  const data = load([
    row('T1','2028-02-27',{title:'PRIVATE',related:['complaints|C1'],owner:'me',allowed:['start','approve','assign']}),
    row('T2','2028-02-27',{unit:'U02',title:'PRIVATE'}),
    row('T3','2028-03-04',{unit:'U02',reviewer:'me',allowed:['review','return']}),
    row('C1','',{unit:'U02',k:'complaints',title:'PRIVATE',allowed:['approve']})
  ],'expert');
  const out = project(data);
  assert.equal(out.role,'staff');
  assert.equal(out.totals.open,3);
  assert.equal(out.totals.approvals,0);
  assert.deepEqual(out.workload,[]);
  assert.deepEqual(out.actions.find(a=>a.id==='T1').allowed,['start']);
  assert.deepEqual(out.actions.find(a=>a.id==='T3').allowed,['review','return']);
  assert.doesNotMatch(JSON.stringify(out),/PRIVATE|T2|user1|approve|assign"/);
  data.account.role='department';
  delete data.executive;
  const limited = project(data);
  assert.equal(limited.totals.open,1);
  assert.deepEqual(limited.actions[0].allowed,[]);
  assert.equal(limited.riskProjects,null);
  assert.equal(limited.coverage.reported,null);
});

test('mayor uses only latest city snapshot without summing overlapping periods or returning private text',()=>{
  const stats = Array.from({length:7},(_,i)=>['PRIVATE',i,i+2]);
  const source = {id:'R1',state:'verified',from:'2028-02-01',to:'2028-02-15',unit:'',project:'',
    snapshot:{stats,pending:11,overdue:3,overdueLetters:'PRIVATE',procurement:-1,details:[['PRIVATE']],summary:'PRIVATE'}};
  const data = {...load([row('PRIVATE','2028-01-31')],'leadership'),districtBoard,
    approved:[source,source,{...source,id:'R2',state:'archived'},
      {...source,id:'R3',unit:'U02',to:'2028-02-18',snapshot:{pending:888}},
      {...source,id:'R4',state:'draft',to:'2028-02-25'}, {...source,id:'R5',snapshot:null}]};
  const out = project(data);
  assert.equal(out.role,'mayor');
  assert.equal(out.spatial,undefined);
  assert.deepEqual(out.districts,[]);
  assert.equal(out.totals,null);
  assert.equal(out.coverage,null);
  assert.deepEqual(out.actions,[]);
  assert.equal(out.approved.total,3);
  assert.equal(out.approved.latest,'2028-02-18');
  assert.equal(out.approved.periods[1].count,2);
  const snapshot = out.approved.snapshot;
  assert.equal(snapshot.scope,'city');
  assert.equal(snapshot.pending,11);
  assert.equal(snapshot.overdue,3);
  assert.equal(snapshot.overdueLetters,null);
  assert.equal(snapshot.procurement,null);
  assert.deepEqual(snapshot.stats[0],{kind:'letters',current:0,previous:2,change:-2});
  assert.doesNotMatch(JSON.stringify(out),/PRIVATE|R1|888|U02/);
  data.approved=[data.approved[3]];
  assert.equal(project(data).approved.snapshot.scope,'filtered');
  delete data.approved;
  assert.equal(project(data).approved.snapshot,null);
});

test('invalid context fails closed and missing authorized measurements stay unknown',()=>{
  assert.throws(()=>project({}),/UNITY_ACCESS/);
  assert.throws(()=>project(load([],'other')),/UNITY_ACCESS/);
  assert.throws(()=>project({...load([],'expert'),admin:true}),/UNITY_ACCESS/);
  assert.throws(()=>project({...load([]),admin:false}),/UNITY_ACCESS/);
  assert.throws(()=>project({...load([]),today:'2028-02-31'}),/UNITY_DATE/);
  const out = project({...load([]),districtBoard:{...districtBoard,ready:false}});
  assert.equal(out.coverage.verified,null);
  assert.equal(out.totals.open,0);
  assert.equal(out.forecast.exposed,0);
});

test('bounded queue does not truncate aggregate counts',()=>{
  const data = load(Array.from({length:10000},(_,i)=>row('R'+i,'2028-02-29',{districts:['N05']})));
  data.records.push(row('urgent','2028-02-27'));
  data.records.push(row('outside-queue','2028-04-01',{districts:['N12']}));
  const out=project(data);
  assert.equal(out.actions.length,24);
  assert.equal(out.actions[0].id,'urgent');
  assert.equal(out.districts[4].open,10000);
  assert.equal(out.forecast.exposed,10001);
  assert.equal(out.actions.some(a=>a.id==='outside-queue'),false);
  assert.deepEqual(out.districts[11].focusBy.open,{kind:'tasks',id:'outside-queue'});
  assert.equal(out.spatial.open,10002);
  assert.ok(JSON.stringify(out).length<175000);
});

test('spatial anomalies use dated cases, distinguish stale assignments and link the top case per layer',()=>{
  const shared = row('P1','2028-02-27',{k:'projects',districts:['N01','N12','N01','N99']});
  const rows = [
    shared,shared,
    row('ordinary','2028-02-20',{districts:['N01']}),
    row('stale','2028-02-26',{phase:'changed',districts:['N12']}),
    row('no-plan','',{owner:'',districts:['N12']}),
    row('today','2028-02-28',{districts:['N01']}),
    row('C1','2028-03-06',{k:'complaints',districts:['N01'],title:'PRIVATE'}),
    row('unknown','2028-02-30',{districts:['N02']}),
    row('unlocated','2028-03-07',{districts:['N13']}),
    row('closed','2028-01-01',{state:'closed',districts:['N01']})
  ];
  const data = load(rows), before = structuredClone(data);
  const {spatial:s,districts,actions,coverage} = project(data);
  assert.deepEqual(data,before);
  assert.equal(s.open,8);
  assert.equal(s.overdue,3);
  assert.equal(s.overduePct,50);
  assert.equal(s.maxDaysOverdue,8);
  assert.equal(s.critical,2);
  assert.equal(s.changed,1);
  assert.equal(s.missingPlan,1);
  assert.equal(coverage.located,7);
  assert.deepEqual(s.focus,{kind:'tasks',id:'stale'});
  assert.equal(s.focusBy.missingPlan.id,'no-plan');
  assert.deepEqual(actions.slice(0,3).map(a=>a.id),['stale','P1','ordinary']);
  assert.deepEqual(actions[1].districts,['N01','N12']);
  assert.equal(actions[1].risky,true);
  assert.equal(actions[1].critical,true);
  const first=districts[0], last=districts[11];
  assert.equal(first.open,4);
  assert.equal(first.today,1);
  assert.equal(first.soon,1);
  assert.equal(first.critical,1);
  assert.equal(first.maxDaysOverdue,8);
  assert.equal(first.riskProjects,1);
  assert.equal(first.focusBy.today.id,'today');
  assert.deepEqual(first.focusBy.complaints,{kind:'complaints',id:'C1'});
  assert.deepEqual(first.focusBy.critical,{kind:'projects',id:'P1'});
  assert.equal(last.open,3);
  assert.equal(last.unassigned,2);
  assert.equal(last.undated,1);
  assert.equal(last.overduePct,100);
  assert.equal(last.maxDaysOverdue,2);
  assert.equal(last.focusBy.changed.id,'stale');
  assert.equal(last.focusBy.riskProjects.id,'P1');
  assert.equal(last.focusBy.today,undefined);
  assert.equal(districts[1].overduePct,null);
  assert.equal(districts[1].maxDaysOverdue,null);
  assert.doesNotMatch(JSON.stringify({s,districts,actions}),/PRIVATE|N99/);
});

test('missing risk data, malformed coverage and restricted staff cases cannot create map drill-downs',()=>{
  const data = load([
    row('PRIVATE','2028-01-01',{unit:'U02',owner:'',districts:['N01']}),
    row('P1','2028-02-28',{k:'projects',districts:['N02']})
  ],'department');
  delete data.executive;
  data.districtBoard=structuredClone(districtBoard);
  data.districtBoard.rows[11].key='13';
  const {spatial,districts,coverage}=project(data);
  assert.equal(coverage.reported,null);
  assert.equal(coverage.verified,null);
  assert.equal(spatial.riskProjects,null);
  assert.equal(spatial.open,1);
  assert.equal(spatial.critical,0);
  assert.equal(districts[0].focus,null);
  assert.deepEqual(districts[0].focusBy,{});
  assert.equal(districts[1].riskProjects,null);
  assert.equal(districts[1].maxDaysOverdue,0);
  assert.equal(districts[1].overduePct,0);
  assert.doesNotMatch(JSON.stringify({spatial,districts}),/PRIVATE/);
});
