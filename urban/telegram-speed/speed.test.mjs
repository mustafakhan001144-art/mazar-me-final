import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createHmac,createHash} from 'node:crypto';
import {patch as wizard} from '../telegram-wizard/overlay.mjs';
import {patch as relay} from '../telegram-relay/overlay.mjs';
import {patch,patches} from './overlay.mjs';
const source=patch(relay(wizard(readFileSync(new URL('../telegram-public/server.txt',import.meta.url),'utf8'))));
const actual=process.env.V139_CANDIDATE?readFileSync(process.env.V139_CANDIDATE+'/MazarUrban.js','utf8'):source;
test('exact idempotent speed anchors are applied',()=>{
 assert.equal(patch(source),source);
 for(const [,after] of patches)assert(actual.includes(after),'deployed speed patch missing');
 assert(actual.includes('pollDeadline=cycleStarted+240000'));
 assert(actual.includes('عکس دریافت شد، در حال ثبت…'));
});
function fixture(){
 const token='123456:'+'x'.repeat(35),id='123456',secret='test-only';
 const props=new Map([['TELEGRAM_BOT_TOKEN',token],['MZT159_ENABLED',id],['MZT159_SECRET',secret],['MZT169_RELAY_SCHEMA','1']]);
 const p={getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v),deleteProperty:k=>props.delete(k)};
 const rows=new Map(),messages=[],events=[],polls=[];
 const cacheMap=new Map(),cache={get:k=>cacheMap.get(k),put:(k,v)=>cacheMap.set(k,v),remove:k=>cacheMap.delete(k)};
 const lock={tryLock:()=>true,releaseLock(){}};
 let batches=[],syncFail=false,syncCalls=0;
 const ctx={PropertiesService:{getScriptProperties:()=>p},LockService:{getScriptLock:()=>lock},CacheService:{getScriptCache:()=>cache},
 config_:()=>({mode:'live',book:'synthetic'}),requireOwner_:()=>{},muQrPrivate_:()=>({}),muQrInbox_:()=>rows,
 muQrPhoto_:()=>{events.push('photo-save');return 'private-photo-only'},
 muQrSave_:(dest,ticket,received,district,category,payload)=>{rows.set(ticket.slice(-32),{ticket,received,district,category,payload:JSON.stringify(payload),status:'pending'})},
 evidenceType_:()=>({mime:'image/jpeg'}),
 unMac_:(a,b)=>createHmac('sha256',b).update(a).digest('hex'),unSha_:s=>createHash('sha256').update(s).digest('hex'),
 muComplaintsSync_:()=>{syncCalls++;if(syncFail)return {ok:false,status:'pending'};for(const row of rows.values())row.status='open';return {ok:true,status:'ok'}},
 UrlFetchApp:{fetch:(u,o)=>{
  if(u.endsWith('/getUpdates')){const body=JSON.parse(o.payload);polls.push(body);return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({ok:true,result:batches.shift()||[]})}}
  if(u.endsWith('/sendMessage')){const body=JSON.parse(o.payload);messages.push(body);events.push('send:'+body.text.slice(0,12));return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({ok:true,result:{}})}}
  if(u.endsWith('/getFile')){events.push('getFile:'+JSON.parse(o.payload).file_id);return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({ok:true,result:{file_path:'photos/file_1.jpg',file_size:8}})}}
  if(u.includes('/file/bot')){events.push('download');return {getResponseCode:()=>200,getContent:()=>[255,216,255,1,2,3,255,217]}}
  throw Error('unexpected API');
 }}};
 const vm=runInNewContext(source+'\n({poll:mzt159Poll_,update:mzt159Update_,choice:mzt170PhotoChoice_,relay:mzt169RelayPending_,setUpdate:f=>{mzt159Update_=f}})',ctx);
 const bot={token,id,secret,c:{},cache};
 const mk=(i,text,extra={})=>({update_id:i,message:{date:1766832000,text,chat:{id:123,type:'private'},from:{id:123},...extra}});
 return {props,rows,messages,events,polls,vm,bot,mk,setBatches:b=>{batches=b},setSyncFail:v=>{syncFail=v},syncCalls:()=>syncCalls};
}
test('poll loop long-polls after the first sweep and keeps offset discipline',()=>{
 const x=fixture();const seen=[];
 x.vm.setUpdate((c,u)=>{seen.push(u.update_id);return false});
 x.setBatches([[],[{update_id:10}],[{update_id:11}]]);
 x.vm.poll();
 assert.deepEqual(seen,[10,11]);
 assert.equal(JSON.parse(x.props.get('MZT159_STATE')).offset,12);
 assert.equal(x.polls[0].timeout,0);
 assert(x.polls.length>3,'loop keeps listening within one execution');
 assert(x.polls.slice(1).every(b=>b.timeout>=1&&b.timeout<=20),'long-poll waits are bounded');
 assert(x.polls.length<=16,'poll count is capped');
 assert.equal(JSON.parse(x.props.get('MZT159_STATE')).health,'ok');
 assert.equal(x.props.get('MZT159_LEASE'),undefined,'lease released');
});
test('mid-size photo variant is chosen instead of the largest',()=>{
 const x=fixture();
 const variants=[{file_id:'small',width:320,height:320},{file_id:'large',width:2560,height:1920},{file_id:'mid',width:1280,height:960},{file_id:'tiny',width:90,height:90}];
 assert.equal(x.vm.choice(variants).file_id,'mid');
 assert.equal(x.vm.choice(variants.slice(0,1)).file_id,'small');
 assert.equal(x.vm.choice([{file_id:'a',width:800,height:600},{file_id:'b',width:640,height:480}]).file_id,'a');
});
test('photo acknowledgement is sent before download, receipt after save, exactly once',()=>{
 const x=fixture();
 const photo={photo:[{file_id:'small',width:320,height:320,file_size:100},{file_id:'large',width:2560,height:1920,file_size:2000},{file_id:'mid',width:1280,height:960,file_size:900}]};
 const send=(i,t,extra)=>x.vm.update(x.bot,x.mk(i,t,extra));
 send(1,'/complaint');send(2,'8');send(3,'2');
 send(4,'',{location:{latitude:36.7,longitude:67.1}});
 send(5,'synthetic road problem');
 assert.equal(send(6,'',photo),true);
 assert.equal(x.rows.size,1);
 const ack=x.events.findIndex(e=>e.startsWith('send:عکس دریافت'));
 const getFile=x.events.findIndex(e=>e.startsWith('getFile:'));
 assert(ack>=0&&getFile>ack,'ack precedes photo download');
 assert.equal(x.events[getFile],'getFile:mid');
 assert.match(x.messages.at(-1).text,/شکایت شما در دفتر محرم ثبت شد/);
 const before=x.messages.length;
 assert.equal(send(6,'',photo),true,'replay returns receipt');
 assert.equal(x.rows.size,1,'no duplicate row');
 assert.equal(x.messages.filter(m=>m.text.startsWith('عکس دریافت')).length,1,'ack not repeated');
 assert(x.messages.length>before);
});

