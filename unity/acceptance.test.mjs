import {test} from 'node:test';
import assert from 'node:assert/strict';
import {read,runtime,dir} from './runtime.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
import {randomUUID} from 'node:crypto';
const visit=(id,project,date,measured)=>({id,unit:'U',state:'open',project,date,name:id,snapshot:{entry:{measureItem:'width',measureUnit:'m',measured}}});
test('combined runtime, calendars, serial QR, geometry and module scripts',()=>{
 const c=runtime();
 assert.equal(c.MZCAL_selfTest().tested,3);
 const a=c.fieldFormQr_('FORM-1405-001');assert.ok(a.length>20);assert.deepEqual(a,c.fieldFormQr_('FORM-1405-001'));
 assert.equal(c.unGeo_({type:'Point',coordinates:[181,0]}),null);
 assert.ok(c.unGeo_({type:'Point',coordinates:[67,36]}));
 for(const f of ['AsiRouter','AsiModule','Asifa','Asips','Asien','UnifiedCenter','Workflow','TaskCenter','OrganizationChart']){
   for(const [,s] of read(f+'.html').matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)){if(s.trim().startsWith('{"type":"FeatureCollection"'))JSON.parse(s);else new vm.Script(s,{filename:f})}
 }
 for(const module of ['center','tasks','workflow','organization','section05'])assert.ok(c.asiModule(module).html.includes('ASIContext'));
 assert.throws(()=>c.asiModule('constructor'));
 assert.equal(new Set(fs.readdirSync(dir).map(f=>f.split('.')[0].toLowerCase())).size,fs.readdirSync(dir).length);
});
test('32 project IDs and future projects, draft separation, exact evidence and comparable visits',()=>{
 const c=runtime(),{db}=c.ctx;
 for(let i=1;i<=33;i++)db.projects.push({id:'P'+i,unit:'U',name:'same',state:i>17&&i<=32?'draft':'open',createdBy:'A'});
 Object.assign(db.projects[0],{planned:60,reported:55,verified:50,budget:100,due:'2026-12-01',extended:'2026-12-19',snapshot:{metrics:{spent:0},entry:{paid:20}}});
 db.contracts.push({id:'C',project:'P1',amount:80},{id:'D',project:'P2',amount:900});
 db.inspections.push(visit('V','P1','2026-12-10',0),visit('W','P1','2026-12-13',4),visit('Z','P2','2026-12-14',5));
 db.findings.push({id:'F',inspection:'V'},{id:'bad',inspection:'V',snapshot:{entry:{project:'P2'}}});
 db.tasks.push({id:'T',sourceKind:'findings',sourceId:'F',due:'2026-12-01'});
 db.files.push({id:'mine',kind:'inspections',record:'V',driveId:'hidden'},{id:'other',kind:'inspections',record:'Z',driveId:'hidden'});
 const before=JSON.stringify(db);
 for(const p of db.projects)assert.equal(c.unifiedCenterDossier('projects',p.id).intelligence.id,p.id);
 const x=c.unityPortfolio_(c.ctx,'P1')[0];
 assert.deepEqual([x.delta,x.gap,x.delay,x.balance,x.remaining,x.overdue],[4,5,2,60,100,1]);
 assert.deepEqual(Array.from(x.links,l=>l.id),['W','V','C','F','T']);
 assert.ok(!JSON.stringify(x).includes('hidden'));assert.equal(x.links[1].files[0].id,'mine');
 assert.equal(c.unityPortfolio_(c.ctx,'P2')[0].balance,null);
 assert.equal(c.unityExecutive_(c.ctx).drafts.length,15);
 assert.equal(JSON.stringify(db),before);
 c.ctx.user=db.users[1];assert.throws(()=>c.unifiedCenterDossier('projects','P18'));
 db.inspections[0].snapshot.entry.measureUnit='km';assert.equal(c.unityPortfolio_(c.ctx,'P1')[0].delta,null);
 assert.equal(c.projectOf_(db,'findings',db.findings[1]),'');
});
test('new inspection, idempotent retry, change rejection, manager review and audit',()=>{
 const c=runtime(),{db,user}=c.ctx,staff=db.users[1];
 const command={kind:'inspections',action:'save',intent:'open',nonce:randomUUID(),data:{
  name:'Visit',unit:'U',owner:'X',purpose:'Review',date:'2026-12-20',location:'Road',checklist:'Width',observations:'Checked',measureItem:'Width',measured:'0',measureUnit:'m'}};
 const save=(u,q)=>c.mutation_(c.env,db,u,q);
 const {row}=save(staff,command);
 assert.equal(row.measured,0);assert.ok(row.serial);
 assert.ok(save(staff,command).replayed);assert.equal(db.inspections.length,1);
 assert.throws(()=>save(staff,{...command,data:{...command.data,name:'new'}}));
 const edit={...command,id:row.id,rev:row.rev,nonce:randomUUID(),intent:'submit',forceReview:true};
 assert.throws(()=>save(staff,edit));
 assert.throws(()=>save(user,edit),e=>e.code==='proof');
 db.files.push({id:'f',record:row.id,kind:'inspections'});
 const next=save(user,edit).row;assert.equal(next.state,'review');assert.equal(next.serial,row.serial);
 assert.equal(db.audit.at(-1).detail.previous.date,row.date);
 assert.throws(()=>save(staff,{...edit,action:'approve',nonce:randomUUID()}));
});
test('role gates, distinct experts and manager approval sequence',()=>{
 const c=runtime(),{user,db}=c.ctx,[,x,y]=db.users;
 assert.throws(()=>c.actor_(db,'absent@example.invalid'));
 assert.throws(()=>c.mazarVerifiedStaffCall('x','unitySchedule',[]));
 assert.throws(()=>c.mazarVerifiedStaffCall('x','unifiedCenterUpdate',[]));
 assert.throws(()=>c.mazarOrgManager_({user:x}));
 const state={owner:x.id,reviewer:y.id};
 for(const [phase,actor,action] of [['assigned',x,'start'],['executing',x,'submit'],['submitted',y,'review'],['reviewed',user,'approve'],['approved',x,'follow'],['followed',user,'finish']]){
   assert.ok(c.unAllowed_(actor,{...state,phase},false).includes(action));
   for(const other of [user,x,y].filter(u=>u!==actor))assert.ok(!c.unAllowed_(other,{...state,phase},false).includes(action));
 }
 assert.equal(c.ucCanRead_({...c.ctx,user:{role:'leadership'}},'reports',{state:'open'}),false);
});
test('source preview, atomic append, unchanged replay, duplicate, drift and removal',()=>{
 const c=runtime(),ctx=c.ctx,rows=[['Key','Value'],['k1','zero'],['k2','=text']];
 const input={code:'U01',tab:'Tab',unit:'U',header:1,keyColumn:1};
 c.unitySourceManifest_=()=>[{code:'U01',sheetId:'src',name:'Source',unit:'U'}];
 c.SpreadsheetApp={openById:()=>({getSheetByName:()=>({getLastRow:()=>rows.length,getLastColumn:()=>2,
  getRange:(r,k,h,w)=>({getDisplayValues:()=>rows.slice(r-1,r-1+h).map(row=>row.slice(k-1,k-1+w))})})})};
 assert.equal(c.unityImportPreview(input).canCommit,false);
 c.props.set('UNITY_STAGE_BOOK','isolated');c.props.set('UNITY_IMPORT_ENABLED','yes');
 const p=c.unityImportPreview(input);assert.ok(p.canCommit);assert.ok(!p.mapping.sheetId);
 assert.throws(()=>c.unityImportCommit({...input,token:'stale'}));
 assert.equal(c.unityImportCommit({...input,token:p.token}).created.length,2);
 assert.equal(c.batches.length,1);assert.equal(ctx.db.receipts.length,2);assert.equal(ctx.db.receipts[1].snapshot.departmentSource.verified,false);
 assert.equal(c.unityImportCommit({...input,token:p.token}).skipped.length,2);assert.equal(c.batches.length,1);
 rows[1][1]='edit';assert.equal(c.unityImportPreview(input).canCommit,false);
 rows[2][0]='k1';assert.throws(()=>c.unityImportPreview(input));
 rows.pop();assert.equal(c.unityImportPreview(input).missing,1);
});
test('Sentinel provenance, discrepancy, quarantine and signed human decision',()=>{
 const c=runtime(),ctx=c.ctx,feed={id:'AG',url:'https://example.org/source',verifiedOn:'2026-11-01'};
 ctx.db.projects.push({id:'P',verified:40});
 const item={id:'1',project:'P',date:'2026-12-18',category:'milestone',title:'work',progress:60};
 const obs=c.unityObservation_(ctx,feed,item);assert.equal(obs.progressGap,20);assert.equal(obs.retrieved,ctx.at);
 ctx.secret=randomUUID();ctx.events.push({kind:'feed',op:'observations',items:[obs],record:'AG',at:ctx.at});
 assert.equal(c.unityMonitor().items[0].verification,'pending');
 assert.throws(()=>c.unityVerifyObservation({key:obs.key,decision:'confirmed',note:''}));
 assert.ok(c.unityVerifyObservation({key:obs.key,decision:'confirmed',note:'Reference reviewed'}).committed);
 assert.equal(ctx.db.findings.length,0);assert.equal(c.batches.length,1);
 c.props.set('UNITY_PUBLIC_FEEDS',JSON.stringify([{...feed,url:'http://localhost'}]));assert.throws(()=>c.unityFeeds_(ctx));
});
test('district versions, 824 numeric gaps, verified statements and zero values',()=>{
 const c=runtime(),{db}=c.ctx;
 assert.equal(c.unityDistrictNumber_('۰'),0);assert.equal(c.unityDistrictNumber_(' '),null);
 const v={District_Key:'1',Version:1};assert.throws(()=>c.unityDistrictLatest_([v,v]));
 db.receipts.push(...[0,5].map((collected,i)=>({id:'R'+i,unit:'U',state:'verified',snapshot:{entry:{collected,periodStart:'2026-0'+(i+1)+'-01',periodEnd:'2026-0'+(i+1)+'-28'}}})));
 const m=c.unityStatements_(c.ctx,'U')[0].metrics.find(m=>m.value===5);assert.equal(m.delta,5);
});
test('backup validation, corrupt copy and duplicate identity rejection',()=>{
 const c=runtime(),tables=c.ctx.db;
 const restore=()=>{const payload=JSON.stringify({mode:'demo',version:c.version,tables,copies:{}});return c.validateBackup_({payload,sha256:c.digest_(payload)},'demo')};
 assert.deepEqual(structuredClone(restore().tables.users),tables.users);assert.throws(()=>c.validateBackup_({payload:'bad',sha256:'wrong'},'demo'));
 tables.users.push(tables.users[0]);assert.throws(restore);
});
test('official dispatch, response, field evidence, corrective task, approval and linked report',()=>{
 const c=runtime(),{db,user}=c.ctx,env={...c.env,upload:()=>({name:'proof',driveId:'private',size:1})};
 const send=q=>c.mutation_(env,db,user,{nonce:randomUUID(),...q}).row;
 const create=(kind,data,review=true)=>send({action:'save',kind,intent:review?'submit':'open',forceReview:review,
   data:{unit:'U',...data},files:['letters','receipts','inspections','findings'].includes(kind)?[{}]:[]});
 const approve=(kind,r)=>send({action:'approve',kind,id:r.id,rev:r.rev});
 const date='2026-12-15',due='2026-12-30',owner='X';
 const letter=approve('letters',create('letters',{direction:'outgoing',number:'L1',issue:date,date,other:'Unit',subject:'Review',needsAction:'yes',owner,due,priority:'normal',details:'Return'}));
 const request=create('requests',{letter:letter.id,name:'Return',owner,due},false);
 const dispatch={id:letter.id,rev:letter.rev,date,method:'paper'};
 c.recordDispatch_(db,user,dispatch,{...env,commit:batch=>batch.forEach(({kind,row})=>{
   if(kind==='audit')db.audit.push(row);else Object.assign(db[kind].find(r=>r.id===row.id),row);
 })});
 assert.ok(c.recordDispatch_(db,user,dispatch,env).replayed);
 const receipt=approve('receipts',create('receipts',{request:request.id,name:'Return',number:'R1',date,complete:'full'}));
 const inspection=approve('inspections',create('inspections',{sourceReceipt:receipt.id,name:'Visit',owner,purpose:'Review',date,location:'Road',checklist:'Width',observations:'Checked'}));
 const finding=approve('findings',create('findings',{inspection:inspection.id,name:'Width',owner,priority:'urgent',standard:'Spec',observation:'Review',recommendation:'Check',action:'Correct',due}));
 const task=db.tasks.find(t=>t.sourceId===finding.id);
 assert.ok(task);assert.equal(task.owner,owner);
 send({kind:'checks',action:'save',intent:'open',files:[{}],data:{task:task.id,date,method:'visit',summary:'Checked',stage:'review'}});
 approve('tasks',db.tasks.find(t=>t.id===task.id));
 const report=approve('reports',create('reports',{caseLetter:letter.id,period:'week',name:'Weekly',from:date,to:env.today,summary:'Checked'}));
 assert.ok(report.snapshot.stats.length);
 const result=c.unityCase_(c.ctx,letter);
 assert.equal(new Set(result.links.map(r=>r.kind)).size,8);assert.ok(result.history.some(h=>h.action==='dispatchConfirmed'));
 assert.ok(result.history.some(h=>h.kind==='reports'&&h.action==='approve'));
});
