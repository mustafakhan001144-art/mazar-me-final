import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {newServer,newUI,oldServer,oldUI,patch} from './overlay.mjs';
const token='1234567890:'+ 'x'.repeat(35), newer='1234567890:'+ 'y'.repeat(35), foreign='1111111111:'+ 'z'.repeat(35);
function fixture({admin=true,saved=null,http=200,body,network=false}={}){
 const calls=[],writes=[],p=new Map(saved?[['TELEGRAM_BOT_TOKEN',saved]]:[]);
 const f=runInNewContext(newServer+';mzTelegramSetup158',{
  unContext_:()=>({admin,user:{id:'manager'}}),unAdmin_:()=>true,mzRadarAdmin_:()=>true,
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>p.get(k)??null,setProperty:(k,v)=>{writes.push(k);p.set(k,v)}})},
  UrlFetchApp:{fetch:(url,opt)=>{calls.push({url,opt});if(network)throw Error('private data must never be returned');return {getResponseCode:()=>http,getContentText:()=>body??JSON.stringify({ok:true,result:{is_bot:true,id:1234567890,username:'mazarme_operationsbot'}})}}}
 });
 return {f,calls,writes,p};
}
test('owner only; empty and malformed format do not call Telegram',()=>{let x=fixture();assert.equal(x.f(null),'empty');assert.equal(x.f('not a token'),'format');assert.equal(x.f(token+' '+newer),'format');assert.equal(x.calls.length,0);assert.equal(x.writes.length,0);x=fixture({admin:false});assert.equal(x.f(token),'access');assert.equal(x.calls.length,0)});
test('pasted BotFather formatting and case-insensitive bot username; exact canonical token stored only after success',()=>{let x=fixture();assert.equal(x.f('Token:\n`'+token+'\u200e`\nKeep it secure.'),'verified');assert.deepEqual(x.writes,['TELEGRAM_BOT_TOKEN']);assert.equal(x.p.get('TELEGRAM_BOT_TOKEN'),token);assert.equal(x.calls[0].url,'https://api.telegram.org/bot'+token+'/getMe');assert.equal(x.calls[0].opt.method,'post');assert.equal(x.calls[0].opt.followRedirects,false);assert.equal(x.f(null),'verified');assert.equal(x.writes.length,1)});
test('remote errors distinguish Telegram rejection and API network failures without replacing previous token',()=>{for(const [http,body,code] of [[401,'{"ok":false,"error_code":401}','rejected'],[404,'{"ok":false,"error_code":404}','rejected'],[404,'not found','network'],[403,'{"ok":false,"error_code":403}','network'],[429,'{"ok":false,"error_code":429}','rate'],[500,'{}','network']]){let x=fixture({saved:token,http,body});assert.equal(x.f(newer),code);assert.equal(x.p.get('TELEGRAM_BOT_TOKEN'),token);assert.equal(x.writes.length,0)}let x=fixture({saved:token,network:true});assert.equal(x.f(newer),'network');assert.equal(x.writes.length,0)});
test('wrong bot identifier or username never stored',()=>{for(const [id,username] of [[1111111111,'MazarME_OperationsBot'],[1234567890,'DifferentBot']]){const x=fixture({body:JSON.stringify({ok:true,result:{is_bot:true,id,username}})});assert.equal(x.f(token),'wrong');assert.equal(x.writes.length,0)}});
test('overlay exact and repeatable; UI mask and specific messages',()=>{assert.equal(patch(oldServer,oldServer,newServer),newServer);assert.equal(patch(newServer,oldServer,newServer),newServer);assert.equal(patch(oldUI,oldUI,newUI),newUI);assert.match(newUI,/type="password"/);assert.match(newUI,/FORMAT/);assert.match(newUI,/REJECTED/);assert.match(newUI,/NETWORK/);assert.throws(()=>patch('unrelated',oldUI,newUI))});
