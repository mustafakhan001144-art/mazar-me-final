// Exercise the assembled Apps Script program using only in-memory service adapters.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const dir=process.argv[2];
if(!dir)throw Error('Usage: node scripts/test-runtime.mjs candidate');
const env=vm.createContext({console:{log(){}}});
const files=fs.readdirSync(dir).filter(n=>n.endsWith('.js')).sort();
const owners=new Map();
for(const name of ['Code.js',...files.filter(n=>n!=='Code.js')]){
  const before=new Map(Object.entries(env));
  vm.runInContext(fs.readFileSync(path.join(dir,name),'utf8'),env,{filename:name});
  for(const [id,fn] of Object.entries(env)){
    if(typeof fn==='function' && before.get(id)!==fn){
      const list=owners.get(id)||[];list.push(name);owners.set(id,list);
    }
  }
}
const pub=[...owners].filter(([id])=>!id.endsWith('_')).sort(([a],[b])=>a.localeCompare(b));
console.log(files.length+' compiled server files, '+pub.length+' public function names');
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(Object.fromEntries(pub),null,2));
const users=['admin','expert','department','leadership'].map((role,i)=>({id:'u'+i,email:'user'+i+'@example.com',role,unit:'A',active:'yes'}));
for(const u of users){
  assert.equal(env.actor_({users},u.email,null).id,u.id);
  assert.equal(env.writable_({},u,'projects',{id:'p'}),u.role==='admin');
}
assert.throws(()=>env.actor_({users},'',null));assert.throws(()=>env.actor_({users},'other@example.com',null));
assert.throws(()=>env.actor_({users:[{...users[0],active:'no'}]},users[0].email,null));
console.log('PASS canonical account and saved-record authorization');
const rows=Object.fromEntries(vm.runInContext('Object.keys(COLUMNS_)',env).map(k=>[k,[]]));
rows.users=users;rows.projects=[{id:'p',unit:'A'}];
rows.files=[{id:'file',record:'p',kind:'projects',driveId:'old',size:12,mime:'application/pdf'}];
const supplement=[['Form_Serial','Questions_JSON'],['FRM-1','{"version":1}']];
const hash=s=>createHash('sha256').update(s).digest('hex');
env.digest_=hash;
const wrap=payload=>{const s=JSON.stringify(payload);return {payload:s,sha256:hash(s)};};
const payload={version:4,mode:'demo',tables:rows,copies:{file:'copy'},sheets:{Inspection_Forms_Master:supplement}};
const manifest=wrap(payload);
assert.throws(()=>env.validateBackup_({...manifest,sha256:'bad'},'demo'));
assert.throws(()=>env.validateBackup_(manifest,'live'));
assert.throws(()=>env.validateBackup_(wrap({...payload,copies:{}}),'demo'));
const dest=Object.fromEntries(Object.keys(rows).map(k=>[k,[]]));let restoredSheet;
const folder={createFolder:()=>folder};
const bytes=[37,80,68,70,45,49,46,55,10,97,98,99];
env.DriveApp={createFolder:()=>folder,getFileById:id=>{
  if(id==='manifest')return {getBlob:()=>({getDataAsString:()=>JSON.stringify(manifest)})};
  if(id==='book')return {moveTo(){}};
  if(id==='copy')return {makeCopy:()=>({getId:()=>'restored-copy'})};
  assert.equal(id,'restored-copy');return {getBlob:()=>({getBytes:()=>bytes})};
}};
env.Utilities={base64Encode:b=>Buffer.from(b).toString('base64')};
env.time_=()=>({now:'2026-01-01'});env.newStore_=()=>({book:'book'});
env.batch_=(_store,_index,changes)=>changes.forEach(c=>dest[c.kind].push(c.row));
env.readDb_=()=>({db:dest});
env.SpreadsheetApp={flush(){},openById:()=>({insertSheet:name=>{
  assert.equal(name,'Inspection_Forms_Master');return {getMaxRows:()=>100,getMaxColumns:()=>20,getRange:()=>({getValues:()=>restoredSheet})};
}})};
env.Sheets={Spreadsheets:{Values:{update:({values},book,range,opts)=>{
  assert.equal(book,'book');assert.equal(opts.valueInputOption,'RAW');restoredSheet=values;
}}}};
const restored=env.restoreCopy_({mode:'demo',p:{MZ_RESTORE_FILE:'manifest'}},false);
assert.equal(restored.reviewOnly,true);assert.equal(restored.counts.files,1);
assert.equal(dest.files[0].driveId,'restored-copy');
assert.deepEqual(JSON.parse(JSON.stringify(restoredSheet)),supplement);
console.log('PASS recovery copy, attachment readback, supplemental sheet and manifest rejection');
env.ScriptApp={getProjectTriggers:()=>[]};
env.mazarRequireAdmin_=()=>{throw Error('denied')};
assert.throws(()=>env.mazarDailyOfficeNotices(),/denied/);
assert.throws(()=>env.mazarDailyOfficeNotices({triggerUid:'unknown'}),/denied/);
env.ScriptApp.getProjectTriggers=()=>[{getHandlerFunction:()=>'mazarDailyOfficeNotices',getUniqueId:()=>'installed'}];
env.config_=()=>({mode:'demo'});
assert.ok(env.mazarDailyOfficeNotices({triggerUid:'installed'}).skipped);
console.log('PASS daily handler authorization and suppressed demo delivery');
const url='https://example.com/exec?unified=1&staffForm=FRM-1405-0001';
const qr=env.fieldFormQr_(url);
assert.ok(Array.isArray(qr)&&qr.length>=21);
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify({url,qr}));
console.log('PASS QR matrix generation');

