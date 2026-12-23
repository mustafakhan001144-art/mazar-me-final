import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {brand, edits, patchBranding} from '../scripts/overlay-workspace-branding.mjs';

function fixture(){
  return {...Object.fromEntries(Object.entries(edits).map(([name,pairs])=>[
    name,pairs.map(([before])=>name.endsWith('.js')?'// '+before:before).join('\n')])),
    'appsscript.json':'{"timeZone":"Asia/Kabul"}',
    'OfficialLetterhead.html':'<header>Official municipal emblems</header>',
    'PrintTemplate.html':'<header>Official document</header>',
    'UnityCore.js':'const UN_TAG_ = "unity.v1.";',
    'db-fixture.json':'{"Authority_ID":"QA-01","Subject":"MAZAR ASI UNITY"}',
  };
}
test('the isolated overlay changes only listed presentation anchors and is idempotent',()=>{
 const input=fixture(),output=patchBranding(input);
 for(const [name,pairs] of Object.entries(edits)){
   assert.notEqual(output[name],input[name],name);
   for(const [,after] of pairs)assert.ok(output[name].includes(after),name);
 }
 for(const name of Object.keys(input).filter(n=>!Object.hasOwn(edits,n)))assert.equal(output[name],input[name],name);
 assert.deepEqual(patchBranding(output),output);
 assert.ok(input['AsiWorkspace.js'].includes('MAZAR ASI UNITY'));
});
test('missing, changed or ambiguous source anchors reject without mutating the input',()=>{
 for(const mode of ['missing','ambiguous','missing-file']){
   const input=fixture();
   if(mode==='missing')input['AsiWorkspace.js']='// changed upstream';
   if(mode==='ambiguous')input['AsiWorkspace.js']+='\n'+input['AsiWorkspace.js'];
   if(mode==='missing-file')delete input['AsiWorkspace.js'];
   const prior=JSON.stringify(input);
   assert.throws(()=>patchBranding(input),/Missing|ambiguous/);
   assert.equal(JSON.stringify(input),prior);
 }
});
test('canonical title and accessible sidebar name match exactly; ampersand correctly escaped',()=>{
 const output=patchBranding(fixture());
 assert.ok(output['AsiWorkspace.js'].includes(".setTitle('"+brand+"')"));
 assert.ok(output['AsiShell.html'].includes('<title>Mazar-i-Sharif M&amp;E Workspace</title>'));
 assert.ok(output['AsiShell.html'].includes('aria-label="Mazar-i-Sharif M&amp;E Workspace"'));
 assert.ok(!output['AsiShell.html'].includes('UNITY NEXT'));
});
test('source export comparison: full source preserved except explicit anchors',{skip:!process.env.V139_SOURCE},()=>{
 const root=process.env.V139_SOURCE;
 const all=Object.fromEntries(fs.readdirSync(root).filter(name=>/\.(js|html|json)$/.test(name)).map(name=>[name,fs.readFileSync(path.join(root,name),'utf8')]));
 const next=patchBranding(all);
 assert.deepEqual(Object.keys(next).sort(),Object.keys(all).sort());
 for(const [name,value] of Object.entries(next)){
   if (!Object.hasOwn(edits,name))assert.equal(value,all[name],name);
   if(name.endsWith('.js'))new vm.Script(value,{filename:name});
 }
 assert.deepEqual(patchBranding(next),next);
});
