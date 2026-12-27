import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('./firms-setup.txt',import.meta.url),'utf8');
const panel=readFileSync(new URL('./firms-panel.txt',import.meta.url),'utf8');
function ctx(http,body,admin=true){
 const props={};
 const s={unContext_:()=>({admin,user:{role:'admin'}}),unAdmin_:()=>true,mzRadarAdmin_:()=>true,
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>props[k]=v,deleteProperty:k=>delete props[k]})},
  UrlFetchApp:{fetch:url=>{assert.ok(url.includes('/VIIRS_SNPP_NRT/'));assert.ok(!url.includes('synthetic')||url.includes('synthetickey'));return{getResponseCode:()=>http,getContentText:()=>body}}}};
 vm.createContext(s);vm.runInContext(src,s);return{s,props};
}
test('firms setup: status/enable/disable, verify-then-save, key never returned',()=>{
 let {s,props}=ctx(200,'latitude,longitude,acq_date\n36.7,67.1,2026-12-27');
 assert.equal(s.mzFirmsSetup164({op:'status'}).configured,false);
 const on=s.mzFirmsSetup164({op:'enable',key:'synthetickey1234567890'});
 assert.equal(on.configured,true);
 assert.ok(!JSON.stringify(on).includes('synthetickey'));
 assert.ok(props.MZ_FIRMS_MAP_KEY);
 assert.equal(s.mzFirmsSetup164({op:'disable'}).configured,false);
 assert.equal(s.mzFirmsSetup164({op:'enable',key:'bad key!'}).code,'KEY');
 assert.equal(s.mzFirmsSetup164({op:'enable'}).code,'INVALID');
 assert.equal(s.mzFirmsSetup164({op:'status',key:'x'}).code,'INVALID');
});
test('firms setup: rejected key is not saved; non-admin refused',()=>{
 let {s,props}=ctx(401,'Invalid MAP_KEY');
 assert.equal(s.mzFirmsSetup164({op:'enable',key:'synthetickey1234567890'}).code,'AUTH');
 assert.equal(props.MZ_FIRMS_MAP_KEY,undefined);
 ({s}=ctx(200,'latitude,longitude,acq_date',false));
 assert.equal(s.mzFirmsSetup164({op:'status'}).code,'ACCESS');
});
test('firms panel parses, uses password field and clears it',()=>{
 new vm.Script(panel);
 assert.ok(panel.includes('type="password"'));
 assert.ok(panel.includes("field.value=''"));
 assert.ok(panel.includes('mzFirmsSetup164'));
});