// Use the assembled writers. Replace only storage, identity and clock boundaries.
const db=Object.fromEntries(Object.keys(rows).map(k=>[k,[]]));
db.users=[...users];db.units=[{id:'A',name:'District 4',type:'district',active:'yes'}];
const ctx={config:{book:'demo',mode:'demo'},db,indexes:{},user:users[1],book:{},now:{now:'2026-11-29T01:00:00Z',today:'2026-11-29'}};
let ordinal=0;
const tables={Inspection_Forms_Master:[],Inspection_Answers:[],System_Audit_Log:[],System_Settings:[]};
env.mzStaffReadContext_=()=>ctx;env.mzStaffContext_=()=>ctx;env.locked_=fn=>fn();env.uuid_=tag=>tag+'-'+(++ordinal);
env.workflowHubRows_=(_book,kind)=>tables[kind];
env.workflowHubSettings_=()=>({});
env.workflowHubFind_=(_book,kind,key,id)=>tables[kind].find(row=>row[key]===id);
env.workflowHubNextId_=()=>'FRM-1405-0001';
env.workflowHubSafeInternalUrl_=query=>'https://example.com/exec?'+query;
env.workflowHubFormWrite_=(_book,requests,kind,records,offset)=>requests.push({kind,records,offset});
env.batchRequests_=(_config,_idx,changes)=>[{changes}];
env.batch_=(_config,_idx,changes)=>{for(const {kind,row} of changes){const i=db[kind].findIndex(x=>x.id===row.id);if(i<0)db[kind].push(row);else db[kind][i]=row;}};
env.Sheets={Spreadsheets:{batchUpdate:({requests})=>{
  for(const r of requests){
    if(r.changes){env.batch_(null,null,r.changes);continue;}
    if(r.offset===undefined)tables[r.kind].push(...r.records);
    else tables[r.kind].splice(r.offset-1,r.records.length,...r.records);
    tables[r.kind].forEach((row,i)=>row._row=i+2);
  }
}}};
const issued=env.mazarStaffPrepare({category:'district',entity:'A',questionIds:['d-plan'],requestId:'runtime-test-form-1'});
const answer={serial:issued.serial,answers:[{questionId:'d-plan',planned:10,actual:7,reference:'Work sheet 4'}]};
const result=env.mazarStaffSubmit(answer);
assert.equal(result.percent,70);assert.equal(db.inspections.length,1);assert.equal(tables.Inspection_Answers.length,1);
assert.equal(env.mazarStaffSubmit(answer).replayed,true);
ctx.user=users[0];
const finding=env.mazarStaffIssue({serial:issued.serial,questionId:'d-plan',owner:users[1].id,action:'Review supporting documents',due:'2026-12-03'});
assert.ok(finding.id);assert.equal(db.findings.length,1);
assert.equal(db.tasks.filter(t=>t.sourceId===finding.id).length,1);
assert.equal(env.mazarStaffIssue({serial:issued.serial,questionId:'d-plan'}).replayed,true);
console.log('PASS issue form, submit, analyse, manager instruction, canonical task and retries');
const task=db.tasks.find(t=>t.sourceId===finding.id);
ctx.user=users[1];
const follow={id:task.id,rev:task.rev,notes:'Corrective work inspected',result:'Log checked',requestId:'follow-up-runtime-01',requestClosure:true,files:[{name:'sample.pdf'}]};
env.fileUpload_=()=>({name:'sample.pdf',mime:'application/pdf',size:12,driveId:'fixture'});
env.mazarStaffFollow(follow);
assert.equal(db.checks.length,1);
const close={id:task.id,rev:db.tasks.find(t=>t.id===task.id).rev,note:'Evidence reviewed',requestId:'close-runtime-0001'};
assert.throws(()=>env.mazarStaffClose(close));ctx.user=users[0];
env.mazarStaffClose(close);
assert.equal(db.tasks.find(t=>t.id===task.id).state,'verified');
assert.equal(db.findings[0].state,'verified');
assert.equal(env.mazarStaffForm(issued.serial).followups.length,1);
console.log('PASS append reinspection evidence, manager closure and form history');
tables.Authority_Register=[];tables.Authority_Instructions=[];
env.workflowHubContext_=()=>ctx;env.SpreadsheetApp.openById=()=>ctx.book;env.workflowHubAssertReady_=()=>{};
env.Utilities.getUuid=()=>String(++ordinal).padStart(32,'0');
const command={type:'amir',master:{officialNumber:'100',issueDate:'2026-11-29',unit:'A',subject:'Review',issuer:'Municipality'},items:[{clauseNo:'1',subject:'First inspection',unit:'A',owner:users[1].id,deadline:'2026-12-01'}]};
const authority=env.workflowHubCreateAuthorityBundle(command);
assert.equal(authority.instructions.length,1);assert.ok(authority.instructions[0].taskId);
assert.equal(env.workflowHubCreateAuthorityBundle(command).replayed,true);
assert.equal(db.letters.length,1);assert.equal(tables.Authority_Instructions.length,1);
assert.throws(()=>env.workflowHubCreateAuthorityBundle({...command,master:{...command.master,subject:'Changed'}}));
console.log('PASS single-batch letter, decision, task and instruction registration with replay');
const aux=vm.runInContext('Object.keys(WORKFLOW_HUB_SHEETS_)',env);
aux.forEach(k=>tables[k]??=[]);
env.mazarTriggerInventory_=()=>({counts:{}});
const audit=env.mazarOperationalAudit();
assert.ok(audit.tables>30);
tables.Inspection_Answers.push({Answer_ID:'invalid-fixture',Form_Serial:'missing'});
assert.ok(env.mazarOperationalAudit().issues.some(i=>i.table==='Inspection_Answers'&&i.field==='Form_Serial'&&i.count===1));
ctx.user=users[1];assert.throws(()=>env.mazarOperationalAudit());
console.log('PASS manager integrity audit detects a broken answer link in fixture');