test('poison pill is dead-lettered after 3 attempts and next citizen arrives',()=>{
 const x=fixture();const seen=[];
 x.vm.setUpdate((c,u)=>{if(u.update_id===20)throw Error('BOT_DATA');seen.push(u.update_id);return false});
 for(let i=1;i<=2;i++){
  x.setBatches([[{update_id:20},{update_id:21}]]);
  x.vm.poll();
  const st=JSON.parse(x.props.get('MZT159_STATE'));
  assert.equal(st.fail.attempts,i,'attempt persisted across triggers');
  assert.equal(st.offset,0,'offset held while retrying');
  assert.deepEqual(seen,[],'later citizen still queued behind head');
 }
 x.setBatches([[{update_id:20},{update_id:21}]]);
 x.vm.poll();
 const st=JSON.parse(x.props.get('MZT159_STATE'));
 assert.equal(st.dead.length,1);
 assert.equal(st.dead[0].update,20);
 assert.equal(st.dead[0].attempts,3);
 assert.equal(st.dead[0].error,'BOT_DATA');
 assert.equal(st.fail,undefined,'failure record cleared after dead-letter');
 assert.deepEqual(seen,[21],'next citizen processed in same run');
 assert.equal(st.offset,22,'offset advanced past dead letter and citizen');
});
test('lock contention never counts toward the cap and good update survives',()=>{
 const x=fixture();const seen=[];let busy=true;
 x.vm.setUpdate((c,u)=>{if(busy)throw Error('BOT_BUSY');seen.push(u.update_id);return false});
 for(let i=0;i<4;i++){
  x.setBatches([[{update_id:30}]]);
  x.vm.poll();
  const st=JSON.parse(x.props.get('MZT159_STATE'));
  assert.equal(st.fail,undefined,'BOT_BUSY is not counted');
  assert.equal(st.dead,undefined,'good complaint is not dead-lettered');
  assert.equal(st.offset,0,'offset held for retry');
 }
 busy=false;
 x.setBatches([[{update_id:30}]]);
 x.vm.poll();
 assert.deepEqual(seen,[30]);
 assert.equal(JSON.parse(x.props.get('MZT159_STATE')).offset,31);
});
test('relay failure backs off, force retries, success clears pending',()=>{
 const x=fixture();
 const p={getProperty:k=>x.props.get(k),setProperty:(k,v)=>x.props.set(k,v),deleteProperty:k=>x.props.delete(k)};
 x.props.set('MZT169_RELAY_PENDING','yes');x.setSyncFail(true);
 assert.equal(x.vm.relay(p,false),false);
 assert.equal(x.syncCalls(),1);
 assert.equal(x.vm.relay(p,false),false,'immediate rerun is backed off');
 assert.equal(x.syncCalls(),1,'full sync not rerun every minute');
 assert.equal(x.props.get('MZT169_RELAY_PENDING'),'yes','pending marker retained');
 assert.equal(x.vm.relay(p,true),false,'forced retry still runs');
 assert.equal(x.syncCalls(),2);
 x.setSyncFail(false);
 assert.equal(x.vm.relay(p,true),true);
 assert.equal(x.props.get('MZT169_RELAY_PENDING'),undefined);
 assert.equal(x.props.get('MZT170_RELAY_FAIL'),undefined,'backoff cleared on success');
});
