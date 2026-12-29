import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createHmac} from 'node:crypto';
import {patch as wizard} from '../telegram-wizard/overlay.mjs';
import {patch,patches} from './overlay.mjs';
const source=patch(wizard(readFileSync(new URL('../telegram-public/server.txt',import.meta.url),'utf8')));
const actual=process.env.V139_CANDIDATE?readFileSync(process.env.V139_CANDIDATE+'/MazarUrban.js','utf8'):source;
test('exact idempotent release anchors are applied',()=>{assert.equal(patch(source),source);for(const [,after] of patches)assert(actual.includes(after));});
function fixture({initialSweep=false}={}){
 const token='123456:'+'x'.repeat(35),id='123456',secret='test-only';
 const props=new Map([['TELEGRAM_BOT_TOKEN',token],['MZT159_ENABLED',id],['MZT159_SECRET',secret]]);
 if(!initialSweep)props.set('MZT169_RELAY_SCHEMA','1');
 const p={getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v),deleteProperty:k=>props.delete(k)};
 const privateRows=new Map(),staffRows=new Map(),offsets=[];
 const cacheMap=new Map(),cache={get:k=>cacheMap.get(k),put:(k,v)=>cacheMap.set(k,v),remove:k=>cacheMap.delete(k)};
 const lock={tryLock:()=>true,releaseLock(){}};
 let updates=[],fail=false,syncCalls=0,photos=0,saves=0;
 const ctx={PropertiesService:{getScriptProperties:()=>p},LockService:{getScriptLock:()=>lock},CacheService:{getScriptCache:()=>cache},
 config_:()=>({mode:'live',book:'synthetic'}),requireOwner_:()=>{},muQrPrivate_:()=>({}),muQrInbox_:()=>privateRows,
 muQrPhoto_:()=>{photos++;return 'private-photo-only'},
 muQrSave_:(dest,ticket,received,district,category,payload)=>{assert.equal(props.get('MZT169_RELAY_PENDING'),'yes');saves++;privateRows.set(ticket.slice(-32),{ticket,received,district,category,payload:JSON.stringify(payload),status:'pending'})},
 unMac_:(a,b)=>createHmac('sha256',b).update(a).digest('hex'),
 muComplaintsSync_:()=>{syncCalls++;assert.equal(props.get('MZT169_RELAY_PENDING'),'yes');if(fail)return {ok:false,status:'pending'};for(const [k,row] of privateRows){staffRows.set(k,{ticket:row.ticket,district:row.district,category:row.category});row.status='open'}return {ok:true,status:'ok'}},
 UrlFetchApp:{fetch:(u,o)=>{assert(u.endsWith('/getUpdates'));offsets.push(JSON.parse(o.payload).offset);return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({ok:true,result:updates})}}}
 };
 const vm=runInNewContext(source+'\n({poll:mzt159Poll_,save:mzt159Save_,setUpdate:f=>{mzt159Update_=f}})',ctx);
 const save=(i)=>vm.save({mode:'live',book:'synthetic'},secret,id,i,{district:'1',category:'roads',gps:{lat:36.7,lng:67.2}},'synthetic evidence',1766832000000,[1,2,3]);
 return {props,privateRows,staffRows,offsets,vm,save,setUpdates:u=>{updates=u},setFail:v=>{fail=v},counts:()=>({photos,saves,syncCalls}),health:()=>JSON.parse(props.get('MZT159_STATE')||'{}').health};
}
test('saved and acknowledged, next update throws, quiet poll retries relay, no duplicate staff or photo',()=>{
 const x=fixture();x.vm.setUpdate((c,u)=>{if(u.update_id===11)throw Error('next update fails');x.save(u.update_id);return true});
 x.setUpdates([{update_id:10},{update_id:11}]);x.vm.poll();
 assert.equal(x.privateRows.size,1);assert.equal(x.staffRows.size,0);assert.equal(x.props.get('MZT169_RELAY_PENDING'),'yes');assert.equal(x.health(),'retry');assert.equal(JSON.parse(x.props.get('MZT159_STATE')).offset,11);
 x.setUpdates([]);x.setFail(true);x.vm.poll();assert.equal(x.props.get('MZT169_RELAY_PENDING'),'yes');assert.equal(x.health(),'retry');
 x.setFail(false);x.vm.poll();assert.equal(x.staffRows.size,1);assert.equal(x.props.get('MZT169_RELAY_PENDING'),undefined);assert.equal(x.health(),'ok');assert.equal(x.counts().saves,1);assert.equal(x.counts().photos,1);
 x.vm.poll();assert.equal(x.staffRows.size,1);assert.equal(x.counts().syncCalls,2);
});
test('batch-end relay failure remains durable and same ticket is relayed once on quiet retry',()=>{
 const x=fixture();x.vm.setUpdate((c,u)=>{x.save(u.update_id);return true});x.setFail(true);x.setUpdates([{update_id:2}]);x.vm.poll();
 assert.equal(x.privateRows.size,1);assert.equal(x.staffRows.size,0);assert.equal(x.props.get('MZT169_RELAY_PENDING'),'yes');
 x.setUpdates([]);x.setFail(false);x.vm.poll();assert.equal(x.staffRows.size,1);assert.equal(x.counts().saves,1);assert.equal(x.props.get('MZT169_RELAY_PENDING'),undefined);
});
test('first deployment runs one catch-up sweep; idle polls do not continuously reconcile',()=>{
 const x=fixture({initialSweep:true});x.save(1);x.props.delete('MZT169_RELAY_PENDING');x.vm.poll();
 assert.equal(x.staffRows.size,1);assert.equal(x.props.get('MZT169_RELAY_SCHEMA'),'1');assert.equal(x.counts().syncCalls,1);x.vm.poll();assert.equal(x.counts().syncCalls,1);
});