ctx.user=users[0];
env.workflowHubSettings_=()=>Object.fromEntries(tables.System_Settings.map(r=>[r.Setting_Key,r.Setting_Value]));
const previousPolicy=env.mzOfficePolicy_({});
const newPolicy={...previousPolicy,title:'Municipal report',unitThreshold:3,includeRisks:false};
env.mazarSaveOfficePolicy({previous:previousPolicy,policy:newPolicy});
assert.equal(env.mazarMunicipalEvaluationSummary().policy.title,'Municipal report');
assert.throws(()=>env.mazarSaveOfficePolicy({previous:previousPolicy,policy:newPolicy}));
const bank=env.mzStaffCatalogue_(ctx.book);
env.mazarStaffSaveTemplates({rev:hash(JSON.stringify(bank)),templates:bank});
const history=env.mazarTemplateHistory();
assert.equal(history.length,1);
assert.equal(env.mazarTemplateHistory(history[0].id).length,bank.length);
ctx.user=users[1];assert.throws(()=>env.mazarTemplateHistory());assert.throws(()=>env.mazarSaveOfficePolicy({}));
console.log('PASS manager policy editing, stale update rejection and archived question retrieval');

// Evaluation Centre calls the real RPC + canonical mutation, against synthetic rows.
const properties=new Map();
env.mazarRequireAdmin_=vm.runInContext("(function(){const ctx=ucContext_(['users']);check_(isManager_(ctx.user),'access','denied');return ctx;})",env);
env.PropertiesService={getScriptProperties:()=>({
  getProperty:key=>properties.get(key)||null,setProperty:(key,value)=>properties.set(key,value)
})};
env.Utilities.newBlob=source=>({getBytes:()=>Array.from(Buffer.from(source))});
env.config_=()=>ctx.config;
env.time_=()=>ctx.now;
env.readDb_=()=>({db,indexes:{}});
env.ucContext_=()=>ctx;
env.refreshTeamViewSafely_=()=>{};
env.refreshProjectionsSafely_=()=>{};
env.Session={getActiveUser:()=>({getEmail:()=>ctx.user.email})};
const req={source:'A',period:'1405-Q4',due:'3',today:'2026-11-29',items:'Approved plan\nMonthly results',
  formats:['pdf'],note:'Return both reports',nonce:'evaluation-request-0001'};
