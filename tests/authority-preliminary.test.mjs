import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('../recovery/apps-script-editor/WorkflowHubServer.js',import.meta.url),'utf8');
function runtime(role='manager'){
  const db={Authority_Register:[],Authority_Instructions:[]};
  const user={role,id:'actor',unit:'U1'};
  let backups=0,writes=0;
  const book={};
  const env=vm.createContext({console, check_:(ok,kind,msg)=>{if(!ok)throw Error(kind+': '+msg)},locked_:fn=>fn(),isManager_:u=>u.role==='manager',SpreadsheetApp:{openById:()=>book},DriveApp:{getFileById:()=>({makeCopy:()=>{backups++;return {getId:()=> 'backup'}}}),getFolderById:()=>({})},
    Sheets:{Spreadsheets:{batchUpdate:({requests})=>{writes++;for(const r of requests)if(db[r.name])db[r.name].push(...r.rows)}}},uuid_:()=> 'audit'});
  vm.runInContext(code,env);
  env.workflowHubContext_=()=>({config:{book:'book',backups:'folder'},db:{units:[{id:'U1',active:'yes'}]},user,now:{now:'2026-12-23T12:00:00Z'}});
  env.workflowHubAssertReady_=()=>{};
  env.workflowHubRows_=(_b,n)=>db[n]||[];
  env.workflowHubFormWrite_=(_b,req,name,rows)=>req.push({name,rows});
  return {env,db,counts:()=>[backups,writes]};
}
function sample(){
 const parents=Array.from({length:16},(_,i)=>({id:'MAYOR-FU-1405-20261222-P'+String(i+1).padStart(2,'0'),subject:'parent '+i,unitName:'unknown',hijriDate:'1448/6/—'}));
 const items=Array.from({length:83},(_,i)=>({id:'MAYOR-FU-1405-20261222-I'+String(i+1).padStart(3,'0'),parentId:parents[i%16].id,clause:String(i+1),subject:'subject '+i,unitName:'unknown',originalReference:'نیازمند تطبیق'}));
 return {parents,items};
}
test('preview is read-only, confirmed batch backs up and retries are idempotent',()=>{
 const {env,db,counts}=runtime();const p=sample();
 assert.equal(env.workflowHubImportPreliminary({...p,preview:true}).items,83);
 assert.deepEqual(counts(),[0,0]);
 assert.throws(()=>env.workflowHubImportPreliminary(p),/input/);
 assert.equal(env.workflowHubImportPreliminary({...p,confirm:true}).parents,16);
 assert.deepEqual(counts(),[1,1]);assert.equal(db.Authority_Instructions.length,83);
 assert.equal(db.Authority_Register[0].Issue_Date,undefined);
 assert.equal(db.Authority_Instructions[0].Deadline,undefined);
 assert.equal(db.Authority_Instructions[0].Status,'نیازمند تثبیت');
 assert.equal(env.workflowHubImportPreliminary({...p,confirm:true}).replayed,true);
 assert.deepEqual(counts(),[1,1]);
 p.items[0].subject='different';assert.throws(()=>env.workflowHubImportPreliminary({...p,confirm:true}),/conflict/);
});
test('non-manager, missing foreign key and duplicate ID fail before writes',()=>{
 let x=runtime('expert');assert.throws(()=>x.env.workflowHubImportPreliminary({...sample(),confirm:true}),/access/);assert.deepEqual(x.counts(),[0,0]);
 x=runtime();const p=sample();p.items[0].parentId='missing';
 assert.throws(()=>x.env.workflowHubImportPreliminary({...p,confirm:true}),/required/);
 p.items[0].parentId=p.parents[0].id;p.items[1].id=p.items[0].id;
 assert.throws(()=>x.env.workflowHubImportPreliminary({...p,confirm:true}),/duplicate/);
 assert.deepEqual(x.counts(),[0,0]);
});
test('unmapped preliminary records visible only to manager',()=>{
 const {env}=runtime();const r={Source_Type:'followup',Responsible_Unit:''};
 assert.equal(env.workflowHubAuthorityReadable_({user:{role:'manager'}},r),true);
 assert.equal(env.workflowHubAuthorityReadable_({user:{role:'expert',unit:'U1'}},r),false);
 r.Responsible_Unit='U1';assert.equal(env.workflowHubAuthorityReadable_({user:{role:'expert',unit:'U1'}},r),true);
 assert.equal(env.workflowHubAuthorityReadable_({user:{role:'department',unit:'U1'}},r),false);
});
test('concrete task preserves provisional date and uses the inspection link',()=>{
 const {env}=runtime();let committed=0;
 const db={inspections:[{id:'inspection-id',serial:'INS-1405-0003',unit:'U1'}],tasks:[]};
 env.workflowHubContext_=()=>({config:{book:'book'},db,indexes:{},user:{role:'manager',id:'actor'},now:{now:'2026-12-23'}});
 env.readable_=()=>true;env.mzStaffEnvironment_=()=>({});
 env.mutation_=(_env,_db,_user,input)=>{const row={id:'T1',...input.data};db.tasks.push(row);return {row}};
 env.getRow_=(_db,name,id)=>db[name].find(r=>r.id===id);
 env.batch_=()=>committed++;
 assert.equal(env.workflowHubRegisterConcreteFollowup().id,'T1');
 assert.equal(db.tasks[0].due,'2027-01-02');
 assert.equal(db.tasks[0].snapshot.labDateProvisional,'2027-01-05');
 assert.equal(db.tasks[0].sourceId,'inspection-id');
 assert.equal(env.workflowHubRegisterConcreteFollowup().replayed,true);
 assert.equal(committed,1);
});
test('staff quick action appends history without editing status; rejects altered replay',()=>{
 const {env}=runtime('expert');let writes=[];
 const item={Instruction_ID:'I',Authority_ID:'P',Responsible_Unit:'U1',Status:'نیازمند تثبیت',_row:2};
 const parent={Authority_ID:'P',Source_Type:'followup',Responsible_Unit:'U1'};
 let audit=[];
 env.workflowHubFind_=(_b,name,_col,id)=>name==='Authority_Instructions'?item:name==='Authority_Register'?parent:audit.find(r=>r.Audit_ID===id);
 env.workflowHubRows_=(_b,name)=>name==='System_Audit_Log'?audit:[];
 env.Sheets.Spreadsheets.batchUpdate=({requests})=>{writes.push(...requests);audit.push(...requests.filter(r=>r.name==='System_Audit_Log').flatMap(r=>r.rows));};
 const data={instructionId:'I',requestId:'request-123',type:'در حال پیگیری',note:'note'};
 assert.equal(env.workflowHubPreliminaryAction(data).ok,true);
 assert.equal(writes.length,1);assert.equal(writes[0].name,'System_Audit_Log');assert.equal(item.Status,'نیازمند تثبیت');
 assert.equal(env.workflowHubPreliminaryAction(data).replayed,true);assert.throws(()=>env.workflowHubPreliminaryAction({...data,note:'changed'}),/conflict/);
 assert.equal(env.workflowHubPreliminaryHistory('I').length,1);
});
test('deadline classification rejects missing and impossible dates, respects three/one/day/late',()=>{
 const {env}=runtime();const today='2027-01-02';
 for(const [date,expected] of [['','verify'],['2027-02-30','verify'],['2027-01-05','three'],['2027-01-03','one'],[today,'today'],['2027-01-01','overdue'],['2027-01-06','later']])assert.equal(env.workflowHubDeadlineAlert_(date,today),expected);
});
test('overview separates missing deadlines and hides unmapped items from staff',()=>{
 const {env,db}=runtime('expert');
 env.workflowHubContext_=()=>({config:{book:'book'},db:{units:[{id:'U1',name:'Mapped'}]},user:{role:'expert',id:'actor',unit:'U1'},now:{today:'2027-01-02'}});
 db.Authority_Register.push({Authority_ID:'P',Source_Type:'followup',Responsible_Unit:''});
 db.Authority_Instructions.push({Authority_ID:'P',Instruction_ID:'I1',Responsible_Unit:'U1',Subject:'missing',Status:'نیازمند تثبیت',Deadline:''},{Authority_ID:'P',Instruction_ID:'I2',Responsible_Unit:'U1',Subject:'due',Deadline:'2027-01-03'},{Authority_ID:'P',Instruction_ID:'I3',Responsible_Unit:'U2',Subject:'hidden',Deadline:'2027-01-01'});
 const d=env.workflowHubPreliminaryOverview();
 assert.equal(d.parents,1);assert.equal(d.total,2);assert.equal(d.groups[0].verify,1);
 assert.equal(d.groups[0].overdue,0);assert.equal(d.alerts.length,1);assert.equal(d.alerts[0].id,'I2');assert.equal(d.items.length,2);
});
