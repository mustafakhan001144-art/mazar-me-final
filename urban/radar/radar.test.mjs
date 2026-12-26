import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.env.V139_CANDIDATE;if(!dir)throw Error('Missing built candidate');
const ctx=vm.createContext({});
vm.runInContext(readFileSync(join(dir,'MazarRadar.js'),'utf8'),ctx);
const now=Date.now(),date=new Date(now-86400000).toISOString();
const feeds=ctx.mzRadarSources_();
const make=(feed,title,publisher)=>ctx.mzRadarSignal_(feed,{title,date,url:'https://news.google.com/rss/articles/A-k1?oc=5',publisher:'https://'+publisher},now);
test('all requested source groups configured; keys not fabricated',()=>{
 assert.ok(feeds.length>=40);
 for(const check of ['NPA / AGEOPS','AOP','ACBAR · tender directory','Bakhtar / باختر','RTA Balkh','Al-Emarah · civil announcements','AVA Press','DABS / برشنا','Facebook · public index','X · public index','Telegram · public index','Sentinel-1 · catalogue','Sentinel-2 · catalogue','OpenStreetMap · recent edits'])
  assert.ok(feeds.some(x=>x.source===check),check);
 assert.equal(new Set(feeds.map(f=>f.url)).size,feeds.length);
 assert.ok(feeds.every(f=>new URL(f.url).protocol==='https:'));
 assert.ok(!feeds.some(f=>f.format==='firms'));
});
test('types and action distinct; supplier procurement is not grant; award is not signed contract',()=>{
 const f=feeds.find(f=>f.source==='تدارکات و اجاره شاروالی');
 for(const [title,cat] of [['Contract award notice for road in Mazar-i-Sharif','اعلان قرارداد'],['Tender for road construction in Mazar-i-Sharif','داوطلبی و تدارکات'],['Municipal lease in Mazar-i-Sharif','اجاره و مزایده'],['Project inauguration in Mazar-i-Sharif','پیشرفت و افتتاح پروژه'],['Road closure in Mazar-i-Sharif','اطلاعیه خدمات شهری']]){
  const item=make(f,title,'mazar-m.gov.af');
  assert.equal(item?.category,cat,title);assert.ok(item.action.length>20);
  assert.equal(item.opportunity,false);
 }
 assert.equal(make(f,'Tender in Mazar-i-Sharif','untrusted.example'),null);
});
test('indexed social posts are not verified official accounts and retain no raw citizen text',()=>{
 const f=feeds.find(f=>f.source==='Facebook · public index');
 const s=make(f,'Mazar-i-Sharif municipality road complaint from Alice alice@example.com','facebook.com');
 assert.equal(s.social,true);assert.equal(s.kind,'social');assert.equal(s.confidence,'پایین');
 assert.doesNotMatch(JSON.stringify(s),/Alice|alice@example/);
});
test('explicit municipal news date and safe links, no invented unknown date',()=>{
 const f=feeds.find(x=>x.source==='شاروالی · داوطلبی مستقیم');
 const body='<article><time datetime="'+date+'"></time><h2><a href="/index.php/node/3041">Municipal contract award announcement for drainage</a></h2></article><article><a href="/node/3042">Undated bid notice for new works</a></article>';
 const rows=ctx.mzRadarParse_(f,body);
 assert.equal(rows.length,1);assert.equal(rows[0].url,'https://mazar-m.gov.af/index.php/node/3041');
});
test('spatial metadata is bounded, valid and does not infer a violation',()=>{
 const stac=ctx.mzRadarMetadata_({format:'stac'},JSON.stringify({type:'FeatureCollection',features:[{properties:{datetime:date,'eo:cloud_cover':15}}]}));
 assert.equal(stac.count,1);assert.match(stac.detail,/15%/);
 assert.equal(ctx.mzRadarMetadata_({format:'osm'},'{"elements":[{"type":"count","tags":{"total":"12"}}]}').count,12);
 assert.throws(()=>ctx.mzRadarMetadata_({format:'osm'},'{"remark":"timeout","elements":[]}'));
 assert.equal(ctx.mzRadarMetadata_({format:'firms'},'latitude,longitude,brightness,acq_date\n36.7,67.1,120,2026-12-26').count,1);
 assert.throws(()=>ctx.mzRadarMetadata_({format:'firms'},'invalid key'));
 assert.equal(ctx.mzRadarMetadata_({format:'acbar'},'<a href="/en/site-rfq/123">Water network in Balkh</a><a href="/en/site-rfq/124">Kabul procurement</a>').count,1);
});
test('mixed successful and unavailable source results stay separate; archive manifest fits',()=>{
 ctx.UrlFetchApp={fetchAll:batch=>batch.map(req=>{
 const isStac=req.url.includes('stac.dataspace'),body=JSON.stringify({type:'FeatureCollection',features:[{properties:{datetime:date}}]});
 return {getResponseCode:()=>isStac?200:503,getContent:()=>[1],getContentText:()=>body};})};
 const snap=ctx.mzRadarCollect_(now);
 assert.equal(snap.checked,feeds.length);assert.equal(snap.healthy,2);
 assert.equal(snap.feeds.find(f=>f.source==='NASA FIRMS').status,'KEY REQUIRED');
 assert.equal(snap.feeds.find(f=>f.source==='Sentinel-1 · catalogue').count,1);
 assert.equal(snap.items.length,0);
 const map=new Map(),props={getProperty:k=>map.get(k)||null,setProperty:(k,v)=>map.set(k,v),setProperties:o=>Object.entries(o).forEach(([k,v])=>map.set(k,v))};
 ctx.mzRadarWrite_(props,'test',snap);
 assert.equal(ctx.mzRadarRead_(props,'test').checked,feeds.length);
});