const initial=db.letters.length;
const saved=env.mazarEvalCreateRequest(req);
assert.equal(saved.due,'2026-12-02');
assert.ok(saved.serial);
const letter=db.letters.find(r=>r.id===saved.id);
assert.equal(letter.state,'draft');
assert.equal(letter.direction,'outgoing');
assert.equal(letter.unit,'A');
assert.equal(letter.due,'2026-12-02');
assert.equal(letter.snapshot.letterFlow.items.length,2);
assert.equal(db.letters.length,initial+1);
assert.equal(env.mazarEvalCreateRequest(req).replayed,true);
assert.equal(db.letters.length,initial+1);
assert.throws(()=>env.mazarEvalCreateRequest({...req,items:'Different request'}),e=>e.code==='conflict');
assert.throws(()=>env.mazarEvalCreateRequest({...req,items:'duplicate\nDUPLICATE',nonce:'duplicate-items-0001'}),e=>e.code==='rule');
assert.throws(()=>env.mazarEvalCreateRequest({...req,source:'not-a-real-unit'}),e=>e.code==='required');
assert.throws(()=>env.mazarEvalCreateRequest({...req,due:'custom',exactDue:'2026-02-30'}),e=>e.code==='date');
assert.throws(()=>env.mazarEvalCreateRequest({...req,due:'custom',exactDue:'2026-11-28'}),e=>e.code==='date');
assert.throws(()=>env.mazarEvalCreateRequest({...req,formats:['invalid']}),e=>e.code==='input');
const exact=env.mazarEvalCreateRequest({...req,nonce:'custom-deadline-0001',due:'custom',exactDue:'2026-12-10'});
assert.equal(db.letters.find(r=>r.id===exact.id).due,'2026-12-10');
const settings=env.mazarEvalSettings();
assert.ok(settings.sources.some(s=>s.id==='ALL-DISTRICTS'));
assert.equal(env.mazarEvalCreateRequest({...req,source:'ALL-DISTRICTS',nonce:'district-group-00001'}).due,'2026-12-02');
ctx.user=users[2];
assert.throws(()=>env.mazarEvalCreateRequest({...req,source:'ALL-DISTRICTS'}),e=>e.code==='required');
ctx.user=users[3];
assert.throws(()=>env.mazarEvalCreateRequest(req),e=>e.code==='access');
ctx.user=users[1];
assert.throws(()=>env.mazarEvalSaveSettings(settings),e=>e.code==='access');
ctx.user=users[0];
assert.throws(()=>env.mazarEvalSaveSettings({...settings,periods:[settings.periods[0],settings.periods[0]]}),e=>e.code==='input');
assert.throws(()=>env.mazarEvalSaveSettings({...settings,dueDays:[{id:'999',name:'Invalid'}]}),e=>e.code==='date');
assert.equal(env.mazarEvalSaveSettings(settings).ok,true);
assert.equal(env.mazarEvalSettings().periods.length,4);
console.log('PASS evaluation drafts with canonical unit, linked document items, deadline, replay, and role checks');

