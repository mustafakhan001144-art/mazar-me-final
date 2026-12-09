import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../server/MazarGeoMaps.gs',import.meta.url),'utf8');
const core=fs.readFileSync(new URL('../UnifiedCenter.html',import.meta.url),'utf8');
const day='2026-12-02';
const unit=(id,name,type,parent='')=>({id,name,type,parent,state:'open'});
const reg=[unit('ROOT','شاروالی','directorate'),...Array.from({length:12},(_,i)=>unit('D'+(i+1),'ناحیه '+(i+1),'district','ROOT'))];
const hdr=['Position_ID','Reports_To_ID','Unit_ID','Position_Title','Status','Incumbent_Name'];
const hr=[
 hdr,['P','','ROOT','رئیس','filled','نام آزمایشی'],['P1','P','D1','مدیر اول','vacant',''],
 ['ORPH','BAD','D2','بدون آمر','filled',''],['SELF','SELF','D2','حلقه','filled',''],
 ['DUP','P','D2','نسخه اول','filled',''],['DUP','P','D2','نسخه دوم','filled',''],
 ['BADUNIT','P','MISSING','نامعتبر','vacant',''],['CHILD','DUP','D1','وابسته به تکراری','filled','']
];
function fixture(role='admin', hrRows=hr){
 let reads=0;
 const ctx={config:{book:'fixture'},db:{
  units:reg,
  projects:[
   {id:'p1',name:'بهسازی سرک',phase:'active',district:'D1',state:'open',planned:80,reported:75,verified:55,budget:2000,snapshot:{metrics:{spent:1000}},due:'2026-11-15',extended:'2026-12-10'},
   {id:'p2',name:'پاک‌کاری کانال',phase:'active',districts:['D1','D2'],state:'open',budget:5000,due:'2026-11-01'},
   {id:'p3',name:'Hidden',phase:'active',state:'draft',budget:1,snapshot:{metrics:{spent:1}}},
   {id:'p4',name:'Done',phase:'done',state:'open',planned:100,verified:100},
   {id:'p5',name:'restricted',phase:'active',state:'open',denied:true},
   {id:'p6',name:'Cancelled',state:'cancelled',phase:'active'}
  ],
  inspections:[
    {id:'v0',state:'open',project:'p1',date:'2026-10-25'},
    {id:'v1',state:'open',project:'p1',date:day},
    {id:'v2',state:'verified',project:'p1',date:'2026-11-03'},
    {id:'v3',state:'open',project:'p2',date:'2026-11-15'},
    {id:'v4',state:'draft',project:'p2',date:'2026-11-15'},
    {id:'v5',state:'open',project:'p1',date:'2026-02-31'},
    {id:'v6',state:'open',project:'p1',date:'2026-12-03'}
  ],
  findings:[
    {id:'f1',state:'verified',closed:'2026-11-30T00:00:00Z'},
    {id:'f2',state:'open',inspection:'v1'},
    {id:'f3',state:'verified'}, {id:'f4',state:'draft',inspection:'v1'},
    {id:'f5',state:'verified',closed:'2026-12-02T20:00:00Z'}
  ],
  decisions:[{id:'d1',state:'open',due:'2026-11-10'}],
  requests:[{id:'r1',state:'open',due:'2026-11-01',workflow:'waiting'},{id:'r2',state:'open',due:'2026-11-01',workflow:'verified'},
    {id:'r3',state:'open',due:'2026-11-01',workflow:'dispatchPending'}],
  activities:[
    {id:'a1',state:'open',actual:'2026-11-08',due:'2026-11-07'},
    {id:'a2',state:'verified',actual:'2026-11-05',due:'2026-11-06'},
    {id:'a3',state:'open',due:'2026-11-10'},
    {id:'a4',state:'open',actual:'2026-11-09',due:'2026-12-09'}
  ]
 },user:{role},now:{today:day}};
 const env=vm.createContext({ZONE_:'Asia/Kabul',Utilities:{formatDate:d=>new Date(Number(d)+16200000).toISOString().slice(0,10)},ucCanRead_:(_c,_k,r)=>!r.denied,projectDistrictIds_:p=>p.districts||[p.district].filter(Boolean),
   entryValue_:(_k,r,field)=>r[field],requestState_:(_d,r)=>r.workflow,
   effectiveDue_:(_k,r)=>r.extended||r.due,
   SpreadsheetApp:{openById:id=>{assert.equal(id,'fixture');reads++;return {getSheetByName:n=>{
     assert.equal(n,'HR_Org_Positions');return hrRows?{getLastRow:()=>hrRows.length,getRange:()=>({getDisplayValues:()=>hrRows})}:null;
   }};}}
 });
 vm.runInContext(source,env);
 return {result:()=>JSON.parse(JSON.stringify(env.mzExecutiveAnalytics_(ctx))),ctx,reads:()=>reads};
}
test('period windows, district attribution, denominators, extensions and finance coverage',()=>{
 const out=fixture().result(), p=out.byPeriod[0];
 assert.equal(p.start,'2026-11-03');
 assert.deepEqual([p.visits,p.previousVisits,p.activeInspected,out.active],[3,1,2,2]);
 assert.equal(p.windows.reduce((t,w)=>t+w.visits,0),3);
 assert.equal(p.windows.at(-1).to,day);
 assert.deepEqual([p.dueActivities,p.actualActivities,p.onTimeActivities],[3,2,1]);
 assert.equal(p.closedFindings,1);
 assert.equal(p.districts.length,12);
 assert.deepEqual(p.districts.slice(0,2).map(d=>[d.visits,d.findings]),[[2,1],[0,0]]);
 assert.equal(out.undatedVisits,1);
 assert.equal(out.lateProjects,1);
 assert.equal(out.progressCoverage,1);
 assert.equal(out.openRequests,1);
 assert.equal(out.overdueRequests,1);
 assert.equal(out.risks.find(r=>r.id==='p1').gap,25);
 assert.equal(out.risks.find(r=>r.id==='p1').late,false);
 assert.equal(out.risks.find(r=>r.id==='p2').verified,null);
 assert.ok(!('budget' in out.risks[0]));
 assert.deepEqual(out.finance,{covered:1,total:3,budget:2000,spent:1000});
});
test('HR validates reporting links and personal fields never reach other roles',()=>{
 const admin=fixture(), lead=fixture('leadership'), expert=fixture('expert'), dept=fixture('department');
 const out=admin.result();
 assert.equal(out.org.source,'hr');assert.equal(out.org.status,'ready');assert.equal(out.org.excluded,6);
 assert.ok(out.org.nodes.some(r=>r.id==='P1'&&r.parent==='P'&&r.status==='vacant'));
 assert.ok(out.org.nodes.some(r=>r.name==='نام آزمایشی'));assert.equal(admin.reads(),1);
 for(const f of [lead,expert]){
   const x=f.result();
   assert.equal(x.org.source,'units');assert.equal(x.finance,null);
   assert.ok(x.org.nodes.some(r=>r.id==='D1'&&r.parent==='ROOT'));
   assert.ok(!JSON.stringify(x).includes('نام آزمایشی'));assert.equal(f.reads(),0);
 }
 assert.equal(dept.result(),null);assert.equal(dept.reads(),0);
 const waiting=fixture('admin',null).result();
 assert.equal(waiting.org.source,'units');assert.equal(waiting.org.status,'waiting');
 assert.equal(fixture('admin',[['wrong'],hr[1]]).result().org.status,'headers');
});
test('operational dashboard uses the analytics and mirrored UI supports filters and project dossier links',()=>{
 assert.match(source,/executive=mzExecutiveAnalytics_\(reportingCtx\)/);
 assert.match(core,/d\.executive\?executiveIntelligence\(d\.executive\)/);
 assert.match(core,/openDossier\('projects',r.id\)/);
 assert.equal(core,fs.readFileSync(new URL('../client/UnifiedCenter.html',import.meta.url),'utf8'));
});
test('follow-up drilldowns retain linked overdue findings and distinct same-title dossiers',()=>{
 const context=vm.createContext({ucCanRead_:(_ctx,_kind,row)=>!row.denied});
 vm.runInContext(source,context);
 vm.runInContext('mzGISMapData_=()=>({})',context);
 const due='2026-12-01', today='2026-12-02';
 const finding={id:'same-id',state:'open',name:'پیگیری ساحوی',due};
 const task={id:'same-id',state:'open',name:finding.name,due:'2026-12-08',sourceKind:'findings',sourceId:finding.id};
 const overview=context.mzProfessionalOverview_({now:{today},db:{
   findings:[finding,{...finding,id:'other'},{...finding,id:'private',denied:true}],
   tasks:[task]
 }});
 assert.equal(overview.kpis.overdueFindings,2);
 assert.deepEqual(Array.from(overview.overdueList,r=>[r.kind,r.id]),[
   ['findings','same-id'],['findings','other']
 ]);
 assert.deepEqual(Array.from(overview.followUps,r=>[r.kind,r.id]),[
   ['findings','same-id'],['findings','other'],['tasks','same-id']
 ]);
 const start=core.indexOf('  function commandQueueRows(');
 const end=core.indexOf('  function executiveIntelligence(',start);
 const buildQueue=vm.runInNewContext(core.slice(start,end)+'; commandQueueRows');
 const queue=buildQueue([...overview.followUps,overview.followUps[0]],today);
 assert.deepEqual(Array.from(queue,r=>[r.kind,r.id,r.bucket]),[
   ['findings','same-id','overdue'],['findings','other','overdue'],['tasks','same-id','week']
 ]);
});
if(process.env.MZ_EXEC_FIXTURE) fs.writeFileSync(process.env.MZ_EXEC_FIXTURE,JSON.stringify(fixture().result()));
