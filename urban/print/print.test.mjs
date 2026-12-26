import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.env.V139_CANDIDATE;if(!dir)throw Error('Missing built candidate');
for(const n of ['UnifiedCenter.html','Workflow.html']){
 test(n+' preserves official header, original serial, receipt and audit argument routing',()=>{
  const text=readFileSync(join(dir,n),'utf8');
  assert.equal(text.split('MZ_PRINT_PREVIEW_V155').length,2);
  assert.match(text,/const args=\[serial,format\]/);
  assert.match(text,/MZStaffSession\.call\('unityFormOutput',args\)/);
  assert.match(text,/\.unityFormOutput\(\.\.\.args\)/);
  assert.match(text,/recorded!==true/);
  const a=text.indexOf('async function printForm('),b=text.indexOf('function renderTodo(',a);
  const form=text.slice(a,b);
  assert.match(form,/mz-official-print-template/);assert.match(form,/mz-staff-receipt/);
  assert.match(form,/Form_Serial/);assert.match(form,/await mzPrintOutputV155\(a,s.Form_Serial,word\)/);
  assert.doesNotMatch(form,/await rpc\("unityFormOutput"/);
 });
}
test('singleton agent releases old DOM instance on rerender',()=>{
 const s=readFileSync(join(dir,'MazarUrbanUI.html'),'utf8');
 assert.equal(s.split('MZ_MANAGER_AGENT_SINGLETON_V155').length,2);
 assert.match(s,/managerMount155\?\.dispose\(\)/);
 assert.match(s,/if\(!today.isConnected\)\{dispose\(\);return\}/);
});
