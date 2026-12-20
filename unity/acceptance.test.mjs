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
test('numbered form, QR retrieval, print audit, immutable answers and analysis',()=>{
 const c=runtime(),ctx=c.ctx;
 const templates=c.mzStaffValidateTemplates_(c.mzStaffTemplates_());
 const district=templates.find(t=>t.id==='district');
 assert.ok(district.questions.filter(q=>q.type==='reconcile').length>=6);
 const project=templates.find(t=>t.id==='project');
 for(const variant of ['road','canal','building'])assert.ok(project.questions.some(q=>q.variants.includes(variant)));
 const q=project.questions.find(q=>q.type==='measurement'&&q.variants.includes('road'));
 ctx.db.projects.push({id:'P',unit:'U',state:'open',name:'Road',location:'Street'});
 const tables={'Inspection_Forms_Master':[],'Inspection_Answers':[],System_Audit_Log:[]};
 const headers=vm.runInContext('WORKFLOW_HUB_SHEETS_',c);
 c.mzStaffReadContext_=c.mzStaffContext_=()=>ctx;c.workflowHubSettings_=()=>({});
 c.workflowHubRows_=(_,name)=>tables[name]||[];
 ctx.book.getSheetByName=name=>({getSheetId:()=>name});
 c.Sheets.Spreadsheets.batchUpdate=({requests})=>{
   for(const req of requests){
     const write=req.appendCells||req.updateCells,table=write.sheetId||write.start?.sheetId;
     if(!tables[table])continue;
     for(const r of write.rows){
       const index=write.start?write.start.rowIndex-1:tables[table].length;
       const row={_row:index+2};
       headers[table].forEach((h,i)=>row[h]=r.values[i].userEnteredValue?.stringValue||'');
       tables[table][index]=row;
     }
   }
 };
 const input={category:'project',entity:'P',questionIds:[q.id],requestId:randomUUID(),variant:'road'};
 const {serial}=c.mazarStaffPrepare(input);assert.ok(serial.startsWith('FRM-'));
 assert.equal(c.mazarStaffPrepare(input).serial,serial);
 const before=c.mazarStaffForm(serial);assert.ok(before.form.QR_Target.includes(serial));
 c.unityFormOutput(serial,'word');c.unityFormOutput(serial,'print');
 const payload={serial,answers:[{questionId:q.id,planned:2,actual:1,unit:'m',reference:'log'}]};
 c.mazarStaffSubmit(payload);assert.ok(c.mazarStaffSubmit(payload).replayed);
 assert.throws(()=>c.mazarStaffSubmit({...payload,notes:'different'}));
 const after=c.mazarStaffForm(serial);assert.equal(after.answers.length,1);assert.deepEqual(after.qr,before.qr);
 assert.equal(c.unityPortfolio_(ctx,'P')[0].links[0].measurements[0].actual,1);
 assert.equal(tables.System_Audit_Log.filter(r=>r.Action==='formOutput').length,2);
});
test('signed scheduling cursor survives replay and rejects journal mutation',()=>{
 const c=runtime(),ctx=c.ctx,rows=[c.auditFields];
 const replay=()=>c.unJournal_({prefix:ctx.prefix,props:ctx.props,book:{getSheetByName:()=>({getDataRange:()=>({getDisplayValues:()=>rows.map(a=>a.slice())})})}});
 function append(state,op,fields){
   c.unityLog_(state,'sync',op,'job',fields);
   const cells=c.batches.at(-1).requests.at(-1).appendCells.rows[0].values;
   rows.push(cells.map(r=>r.userEnteredValue.stringValue));
 }
 append(ctx,'schedule',{mapping:{code:'U01',tab:'Q'},enabled:true});
 const next=()=>({...replay(),book:ctx.book,at:ctx.at,user:ctx.user,config:ctx.config});
 append(next(),'syncPage',{automatic:true,next:25,total:30});
 assert.equal(c.unityJobs_(replay())[0].offset,25);
 append(next(),'syncError',{automatic:true,error:'conflict'});
 assert.equal(c.unityJobs_(replay())[0].offset,25);
 append(next(),'syncPage',{automatic:true,next:null,total:30});
 assert.equal(c.unityJobs_(replay())[0].completed,ctx.at);
 rows[1][2]='changed';assert.throws(replay);
});
test('all twelve district dossiers and the supplied historical extract',()=>{
 const c=runtime(),ctx=c.ctx;
 c.SpreadsheetApp={openById:()=>ctx.book};c.mzDistrictIntakeSheet_=()=>({});
 c.mzDistrictIntakeRows_=()=>[{District_Key:'02',Version:1,Shops:'5257'}];
 const board=c.unityDistrictData_(ctx);
 assert.equal(board.rows.length,12);assert.equal(board.rows.filter(r=>r.historical).length,9);
 assert.equal(board.rows[1].change.Shops,1);assert.equal(board.rows[0].change.Shops,null);
});
test('isolated restore preserves canonical links and refuses a substituted identity',()=>{
 const c=runtime(),{db}=c.ctx;
 db.projects.push({id:'P',name:'QA'});db.inspections.push(visit('V','P','2026-12-15',2));
 const payload=JSON.stringify({tables:db,version:c.version,mode:'demo',copies:{},sheetNames:Object.keys(db)});
 const envelope=JSON.stringify({payload,sha256:c.digest_(payload)});
 const config={mode:'demo',book:'original',p:{MZ_RESTORE_FILE:'manifest'}};
 let copy;
 c.DriveApp={getFileById:id=>id==='manifest'?{getBlob:()=>({getDataAsString:()=>envelope})}:{moveTo(){}},
   createFolder:()=>({createFolder:()=>({})})};
 c.SpreadsheetApp={openById:()=>({getSheetByName:()=>null})};
 c.time_=()=>c.ctx.now;
 c.newStore_=()=>{copy=Object.fromEntries(Object.keys(db).map(k=>[k,[]]));return {book:'restored'}};
 c.batch_=(store,indexes,rows)=>{assert.equal(store.book,'restored');for(const {kind,row} of rows)copy[kind].push(structuredClone(row))};
 c.readDb_=()=>({db:copy});
 assert.ok(c.restoreCopy_(config,false).reviewOnly);
 assert.equal(copy.inspections[0].project,copy.projects[0].id);assert.equal(c.props.get('MZ_BOOK'),undefined);
 c.readDb_=()=>{copy.projects[0].id='replaced';return {db:copy}};
 assert.throws(()=>c.restoreCopy_(config,false));
});
test('manager controls templates and previously issued forms retain their questions',()=>{
 const c=runtime(),ctx=c.ctx,templates=c.mzStaffTemplates_(),rev=c.digest_(JSON.stringify(templates));
 const issued={Questions_JSON:JSON.stringify({version:1,questions:templates[0].questions})};
 const first=templates[0].questions[0].text;
 c.mzStaffContext_=()=>ctx;c.workflowHubSettings_=()=>({});c.workflowHubRows_=()=>[];
 templates[0].questions[0].text='Revised question';
 const manager=ctx.user;ctx.user=ctx.db.users[1];
 assert.throws(()=>c.mazarStaffSaveTemplates({templates,rev}));ctx.user=manager;
 assert.throws(()=>c.mazarStaffSaveTemplates({templates,rev:'stale'}));
 assert.ok(c.mazarStaffSaveTemplates({templates,rev}).ok);
 assert.equal(c.workflowHubFormTemplate_(issued).questions[0].text,first);
});
test('coverage honors stored expenditure, excludes drafts and distinguishes missing data',()=>{
 const c=runtime(),ctx=c.ctx;ctx.user=ctx.db.users[1];
 ctx.db.projects.push({id:'P',state:'open',budget:100,snapshot:{metrics:{spent:0}}},{id:'Q',state:'draft',budget:80});
 const f=c.unityCoverage_(ctx).finance;
 assert.deepEqual([f.spent,f.budget,f.total,f.rate],[0,100,1,0]);
 delete ctx.db.projects[0].snapshot;
 assert.equal(c.unityCoverage_(ctx).finance.spent,null);
});
test('feed fetch is pinned, deduplicated and leaves the registers unchanged',()=>{
 const c=runtime(),ctx=c.ctx,feed={id:'gov',verifiedOn:'2026-12-01',url:'https://example.org/facts.json'};
 c.props.set('UNITY_PUBLIC_FEEDS',JSON.stringify([feed]));
 const item={id:'a',category:'auction',title:'Announcement',date:ctx.today};
 c.UrlFetchApp={fetch:(url,o)=>{assert.equal(url,feed.url);assert.equal(o.followRedirects,false);
 return {getResponseCode:()=>200,getContent:()=>[1],getContentText:()=>JSON.stringify({items:[item,item]})}}};
 const before=JSON.stringify(ctx.db);
 const result=()=>JSON.parse(c.batches.at(-1).requests.at(-1).appendCells.rows[0].values.at(-1).userEnteredValue.stringValue).event;
 c.unityFetchFeed_(ctx,c.unityFeeds_(ctx)[0]);assert.equal(result().items.length,1);
 ctx.events.push(result());c.unityFetchFeed_(ctx,feed);assert.equal(result().items.length,0);
 assert.equal(JSON.stringify(ctx.db),before);
});


