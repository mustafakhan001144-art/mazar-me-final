import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const source=readFileSync(new URL('../StaffWorkflow.gs',import.meta.url),'utf8');
function install(role='expert'){
 const forms=[],answers=[],requests=[],audits=[],calls=[];let seq=0;
 const db={units:[{id:'u1',name:'ناحیه 4',type:'district',active:'yes'}],users:[{id:'e1',name:'Expert',unit:'u1',active:'yes'}],projects:[{id:'p1',name:'Road',unit:'u1',location:'Road site',state:'open'}],inspections:[],findings:[],tasks:[],checks:[],commands:[]};
 const ctx={config:{book:'book',mode:'live'},db,indexes:{},user:{id:'e1',role,unit:'u1'},now:{today:'2026-11-28',now:'2026-11-28T12:00:00Z'}};
 const env={console,locked_:fn=>fn(),workflowHubContext_:()=>ctx,workflowHubStaff_:c=>{if(c.user.role==='leadership'||c.user.role==='anonymous')throw Error('access');},workflowHubManager_:c=>{if(c.user.role!=='admin')throw Error('access');},isManager_:u=>u.role==='admin',SpreadsheetApp:{openById:()=>({})},workflowHubAssertReady_:()=>{},workflowHubSettings_:()=>({}),workflowHubText_:(v,n=4000)=>String(v||'').trim().slice(0,n),check_:(v,code,msg)=>{if(!v)throw Object.assign(Error(msg),{code});},ascii_:v=>String(v),parseDate_:v=>{assert.match(v,/^\d{4}-\d\d-\d\d$/);return v;},readable_:()=>true,writable_:()=>true,getRow_:(db,k,id)=>db[k].find(r=>r.id===id),terminal_:r=>['verified','archived'].includes(r.state),taskState_:(db,t)=>t.state,workflowHubRows_:(b,k)=>k==='Inspection_Forms_Master'?forms:k==='Inspection_Answers'?answers:[],workflowHubFind_:(b,k,col,id)=>forms.find(r=>r[col]===id),workflowHubFormSerial_:v=>v.trim().toUpperCase(),workflowHubCanCompleteForm_:(c,f)=>c.user.role==='admin'||f.Assigned_To===c.user.id,workflowHubFormTemplate_:f=>JSON.parse(f.Questions_JSON),workflowHubNextId_:()=>`FRM-${++seq}`,workflowHubSafeInternalUrl_:q=>'https://script.test/exec?'+q,fieldFormQr_:()=>[[1]],digest_:v=>createHash('sha256').update(v).digest('hex'),uuid_:t=>t+'-'+(++seq),workflowHubFormWrite_:(b,rs,k,rows,start)=>rs.push({k,rows,start}),batchRequests_:(c,i,changes)=>[{changes}],Sheets:{Spreadsheets:{batchUpdate:({requests:rs})=>{requests.push(rs);for(const r of rs){if(r.k==='Inspection_Forms_Master'){if(r.start==null)forms.push(...r.rows);else forms[r.start-1]=r.rows[0];forms.forEach((f,i)=>f._row=i+2);}if(r.k==='Inspection_Answers')answers.push(...r.rows);if(r.k==='System_Audit_Log')audits.push(...r.rows);}return {};}}},mutation_:(e,db,u,input)=>{calls.push(input);const k=input.kind,row={id:k+'-'+(++seq),rev:1,state:'open',...input.data,snapshot:{}};db[k].push(row);e.commit([{kind:k,row}]);return {row};},batch_:(config,indexes,changes)=>requests.push([{changes}])};
 vm.createContext(env);vm.runInContext(source,env);return {env,db,forms,answers,requests,calls,ctx};
}
test('five categories, section selection and immutable question order',()=>{
 const {env,forms}=install();assert.equal(env.mzStaffTemplates_().length,5);
 const t=env.mzStaffTemplates_().find(t=>t.id==='services');
 const ids=t.questions.filter(q=>q.section==='کنترول ساختمان‌ها').map(q=>q.id);
 const result=env.mazarStaffPrepare({category:'services',entity:'u1',questionIds:ids,requestId:'request-1234567890',date:'2026-11-28'});
 const saved=JSON.parse(forms[0].Questions_JSON);assert.deepEqual(saved.questions.map(q=>q.id),Array.from(ids));assert.equal(saved.questions.length,3);assert.equal(result.serial,forms[0].Form_Serial);assert.match(forms[0].QR_Target,/staffForm=/);
});
test('prepare retries return the same serial and reject changed request payload',()=>{
 const {env,forms}=install();const input={category:'district',entity:'u1',questionIds:['d-plan'],requestId:'request-1234567890',date:'2026-11-28'};
 const a=env.mazarStaffPrepare(input),b=env.mazarStaffPrepare(input);assert.equal(a.serial,b.serial);assert.equal(forms.length,1);assert.throws(()=>env.mazarStaffPrepare({...input,period:'changed'}));
});
test('automatic scoring excludes NA and retains uncapped planned/actual figures',()=>{
 const {env}=install();const qs=[{id:'a',max:5,type:'yesno',text:'Safety'},{id:'b',max:5,type:'metric',text:'Delivery'},{id:'c',max:5,type:'yesno',text:'Permit'}];
 const r=env.mzStaffAnalyse_(qs,[{questionId:'a',value:0},{questionId:'b',planned:10,actual:5},{questionId:'c',na:true}]);assert.equal(r.percent,25);assert.equal(r.max,10);assert.equal(r.proposals.length,2);assert.ok(r.proposals.every(p=>p.verified===false));
 const over=env.mzStaffAnalyse_([qs[1]],[{questionId:'b',planned:10,actual:15}]);assert.equal(over.percent,100);assert.equal(over.answers[0].answer.actual,15);
});
test('zero denominator, missing answers, duplicates and forged scores fail',()=>{
 const {env}=install();const qs=[{id:'a',max:5,type:'metric'}];
 for(const a of [[],[{questionId:'a',planned:0,actual:1}],[{questionId:'a',planned:'',actual:1}],[{questionId:'x',planned:2,actual:1}]])assert.throws(()=>env.mzStaffAnalyse_(qs,a));
 assert.throws(()=>env.mzStaffAnalyse_([{id:'a',max:5,type:'yesno'}],[{questionId:'a',value:4}]));
 const r=env.mzStaffAnalyse_(qs,[{questionId:'a',na:true}]);assert.equal(r.percent,null);
});
test('one transaction links form, answers, score snapshot and canonical inspection',()=>{
 const {env,db,forms,requests,calls}=install();const f=env.mazarStaffPrepare({category:'district',entity:'u1',questionIds:['d-plan'],requestId:'request-1234567890',date:'2026-11-28'});
 const r=env.mazarStaffSubmit({serial:f.serial,date:'2026-11-28',answers:[{questionId:'d-plan',planned:10,actual:8}]});assert.equal(r.percent,80);assert.equal(requests.length,2);const rs=requests[1];assert.ok(rs.some(r=>r.k==='Inspection_Answers'));assert.ok(rs.some(r=>r.k==='Inspection_Forms_Master'));const staged=rs.find(r=>r.changes).changes[0].row;assert.equal(staged.snapshot.staffForm.percent,80);assert.equal(forms[0].Inspection_Record_ID,db.inspections[0].id);assert.equal(calls[0].intent,'open');
 const replay=env.mazarStaffSubmit({serial:f.serial});assert.equal(replay.replayed,true);assert.equal(calls.length,1);assert.equal(requests.length,2);
});
test('task folding uses source identity, preserving unrelated tasks with identical names',()=>{
 const {env,ctx,db}=install();db.tasks.push({id:'t1',sourceKind:'findings',sourceId:'f1',created:'1',state:'open',name:'same'},{id:'t2',sourceKind:'findings',sourceId:'f1',created:'2',state:'open',name:'same'},{id:'t3',sourceKind:'findings',sourceId:'f2',created:'1',state:'open',name:'same'});assert.deepEqual(Array.from(env.mzStaffTaskRows_(ctx),t=>t.id),['t1','t3']);
});
for(const role of ['expert','department','leadership','anonymous'])test(`manager-only operations denied for ${role}`,()=>{
 const {env,calls}=install(role);assert.throws(()=>env.mazarStaffSaveTemplates([]));assert.throws(()=>env.mazarStaffIssue({}));assert.throws(()=>env.mazarStaffClose({}));assert.equal(calls.length,0);
});
test('follow-up appends canonical history rather than editing the original finding',()=>{
 const {env,db,calls}=install();db.tasks.push({id:'t1',rev:2,state:'open'});env.mazarStaffFollow({id:'t1',rev:2,notes:'work',result:'rechecked',requestId:'request-1234567890'});assert.equal(calls[0].kind,'checks');assert.equal(calls[0].id,undefined);assert.equal(calls[0].data.stage,'progress');assert.throws(()=>env.mazarStaffFollow({id:'t1',rev:1,notes:'stale'}));
});
test('all modified browser scripts and server parse',()=>{
 new vm.Script(source);
 for(const name of ['StaffWorkflow.html','UnifiedCenter.html','Workflow.html']){const html=readFileSync(new URL('../'+name,import.meta.url),'utf8');for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){if(!match[1].includes('<?'))new vm.Script(match[1]);}}
});
