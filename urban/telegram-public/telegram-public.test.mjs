import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createHash,createHmac} from 'node:crypto';
const source=readFileSync(new URL('./server.txt',import.meta.url),'utf8');
test('public complaint wizard stores only private payload, idempotent receipt, lookup hides content, groups ignored',()=>{
 const cacheMap=new Map(),props=new Map(),messages=[],rows=new Map();
 let saves=0,rc=200;
 const cache={get:k=>cacheMap.get(k),put:(k,v)=>cacheMap.set(k,v),remove:k=>cacheMap.delete(k)};
 const lock={tryLock:()=>true,releaseLock(){}};
 const p={getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v),deleteProperty:k=>props.delete(k)};
 const ctx={PropertiesService:{getScriptProperties:()=>p},LockService:{getScriptLock:()=>lock},
   muQrPrivate_:()=>({}),muQrInbox_:()=>rows,muQrSave_:(dest,ticket,received,district,category,payload)=>{
    saves++;rows.set(ticket.slice(-32),{ticket,received,district,category,payload:JSON.stringify(payload),status:'pending'});
   },unMac_:(a,b)=>createHmac('sha256',b).update(a).digest('hex'),unSha_:s=>createHash('sha256').update(s).digest('hex'),
   UrlFetchApp:{fetch:(url,opts)=>{
    const data=JSON.parse(opts.payload);assert(url.endsWith('/sendMessage'));messages.push(data);
    return {getResponseCode:()=>rc,getContentText:()=>JSON.stringify({ok:true,result:{}})};
   }}
 };
 const vm=runInNewContext(source+'\n({update:mzt159Update_,track:mzt159Track_})',ctx);
 const bot={token:'123456:'+ 'x'.repeat(35),id:'123456',secret:'private-secret',c:{},cache};
 const mk=(i,text,type='private',extra={})=>({update_id:i,message:{date:1766832000,text,chat:{id:123,type},from:{id:123,first_name:'PRIVATE NAME'},...extra}});
 const send=(i,t,extra)=>vm.update(bot,mk(i,t,'private',extra));
 assert.equal(vm.update(bot,mk(1,'/start complaint','group')),false);assert.equal(messages.length,0);
 send(2,'/brief');assert.match(messages.at(-1).text,/فقط برای آمر/);
 send(3,'/start complaint');send(4,'۱۳');assert.match(messages.at(-1).text,/۱ تا ۱۲/);
 send(5,'۸');send(6,'۲');
 send(7,'',{location:{latitude:36.7,longitude:67.1}});
 send(8,'زباله در بازار');
 assert.equal(rows.size,1);assert.equal(saves,1);
 const r=[...rows.values()][0],payload=JSON.parse(r.payload);
 assert.equal(r.district,'8');assert.equal(r.category,'waste');assert.equal(payload.source,'telegram');
 assert.equal(payload.details,'زباله در بازار');assert.equal(payload.gps.lat,36.7);
 assert.equal(payload.phone,'');assert(!r.payload.includes('PRIVATE NAME'));assert(!r.payload.includes('chat'));
 assert.match(messages.at(-1).text,new RegExp(r.ticket));
 send(8,'زباله در بازار');assert.equal(saves,1);
 send(9,'/track '+r.ticket);assert.match(messages.at(-1).text,/در انتظار همگام‌سازی/);assert(!messages.at(-1).text.includes(payload.details));
 send(10,'/complaint');send(11,'0');send(12,'6');send(13,'/cancel');assert.equal(saves,1);
 rc=403;send(14,'/help');assert.equal(saves,1);
});
test('private manager setup rejects ordinary users and fails safely for invalid webhook',()=>{
 let admin=false,trigger=0,sets=0;const props=new Map([['TELEGRAM_BOT_TOKEN','123456:'+'x'.repeat(35)]]);
 const p={getProperty:k=>props.get(k),setProperty:(k,v)=>{sets++;props.set(k,v)},deleteProperty:k=>props.delete(k)};
 const vm=runInNewContext(source+'\n({enable:mzCitizenBot159})',{
  PropertiesService:{getScriptProperties:()=>p},unContext_:()=>({admin,user:{id:'manager'},config:{}}),unAdmin_:()=>true,mzRadarAdmin_:()=>true,
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  UrlFetchApp:{fetch:(url)=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify({ok:true,result:url.endsWith('/getMe')?{id:123456,is_bot:true,username:'MazarME_OperationsBot'}:{url:'https://existing.example'}})})},
  ScriptApp:{getProjectTriggers:()=>[],newTrigger:()=>{trigger++;throw Error('unexpected')}}
 });
 assert.equal(vm.enable('enable').ok,false);admin=true;assert.equal(vm.enable('enable').code,'WEBHOOK');assert.equal(trigger,0);assert.equal(sets,0);
});