const done=env.unifiedCenterUpdate({kind:'letters',id:letter.id,rev:letter.rev,nonce:'finalize-letter-0001',
  intent:'submit',data:{direction:'outgoing',unit:'A',other:'District 4',subject:letter.subject,
    number:'EXT-4',issue:'2026-11-29',date:'2026-11-29',needsAction:'yes',due:letter.due,details:letter.details},files:[]});
assert.equal(done.row.state,'open');
assert.equal(db.requests.filter(r=>r.letter===letter.id).length,2);
console.log('PASS manager finalizes draft without retyping requested items; both child rows are linked');

const initialState=db.letters.find(r=>r.id===letter.id);
const initialLog=db.audit.length;
assert.throws(()=>env.mazarAdminRemoveRecord({kind:'letters',id:letter.id}),e=>e.code==='state');
assert.equal(db.audit.length,initialLog);
assert.equal(db.letters.find(r=>r.id===letter.id),initialState);
console.log('PASS obsolete remove shortcut fails closed with no record or audit changes');

const dashboardDb={...db,
  tasks:[{id:'task-source',name:'Shared title',state:'open',unit:'A',due:'2026-11-28',sourceKind:'findings',sourceId:'finding-source'},
         {id:'DEMO-TASK',rev:1,name:'نمونه | تمرین',state:'open',unit:'A',due:'2026-11-27'},
         {id:'task-draft',name:'Draft',state:'draft',unit:'A',due:'2026-11-27'}],
  letters:[{id:'ordinary',rev:4,subject:'نمونه | Real maintained record',state:'open',needsAction:'yes',unit:'A',due:'2026-12-01'},
           {id:'DEMO-LETTER',rev:1,subject:'نمونه | تمرین',state:'open',needsAction:'yes',unit:'A',due:'2026-11-25'}],
  findings:[{id:'finding-source',state:'open',name:'Shared title',unit:'A',due:'2026-11-28'},
            {id:'other-finding',state:'open',name:'Shared title',unit:'A',due:'2026-11-28'}],
  projects:[{id:'finished',state:'open',phase:'done',unit:'A',due:'2026-11-01'},
            {id:'progress',state:'open',phase:'progress',unit:'A'}],
  inspections:[{id:'visit-draft',state:'draft',unit:'A'},{id:'visit-done',state:'open',unit:'A'}],
  complaints:[],activities:[],meetings:[],decisions:[],requests:[],receipts:[],violations:[]
};
const overview=env.mzProfessionalOverview_({...ctx,config:{...ctx.config,mode:'live'},db:dashboardDb});
assert.equal(overview.kpis.overdueTasks,1);
assert.equal(overview.kpis.fieldVisits,1);
assert.equal(overview.kpis.activeProjects,1);
assert.equal(overview.sections.projects.overdue,0);
assert.equal(overview.sections.projects.completed,1);
assert.equal(overview.sections.tasks.completed,0);
assert.equal(overview.sections.letters.total,1);
assert.ok(overview.followUps.some(r=>r.id==='ordinary'));
assert.ok(overview.followUps.some(r=>r.id==='other-finding'));
assert.ok(overview.followUps.some(r=>r.id==='task-source'));
assert.ok(!overview.followUps.some(r=>r.id==='finding-source'||r.id.startsWith('DEMO-')));
assert.equal(dashboardDb.letters.length,2);
assert.equal(env.mzProfessionalOverview_({...ctx,config:{...ctx.config,mode:'demo'},db:dashboardDb}).sections.letters.total,2);
console.log('PASS production dashboard hides untouched training examples and resolves actual source links without altering records');

