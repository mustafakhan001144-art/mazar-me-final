import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../OfficeOps.gs',import.meta.url), 'utf8');
const between = (start,end) => {
  const i = source.indexOf(`function ${start}(`);
  assert.ok(i >= 0, `missing ${start}`);
  const j = end ? source.indexOf(`function ${end}(`,i+1) : source.length;
  assert.ok(j > i, `missing end marker for ${start}`);
  return source.slice(i,j);
};
function install(role, state='open') {
  const calls = [];
  let reads=0;
  const env = {
    ucContext_:() => {
      if(role==='anonymous' || role==='inactive')throw Error('access');
      return { user:{role},config:{book:'book-id'} };
    },
    isManager_:u=>u.role==='admin',
    check_:(ok,code,message)=>{ if(!ok){const e=new Error(message);e.code=code;throw e;} },
    UC_KINDS_:['projects','complaints','tasks','inspections'],
    REG_:{projects:{},complaints:{},tasks:{},inspections:{}},
    readDb_:()=>{reads++; return {db:{ projects:[{id:'p1',state}], complaints:[{id:'p1',state}], tasks:[{id:'p1',state}], inspections:[{id:'p1',state}] }}},
    rpc:v=>{calls.push(v);return {ok:true,data:{row:{id:'p1'}}};}
  };
  vm.createContext(env);
  vm.runInContext(between('unifiedCenterUpdate','mazarOverdueRows_')+between('mazarRequireAdmin_'),env);
  return {env,calls,reads:()=>reads};
}
const payload={kind:'projects',id:'p1',rev:3,nonce:'unique-test',data:{name:'Example'}};
for(const role of ['expert','department','leadership','anonymous','inactive']){
  test(`saved-record edits denied for ${role}`,()=>{
    const {env,calls,reads}=install(role);
    assert.throws(()=>env.unifiedCenterUpdate(payload));
    assert.equal(calls.length,0);
    assert.equal(reads(),0);
  });
}
test('admin edit uses the audited RPC path',()=>{
  const {env,calls}=install('admin');
  const result=env.unifiedCenterUpdate(payload);
  assert.equal(result.row.id,'p1');
  assert.equal(calls.length,1);
  assert.equal(calls[0].action,'save');
  assert.equal(calls[0].rev,3);
  assert.equal(calls[0].intent,'open');
});
test('editing a draft does not publish it',()=>{
  const {env,calls}=install('admin','draft');
  env.unifiedCenterUpdate(payload);
  assert.equal(calls[0].intent,'draft');
});
test('unknown registry cannot be edited',()=>{
  const {env,calls}=install('admin');
  assert.throws(()=>env.unifiedCenterUpdate({...payload,kind:'audit'}));
  assert.equal(calls.length,0);
});
test('edits require revision and nonce',()=>{
  const {env,calls}=install('admin');
  assert.throws(()=>env.unifiedCenterUpdate({...payload,rev:undefined}));
  assert.throws(()=>env.unifiedCenterUpdate({...payload,nonce:undefined}));
  assert.equal(calls.length,0);
});
