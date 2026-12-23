import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=process.env.V139_CANDIDATE;
if (!src) throw new Error('Private V139 candidate required');
const core=fs.readFileSync(src+'/UnityCore.js','utf8'),router=fs.readFileSync(src+'/AsiRouter.html','utf8');
const p=["Authority_ID","Source_Type","Official_Number","Issue_Date","Received_Date","Issuer","Signer","Subject","Details","Responsible_Unit","Owner","Letter_Record_ID","Letter_Serial","Status","Created_At","Created_By","Updated_At","Updated_By"],i=["Instruction_ID","Authority_ID","Clause_No","Subject","Details","Responsible_Unit","Owner","Deadline","Status","Decision_Record_ID","Decision_Serial","Task_Record_ID","Reply_Reference","Missing_Documents","Corrective_Action","Evidence_Note","Manager_Closure_Note","Created_At","Created_By","Updated_At","Updated_By"];
const make=(header,values)=>header.map(k=>values[k]||'');
function fixture(){
 const tables={Authority_Register:[p,...Array.from({length:45},(_,n)=>make(p,{Authority_ID:'A'+n,Subject:'Letter '+n,Status:'نیازمند تثبیت'}))],Authority_Instructions:[i,...Array.from({length:112},(_,n)=>make(i,{Instruction_ID:'I'+n,Authority_ID:'A'+n%45,Subject:'Follow-up '+n}))]};
 const ctx={admin:true,user:{role:'admin'},book:{getSheetByName:name=>tables[name]?{getDataRange:()=>({getDisplayValues:()=>structuredClone(tables[name])})}:null}};
 const sandbox=vm.createContext({ctx});vm.runInContext(core,sandbox);
 return {tables,ctx,run:()=>vm.runInContext('unAuthority_(ctx)',sandbox)};
}
test('canonical rows join exactly once without writes',()=>{const f=fixture(),before=JSON.stringify(f.tables),v=f.run();assert.equal(v.letterCount,45);assert.equal(v.instructionCount,112);assert.equal(v.letters.flatMap(x=>x.instructions).length,112);assert(v.letters.every(x=>x.instructions.every(i=>i.Authority_ID===x.Authority_ID)));assert.equal(JSON.stringify(f.tables),before)});
test('restricted to manager and experts',()=>{const f=fixture();f.ctx.admin=false;for(const role of ['department','leadership','admin']){f.ctx.user.role=role;assert.throws(f.run,/ACCESS/)}f.ctx.user.role='expert';assert.equal(f.run().letterCount,45)});
test('duplicate and orphan instructions fail closed',()=>{let f=fixture();f.tables.Authority_Instructions.push(f.tables.Authority_Instructions[1]);assert.throws(f.run,/SCHEMA/);f=fixture();f.tables.Authority_Instructions[1][1]='orphan';assert.throws(f.run,/SCHEMA/)});
test('router has isolated documents panel and safe text rendering',()=>{new vm.Script(router.replace(/^<script>\s*|<\/script>\s*$/g,''));assert.match(router,/p==='documents'.*return authorityPanel/);assert.match(router,/call\('unityRpc',\{op:'authority'\}\)/);assert.match(router,/dd\.textContent=obj\[key\]/);assert.match(router,/dataset\.instructionId/);});