const sampleWork={...dashboardDb,
  units:[{id:'A',name:'مدیریت انجنیری'}],
  users:[{id:'test-officer',name:'کارشناس نمونه',active:'yes'}],
  tasks:[
    {id:'late',name:'اندازه‌گیری دوبارۀ ضخامت سرک',unit:'A',owner:'test-officer',priority:'urgent',state:'open',due:'2026-11-25',sourceKind:'findings',sourceId:'finding-source'},
    {id:'today',name:'بررسی گزارش بازدید',unit:'A',state:'open',due:'2026-11-29'},
    {id:'soon',name:'پیگیری پاسخ مدیریت انجنیری',unit:'A',state:'open',due:'2026-12-03'},
    {id:'next',name:'Far future',state:'open',due:'2026-12-07'},
    {id:'draft',name:'Draft mail row',state:'draft',due:'2026-11-28'},
    {id:'undated-link',name:'Waiting for date',state:'open',sourceKind:'findings',sourceId:'other-finding'}
  ],
  letters:[...dashboardDb.letters,
    {id:'letter-id',subject:'ارسال اسناد <b>محرم</b>',state:'open',needsAction:'yes',unit:'A',due:'2026-11-27'},
    {id:'letter-held',subject:'Letter not dispatched',direction:'outgoing',state:'open',needsAction:'yes',due:'2026-11-28',snapshot:{dispatchRequired:true}}]
};
const daily=env.mazarNoticeDigest_(sampleWork,'2026-11-29');
assert.equal(daily.overdue.length,3);assert.equal(daily.today.length,1);assert.equal(daily.upcoming.length,2);
assert.equal(daily.overdue[0].id,'late');
assert.ok(daily.overdue.some(r=>r.id==='other-finding'));
assert.ok(!daily.overdue.some(r=>['finding-source','letter-held','DEMO-LETTER','draft'].includes(r.id)));
const sampleUrl='https://script.google.com/macros/s/FAKE_DEMO_ONLY/exec';
const mail=env.mazarNoticeMessage_(daily,'2026-11-29',sampleUrl);
assert.ok(mail.htmlBody.includes('dir="rtl"'));
assert.ok(mail.htmlBody.includes('open=letters&amp;id=letter-id'));
assert.ok(mail.htmlBody.includes('&lt;b&gt;محرم&lt;/b&gt;'));
assert.ok(!mail.htmlBody.includes('<b>محرم</b>'));
assert.ok(mail.body.includes('open=tasks&id=late'));
assert.ok(mail.body.includes('مسئول: کارشناس نمونه'));
assert.ok(!env.mazarNoticeMessage_(daily,'2026-11-29','https://invalid.example/exec').htmlBody.includes('href='));
if(process.env.MAZAR_DIGEST_PREVIEW)fs.writeFileSync(process.env.MAZAR_DIGEST_PREVIEW,mail.htmlBody.replace('خلاصۀ روزانۀ پیگیری</h1>','خلاصۀ روزانۀ پیگیری</h1><div>نمونۀ نمایشی با معلومات آزمایشی</div>'));

const deliveries=[],channels=[];
const bookMock={
  getId:()=> 'fixture',
  getSheetByName:()=>({getDataRange:()=>({getValues:()=>[['email','role','active'],['manager@example.com','admin','yes'],['inactive@example.com','admin','no'],['officer@example.com','expert','yes']]})})
};
env.mazarBook_=()=>bookMock;
env.Utilities.formatDate=()=> '2026-11-29';
env.readDb_=()=>({db:sampleWork});
env.ScriptApp.getService=()=>({getUrl:()=>sampleUrl});
env.MailApp={sendEmail:msg=>deliveries.push(msg)};
env.mazarSendWhatsApp_=msg=>channels.push(msg);
assert.equal(env.mazarDeliverDailyNotices_().sent,1);
assert.equal(env.mazarDeliverDailyNotices_().skipped,true);
assert.equal(deliveries.length,1);
assert.equal(deliveries[0].to,'manager@example.com');
assert.equal(deliveries[0].htmlBody,mail.htmlBody);
assert.ok(!channels[0].includes('بررسی گزارش بازدید'));
properties.delete('mazarNoticeDay');
env.MailApp.sendEmail=()=>{throw Error('unknown provider outcome');};
assert.equal(env.mazarDeliverDailyNotices_().needsReview,true);
assert.equal(deliveries.length,1);
console.log('PASS daily digest counts, date groups, role filtering, escaped markup, safe links, and held duplicate sends (mock only)');
