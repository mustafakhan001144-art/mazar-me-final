import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createHmac,createHash} from 'node:crypto';
import {patch,patches} from './overlay.mjs';
const source=readFileSync(new URL('../telegram-public/server.txt',import.meta.url),'utf8'),candidate=patch(source);
const actual=process.env.V139_CANDIDATE?readFileSync(process.env.V139_CANDIDATE+'/MazarUrban.js','utf8'):candidate;
test('exact idempotent wizard patch, private file route, larger bounded poll batch',()=>{
 assert.equal(patch(candidate),candidate);for(const [,after] of patches)assert(actual.includes(after),'deployed function patch missing');
 assert(actual.includes('function mzt168Photo_('));
 assert(actual.includes('request_location:true'));
 assert(actual.includes('limit:32,timeout:0'));
 assert(actual.includes('if(Date.now()-cycleStarted>=45000)break'));
 assert(actual.includes("muQrPhoto_(photoBytes,ticket,c)"));
 assert(actual.includes("mzt159Save_(c,secret,id,u.update_id,state,state.details,at,bytes)"));
 assert(!actual.includes("موقعیت (اختیاری) را از تلگرام شریک سازید"));
});
function fixture(){
 const cacheMap=new Map(),props=new Map(),messages=[],rows=new Map(),photos=[],calls=[];
 let failFile=false,invalidFile=false;
 const cache={get:k=>cacheMap.get(k),put:(k,v)=>cacheMap.set(k,v),remove:k=>cacheMap.delete(k)};
 const lock={tryLock:()=>true,releaseLock(){}};
 const p={getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v),deleteProperty:k=>props.delete(k)};
 const ctx={PropertiesService:{getScriptProperties:()=>p},LockService:{getScriptLock:()=>lock},
  muQrPrivate_:()=>({}),muQrInbox_:()=>rows,muQrSave_:(dest,ticket,received,district,category,payload)=>{rows.set(ticket.slice(-32),{ticket,received,district,category,payload:JSON.stringify(payload),status:'pending'})},
  muQrPhoto_:(bytes,ticket,c)=>{photos.push({length:bytes.length,ticket});return 'PRIVATE_DRIVE_PHOTO'},
  evidenceType_:()=>({mime:'image/jpeg'}),
  unMac_:(a,b)=>createHmac('sha256',b).update(a).digest('hex'),unSha_:s=>createHash('sha256').update(s).digest('hex'),
  UrlFetchApp:{fetch:(u,o)=>{
   assert(o.followRedirects===false);calls.push(u.includes('/file/bot')?'download':u.split('/').pop());
   if(u.endsWith('/sendMessage')){messages.push(JSON.parse(o.payload));return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({ok:true,result:{}})}}
   if(u.endsWith('/getFile'))return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({ok:true,result:{file_path:invalidFile?'../private.txt':'photos/file_42.jpg',file_size:8}})};
   if(u.includes('/file/bot')){if(failFile)throw Error('network');return {getResponseCode:()=>200,getContent:()=>[255,216,255,1,2,3,255,217]}}
   throw Error('unexpected API');
  }}
 };
 const vm=runInNewContext(candidate+'\n({update:mzt159Update_,track:mzt159Track_})',ctx);
 const bot={token:'123456:'+ 'x'.repeat(35),id:'123456',secret:'private-secret',c:{},cache};
 const mk=(i,text,type='private',extra={})=>({update_id:i,message:{date:1766832000,text,chat:{id:123,type},from:{id:123,first_name:'PRIVATE NAME'},...extra}});
 const send=(i,t,extra)=>vm.update(bot,mk(i,t,'private',extra));
 return {send,vm,bot,mk,messages,rows,photos,calls,cacheMap,fail:()=>{failFile=true},recover:()=>{failFile=false},invalid:()=>{invalidFile=true}};
}
const location={location:{latitude:36.7,longitude:67.1}},photo={photo:[{file_id:'telegram_id_1',width:320,height:320,file_size:100},{file_id:'telegram_id_2',width:1280,height:1280,file_size:2000}]};
test('reply keyboards: district, category, mandatory location, description, mandatory photo and receipt',()=>{
 const x=fixture();assert.equal(x.vm.update(x.bot,x.mk(1,'/start complaint','group')),false);assert.equal(x.messages.length,0);
 x.send(2,'/start complaint');assert.equal(x.messages.at(-1).reply_markup.keyboard.flat().length,14);
 x.send(3,'ناحیه ۸');assert.match(x.messages.at(-1).text,/۲ از ۵/);assert.equal(x.messages.at(-1).reply_markup.keyboard.flat().length,8);
 x.send(4,'زباله و تنظیف');assert(x.messages.at(-1).reply_markup.keyboard[0][0].request_location);
 x.send(5,'شرح بدون موقعیت');assert.equal(x.rows.size,0);assert.match(x.messages.at(-1).text,/اجباری/);
 x.send(6,'',location);assert(x.messages.at(-1).reply_markup.remove_keyboard);assert.match(x.messages.at(-1).text,/۴ از ۵/);
 x.send(7,'زباله در بازار');assert.equal(x.rows.size,0);assert.match(x.messages.at(-1).text,/۵ از ۵/);
 x.send(8,'بدون عکس');assert.equal(x.rows.size,0);
 assert.equal(x.send(9,'',photo),true);assert.equal(x.rows.size,1);assert.equal(x.photos.length,1);
 const r=[...x.rows.values()][0],p=JSON.parse(r.payload);assert.equal(r.district,'8');assert.equal(r.category,'waste');assert.equal(p.gps.lat,36.7);assert.equal(p.details,'زباله در بازار');assert.equal(p.photoId,'PRIVATE_DRIVE_PHOTO');assert.equal(p.phone,'');assert(!r.payload.includes('PRIVATE NAME'));assert(!r.payload.includes('telegram_id_'));assert.match(x.messages.at(-1).text,new RegExp(r.ticket));
 assert.equal(x.send(9,'',photo),true);assert.equal(x.photos.length,1);
 x.cacheMap.clear();assert.equal(x.send(9,'',photo),true);assert.equal(x.photos.length,1);
 x.send(10,'/track '+r.ticket);assert(!x.messages.at(-1).text.includes(p.details));assert(!x.messages.at(-1).text.includes(p.photoId));
});
test('photo failure does not mark submitted; retry preserves the state and does not duplicate',()=>{
 const x=fixture();x.send(1,'/complaint');x.send(2,'۱');x.send(3,'۲');x.send(4,'',location);x.send(5,'آزمایش بدون اقدام');
 x.fail();assert.throws(()=>x.send(6,'',photo),/BOT_PHOTO_NETWORK/);assert.equal(x.rows.size,0);assert.equal(x.photos.length,0);
 x.recover();assert(x.send(6,'',photo));assert.equal(x.rows.size,1);
});
test('invalid file path / oversized photo are rejected; cancel and manager commands stay isolated',()=>{
 const x=fixture();x.send(1,'/brief');assert.match(x.messages.at(-1).text,/فقط برای آمر/);
 x.send(2,'/start');x.send(3,'ناحیه نامشخص');x.send(4,'سایر مشکلات');x.send(5,'',location);x.send(6,'شرح نمونه');
 x.invalid();assert.equal(x.send(7,'',photo),false);assert.equal(x.rows.size,0);assert.equal(x.photos.length,0);assert.match(x.messages.at(-1).text,/عکس معتبر/);
 x.send(8,'لغو شکایت');assert.match(x.messages.at(-1).text,/لغو شد/);assert.equal(x.rows.size,0);
});
