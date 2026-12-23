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
