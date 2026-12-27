import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('./server.txt',import.meta.url),'utf8');
const panel=readFileSync(new URL('./panel.txt',import.meta.url),'utf8');
test('clear-webhook: admin-only, keeps queued updates, does not enable polling',()=>{
 let admin=true,trigger=0;const calls=[];
 const props=new Map([['TELEGRAM_BOT_TOKEN','123456:'+'x'.repeat(35)]]);
 const p={getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v),deleteProperty:k=>props.delete(k)};
 const vm=runInNewContext(source+'\n({bot:mzCitizenBot159})',{
  PropertiesService:{getScriptProperties:()=>p},
  unContext_:()=>({admin,user:{id:'manager'},config:{}}),unAdmin_:()=>true,mzRadarAdmin_:()=>true,
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  UrlFetchApp:{fetch:(url,opts)=>{calls.push({url,body:JSON.parse(opts.payload)});
   return{getResponseCode:()=>200,getContentText:()=>JSON.stringify({ok:true,result:url.endsWith('/getMe')?{id:123456,is_bot:true,username:'MazarME_OperationsBot'}:true})};}},
  ScriptApp:{getProjectTriggers:()=>[],newTrigger:()=>{trigger++;throw Error('unexpected')},deleteTrigger:()=>{}}
 });
 admin=false;
 assert.equal(vm.bot('clear-webhook').ok,false);
 assert.equal(calls.length,0);
 admin=true;
 const r=vm.bot('clear-webhook');
 assert.equal(r.ok,true);assert.equal(r.webhookCleared,true);assert.equal(r.active,false);
 const del=calls.find(c=>c.url.endsWith('/deleteWebhook'));
 assert.ok(del);assert.equal(del.body.drop_pending_updates,false);
 assert.equal(trigger,0);
 assert.equal(props.has('MZT159_ENABLED'),false);
});
test('panel offers clear-webhook remedy when WEBHOOK is reported',()=>{
 assert.ok(panel.includes("'clear-webhook'"));
 assert.ok(panel.includes('webhookCleared'));
});
