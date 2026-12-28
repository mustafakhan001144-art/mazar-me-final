import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const js=readFileSync(process.env.V139_CANDIDATE+'/MazarUrban.js','utf8');
const src=js.slice(js.indexOf('function mzTelegramSetup158(')).split('\n}')[0]+'\n}';
test('manager only, verifies intended bot, preserves >50 properties and never echoes credentials',()=>{
 const token='123456:'+ 'x'.repeat(35), props=new Map(Array.from({length:80},(_,i)=>[String(i),'existing']));
 let admin=false,calls=0,username='other',fail=false;
 const run=runInNewContext('('+src+')',{unContext_:()=>({admin}),unAdmin_:()=>true,mzRadarAdmin_:()=>true,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)})},
 UrlFetchApp:{fetch:(u,o)=>{calls++;assert.equal(o.followRedirects,false);assert.equal(u,'https://api.telegram.org/bot'+token+'/getMe');if(fail)throw Error(token);
 return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({ok:true,result:{is_bot:true,id:123456,username}})}}}});
 assert.equal(run(token),'access');admin=true;assert.equal(run(null),'empty');assert.equal(run('bad'),src.includes("return 'format'")?'format':'invalid');assert.equal(calls,0);
 assert.equal(run(token),'wrong');assert.equal(props.size,80);
 username='MazarME_OperationsBot';assert.equal(run(token),'verified');assert.equal(run(null),'verified');
 fail=true;assert.equal(run(token),src.includes("return 'network'")?'network':'failed');assert.equal(props.size,81);
 for(let i=0;i<80;i++)assert.equal(props.get(String(i)),'existing');
});