test('supplemental annexes remain unlinked until a signed manager mapping, and duplicate or changed source IDs fail',()=>{
 const c=runtime(),ctx=c.ctx;
 const annex={code:'A33',name:'Supplementary annex',sheetId:'id-example-1234567890-abcdef',verifiedOn:'2026-12-21'};
 c.props.set('UNITY_SUPPLEMENTAL_SOURCES_V1',JSON.stringify([annex]));
 const build=(ids=new Set(),codes=new Set())=>{const rows=[];c.unitySupplementalSources_(ctx,rows,ids,codes);return rows;};
 const initial=build()[0];assert.equal(initial.unit,'');assert.equal(initial.reviewable,true);
 c.unitySourceManifest_=()=>build();
 const preview={code:'A33',tab:'Records',unit:'U',header:1,keyColumn:1};
 assert.equal(c.uiImportMapping_(ctx,preview).linked,false);
 const result=c.unityReviewSource({code:'A33',unit:'U',revision:initial.revision,request:randomUUID()});assert.ok(result.committed);
 // A separate RPC loads the signed event from the persisted journal rather than reusing the pre-commit context.
 const cells=c.batches.at(-1).requests.at(-1).appendCells.rows[0].values;
 const rows=[c.auditFields,cells.map(r=>r.userEnteredValue.stringValue)];
 const journal=c.unJournal_({prefix:ctx.prefix,props:ctx.props,book:{getSheetByName:()=>({getDataRange:()=>({getDisplayValues:()=>rows.map(a=>a.slice())})})}});
 Object.assign(ctx,{byRecord:journal.byRecord,events:journal.events,requests:journal.requests,head:journal.head,secret:journal.secret});
 const next=build()[0];assert.equal(next.unit,'U');assert.notEqual(next.revision,initial.revision);
 assert.equal(c.uiImportMapping_(ctx,preview).linked,true);
 assert.throws(()=>build(new Set([annex.sheetId])));
 c.props.set('UNITY_SUPPLEMENTAL_SOURCES_V1',JSON.stringify([{...annex,sheetId:'different-1234567890-abcdef'}]));assert.throws(()=>build());
 c.props.set('UNITY_SUPPLEMENTAL_SOURCES_V1',JSON.stringify([annex,annex]));assert.throws(()=>build());
 c.props.set('UNITY_SUPPLEMENTAL_SOURCES_V1',JSON.stringify([{...annex,verifiedOn:'2026-12-22'}]));assert.throws(()=>build());
});
