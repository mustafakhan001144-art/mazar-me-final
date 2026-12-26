import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/MazarRadar.js',import.meta.url),'utf8');
const mock=(services={})=>{const c=vm.createContext(services);vm.runInContext(source,c);return c;};
const now=Date.parse('2026-12-25T08:30:00Z');
const row={title:'Mazar-i-Sharif municipality faces water shortage',url:'https://news.un.org/en/story/1234567',date:'2026-12-24'};
const ctx={admin:true,user:{active:'yes',email:'admin@example.test',role:'admin'},config:{mode:'live',owner:'admin@example.test',book:'demo'}};

test('triage local issues in three languages while excluding off-topic, stale and invalid items',()=>{
  const c=mock(), feed=c.mzRadarSources_()[0];
  for(const title of [row.title,'شکایت شهروندان از کمبود آب آشامیدنی در مزارشریف','د مزار ښاروالۍ د سړک ستونزې']){
    const signal=c.mzRadarSignal_(feed,{...row,title},now);
    assert.equal(signal.priority,'عاجل');
    assert.equal(signal.sentiment,'نشانهٔ نگرانی');
    assert.equal(signal.confidence,'متوسط');
  }
  for(const change of [{date:'invalid'},{date:'2026-01-01'},{date:'2026-12-26'},{title:'Mazar-i-Sharif football results'},{title:'Road delays in unrelated location'},
    {url:'https://news.un.org@evil.example/feed'},{url:'https://news.un.org.evil.example/news'},{url:'javascript:alert()'},{url:'http://news.un.org/en/item'}]){
    assert.equal(c.mzRadarSignal_(feed,{...row,...change},now),null);
  }
  const item=c.mzRadarSignal_(feed,row,now);
  assert.equal(c.mzRadarRank_([item,{...item,url:row.url+'abc'},item]).length,1);
});
test('untrusted public posts and replies lose identity and raw user text',()=>{
  const c=mock(), feed=c.mzRadarSources_().find(s=>s.kind==='social');
  const raw=JSON.stringify({posts:[{author:{handle:'personalhandle'},record:{createdAt:row.date,text:'Mazar-i-Sharif road hazard concern by John +93123456789',reply:{}}}]});
  const item=c.mzRadarSignal_(feed,c.mzRadarParse_(feed,raw)[0],now);
  assert.equal(item.confidence,'پایین');
  assert.match(item.title,/پاسخ عمومی/);
  assert.doesNotMatch(JSON.stringify(item),/John|personalhandle|123456789/);
  assert.match(item.url,/^https:\/\/bsky\.app\/search\?/);
  assert.throws(()=>c.mzRadarParse_(feed,'{}'),/FORMAT/);
});
test('publisher must match category, government and funding links use public news reader only',()=>{
  const c=mock(), feeds=c.mzRadarSources_();
  const funding=feeds.find(f=>f.kind==='funding'), government=feeds.find(f=>f.kind==='government');
  const indexed={...row,url:'https://news.google.com/rss/articles/AAZ-example?oc=5',publisher:'https://www.undp.org',title:'Call for proposals to finance urban drainage'};
  assert.equal(c.mzRadarSignal_(funding,indexed,now).source,'undp.org');
  assert.equal(c.mzRadarSignal_(funding,{...indexed,publisher:'https://undp.org.example'},now),null);
  assert.equal(c.mzRadarSignal_(government,{...indexed,title:row.title,publisher:'https://mazar-m.gov.af'},now).source,'mazar-m.gov.af');
  assert.equal(c.mzRadarSignal_(government,{...indexed,title:row.title},now),null);
  assert.throws(()=>c.mzRadarParse_(government,'<!DOCTYPE root><rss/>'),/UNSAFE_XML/);
  assert.throws(()=>c.mzRadarParse_(government,'A'.repeat(700001)),/SIZE/);
});
test('manager-only workspace access, no network or trigger on demo or staff requests',()=>{
  const c=mock({PropertiesService:{getScriptProperties(){throw Error('service unavailable');}}});
  for(const change of [{admin:false},{user:{...ctx.user,active:'no'}},{user:{...ctx.user,role:'expert'}},{user:{...ctx.user,email:'other@example.test'}},{config:{...ctx.config,mode:'demo'}}]){
    assert.equal(c.mzRadarView_({...ctx,...change}),null);
    assert.equal(c.mzRadarRefresh_({...ctx,...change}),null);
  }
  assert.equal(c.mzRadarView_(ctx).stale,true);
});
test('publisher recurrence is scoped to local theme, time and category and never implies verified claims',()=>{
  const c=mock(),feed=c.mzRadarSources_()[0],first=c.mzRadarSignal_(feed,row,now);
  const old={...first,date:'2026-12-12',source:'earlier'}, unrelated={...first,source:'other',category:'فرصت و فراخوان'};
  const second={...first,source:'second',url:'https://pajhwok.com/other'};
  assert.equal(c.mzRadarPulse_([first,old,unrelated],now)[0].reason,first.reason);
  const marked=c.mzRadarPulse_([first,second,old,unrelated],now);
  assert.match(marked[0].reason,/2 ناشر/);
  assert.equal(marked[0].confidence,first.confidence);
  assert.equal(marked[2].reason,old.reason);
});
test('daily clock installs once, requests use only fixed public addresses without credentials, returns stale previous snapshot on total outage',()=>{
  const props=new Map(), jobs=[];let calls=0,offline=false,time=now,locked=false;
  const c=mock({Date:class extends Date {static now(){return time;}},
    config_:()=>ctx.config,requireOwner_:(_,trigger)=>assert.ok(trigger),
    PropertiesService:{getScriptProperties:()=>({getProperty:key=>props.get(key),setProperty:(key,val)=>props.set(key,val)})},
    LockService:{getScriptLock:()=>({tryLock:()=>locked=true,releaseLock:()=>{locked=false;}})},
    ScriptApp:{getProjectTriggers:()=>jobs,newTrigger:name=>({timeBased(){return this;},atHour(h){assert.equal(h,6);return this;},everyDays(n){assert.equal(n,1);return this;},inTimezone(z){assert.equal(z,'Asia/Kabul');return this;},create(){jobs.push({getHandlerFunction:()=>name});return jobs[0];}})},
    XmlService:{parse:()=>({getRootElement:()=>({getChild:()=>({getChildren:()=>[{getChildText:key=>({title:row.title,link:row.url,pubDate:row.date})[key],getChild:()=>null}]})})})},
    UrlFetchApp:{fetchAll:requests=>{
      calls++;
      assert.equal(locked,false);
      assert.ok(requests.every(r=>r.timeoutSeconds===5&&r.url.startsWith('https://')&&!r.headers&&!r.payload&&!r.followRedirects&&r.validateHttpsCertificates));
      return requests.map((_,i)=>({getResponseCode:()=>offline||i!==0?503:200,getContent:()=>[1],getContentText:()=>'<rss/>'}));
    }}});
  assert.equal(c.mzRadarView_(ctx).needsRefresh,true);
  const first=c.mzRadarRefresh_(ctx);
  assert.equal(first.healthy,1);
  assert.equal(first.items.length,1);
  assert.equal(first.scheduled,true);
  assert.equal(c.mzRadarView_(ctx).needsRefresh,false);
  c.mzRadarRefresh_(ctx);
  assert.equal(calls,2);
  offline=true;time+=86400000;
  const stale=c.mzRadarDaily_();
  assert.equal(stale.stale,true);
  assert.equal(stale.retainedFrom,first.asOf);
  assert.equal(stale.items.length,1);
  assert.equal(jobs.length,1);
  assert.equal(calls,4);
  const packed=c.mzRadarPack_({...first,items:Array(70).fill({...first.items[0],title:'ز'.repeat(165)})});
  assert.ok(Buffer.byteLength(packed)<=8200);
});
test('public comment links retain only public numeric IDs and never names or quoted comments',()=>{
  const c=mock(),f=c.mzRadarSources_().find(s=>s.kind==='comments');
  const raw={hits:[{objectID:'123',author:'example',comment_text:'Mazar-i-Sharif water crisis from John',created_at:row.date},{objectID:'bad'}]};
  const items=c.mzRadarParse_(f,JSON.stringify(raw));
  assert.equal(items.length,1);
  const item=c.mzRadarSignal_(f,items[0],now);
  assert.equal(item.url,'https://news.ycombinator.com/item?id=123');
  assert.doesNotMatch(JSON.stringify(item),/John|example/);
});
