const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = process.argv[2];
if (!root) throw Error('Supply the folder containing the patched version 63 source.');
const source = name => fs.readFileSync(path.join(root,name),'utf8');
const readFunction = (file,name) => {
  const s=source(file);
  const start=s.indexOf('function '+name+'(');
  assert.notEqual(start,-1,name);
  const end=s.indexOf('\n}',start);
  return s.slice(start,end+2);
};
for(const file of fs.readdirSync(root).filter(f=>f.endsWith('.gs'))) new vm.Script(source(file),{filename:file});
JSON.parse(source('appsscript.json'));
const env={
  isManager_: user=>user.role==='admin',
  check_: ok=>{if(!ok) throw Error('denied');},
  mazarRequireAdmin_: ()=>{throw Error('denied');},
  ucContext_: ()=>{throw Error('denied');},
  MAZAR_BOOK_ID_:'production',
  SpreadsheetApp:{openById:id=>({id})}
};
vm.createContext(env);
for(const [file,names] of Object.entries({
  'Code.gs':['writable_'],
  'MazarProductionCore.gs':['mzAssertCanEdit_'],
  'OfficeOps.gs':['mazarBook_','mazarOfficeHealth','finalizeMazarOffice','mazarLoadFormQuestions','installMazarDailyNotices','mazarOfficeChannelStatus','mazarAskOfficeAgent','mazarRecordIncoming']
}))for(const name of names)vm.runInContext(readFunction(file,name),env);
for(const role of ['expert','department','leadership']){
  const user={id:'staff',role};
  for(const state of ['draft','open','review','verified','archived']){
    const row={createdBy:user.id,state};
    assert.equal(env.writable_({},user,'letters',row),false);
    assert.throws(()=>env.mzAssertCanEdit_(user,'letters',row));
  }
  assert.equal(env.writable_({},user,'letters',null),role!=='leadership');
}
assert.equal(env.writable_({},{role:'admin'},'letters',{state:'draft'}),true);
for(const name of ['mazarOfficeHealth','finalizeMazarOffice','mazarLoadFormQuestions','installMazarDailyNotices','mazarOfficeChannelStatus','mazarAskOfficeAgent','mazarRecordIncoming']){
  assert.throws(()=>env[name](),/denied/,name);
}
for(const book of ['', 'old']) {
  env.config_=()=>({book});
  assert.throws(()=>env.mazarBook_(),/denied/);
}
env.config_=()=>({book:'production'});
assert.equal(env.mazarBook_().id,'production');
console.log('PASS server syntax, manifest, staff creation, saved-record rules, office entry guards and database selection');
const html = source('PublicCitizenForm.html');
const start = html.indexOf('  function requestedDistrict()');
const end = html.indexOf('  requestedDistrict().then',start);
assert.ok(start>=0 && end>start);
vm.runInContext(html.slice(start,end),env);
async function verifyDistricts() {
  for (const value of [...Array.from({length:12},(_,i)=>String(i+1)), '13','0','12x','']) {
    env.google={script:{url:{getLocation:callback=>callback({parameter:{nahia:value}})}}};
    const expected=Array.from({length:12},(_,i)=>String(i+1)).includes(value)?value:'';
    assert.equal(await env.requestedDistrict(),expected);
  }
  console.log('PASS all twelve district parameters and invalid values');
}
verifyDistricts().catch(error=>{console.error(error);process.exitCode=1});
