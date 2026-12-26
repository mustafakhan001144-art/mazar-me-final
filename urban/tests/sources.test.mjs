import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const c=vm.createContext({});
vm.runInContext(readFileSync(new URL('../src/MazarRadar.js',import.meta.url),'utf8'),c);
const feeds=c.mzRadarSources_(),now=Date.parse('2026-12-05T08:30:00Z'),date='2026-12-04';
const make=(feed,title,overrides={})=>c.mzRadarSignal_(feed,{date,title,url:'https://'+feed.host+'/article',...overrides},now);
const indexed=(feed,title,domain)=>make(feed,title,{url:'https://news.google.com/rss/articles/A-k1?oc=5',publisher:'https://'+domain});

test('fixed endpoints cover direct press and government, UN, international partners, finance, posts and replies',()=>{
  const urls=new Set(feeds.map(f=>f.url));
  assert.equal(urls.size,feeds.length);
  for(const url of urls){
    const parsed=new URL(url);
    assert.equal(parsed.protocol,'https:');
    assert.equal(parsed.username+parsed.password,'');
    assert.doesNotMatch(url,/api[_-]?key|token=|password=/i);
  }
  for(const kind of ['government','organization','press','funding','social','comments'])assert.ok(feeds.some(f=>(f.channel||f.kind)===kind));
});

test('municipality parses Solar Hijri, time elements and English dates; missing dates and cross-site links are rejected',()=>{
  const f=feeds.find(x=>x.format==='municipality');
  const html='<article>یکشنبه ۱۴۰۵/۹/۸ - ۹:۵۵<h2><a href="/dr/contract">اعلان اعطای قرارداد پروژه قیرریزی سرک ناحیۀ دوم</a></h2></article>'+
    '<article><time datetime="2026-12-03T14:30:00Z"></time><a href="/index.php/dr/park">داوطلبی پارک ناحیه هفتم</a></article>'+
    '<article>Fri, Dec 4 2026 8:00 AM<h2><a href="https://mazar-m.gov.af/dr/road">توقف ترافیک در ناحیه ۱۲</a></h2></article>'+
    '<article><a href="/dr/unknown">نبود تاریخ نشر در اطلاعیه</a></article>'+
    '<article>۱۴۰۵/۹/۸<a href="https://mazar-m.gov.af.example/dr/item">شکایت در مزارشریف</a></article>';
  const parsed=c.mzRadarParse_(f,html).map(r=>c.mzRadarSignal_(f,r,now));
  assert.equal(parsed.length,3);
  assert.equal(parsed[0].date,'2026-11-29');
  assert.equal(parsed[0].opportunity,false);
  assert.equal(parsed[1].opportunity,true);
  assert.equal(parsed[1].date,'2026-12-03');
  assert.equal(parsed[2].date,date);
  assert.deepEqual(Array.from(parsed,r=>r.district),['N02','N07','N12']);
  assert.ok(parsed.every(r=>r.scope==='مزارشریف'&&r.kind==='government'&&r.verification==='منبع مستقیم'));
  assert.throws(()=>c.mzRadarParse_(f,'<html>Access denied</html>'),/FORMAT/);
});

test('Afghanistan UN release is national context unless it names the city, without inferring a district',()=>{
  const f=feeds.find(x=>x.format==='unpress');
  const rows=c.mzRadarParse_(f,'<div>Press Release</div><div>04 December 2026</div><a href="/en/324475-new-funding">New funding pledged for water infrastructure in Balkh</a>'+
    '<div>03 December 2026</div><a href="/en/311234-city">Drinking water disruption in Afghanistan</a>');
  const first=c.mzRadarSignal_(f,rows[0],now),second=c.mzRadarSignal_(f,rows[1],now);
  assert.equal(first.url,'https://afghanistan.un.org/en/324475-new-funding');
  assert.equal(first.opportunity,false);
  assert.equal(first.scope,'بلخ');
  assert.equal(first.district,'');
  assert.equal(second.scope,'افغانستان');
  assert.equal(second.risk,false);
  assert.equal(second.emerging,false);
});

test('indexed searches validate publisher domains per category and label only possible opportunities',()=>{
  const un=feeds.find(x=>x.domains?.includes('unicef.org')),agencies=feeds.find(x=>x.domains?.includes('ungm.org'));
  const notice='Request for proposals for municipal water infrastructure in Afghanistan';
  assert.equal(indexed(agencies,notice,'www.ungm.org').opportunity,true);
  assert.equal(indexed(agencies,notice,'ungm.org.fake.example'),null);
  assert.equal(indexed(agencies,notice,'fakeungm.org'),null);
  assert.equal(indexed(agencies,notice,'procurement-notices.undp.org').confidence,'پایین');
  assert.equal(indexed(un,notice,'www.unicef.org').kind,'organization');
  assert.equal(indexed(un,notice,'other.example'),null);
  assert.equal(indexed(un,notice,'badunicef.org'),null);
  assert.equal(indexed(agencies,'Municipal grants awarded to Paris','www.ungm.org'),null);
  assert.equal(indexed(agencies,'Call for proposals for urban drainage','www.ungm.org').scope,'جهانی');
});

test('public Mastodon replies retain no raw text, personal links or account names and exclude restricted posts',()=>{
  const f=feeds.find(x=>x.format==='mastodon');
  const status={id:'118981117101425056',visibility:'public',created_at:date,in_reply_to_id:'98765',
    content:'<p>Criticism of Mazar-i-Sharif municipality road maintenance from Alice +93123456789</p>',
    account:{username:'Alice'},url:'https://mastodon.social/@Alice/118981117101425056'};
  const rows=c.mzRadarParse_(f,JSON.stringify([status,{...status,visibility:'private'},{...status,visibility:'unlisted'},
    {...status,sensitive:true},{...status,reblog:status},{...status,id:'x?post=3'}]));
  assert.equal(rows.length,1);
  const item=c.mzRadarSignal_(f,rows[0],now);
  assert.equal(item.url,'https://mastodon.social/web/statuses/118981117101425056');
  assert.equal(item.risk,true);
  assert.equal(item.confidence,'پایین');
  assert.equal(item.publishers,0);
  assert.equal(item.social,true);
  assert.doesNotMatch(JSON.stringify(item),/Alice|123456789|maintenance|98765/);
  assert.equal(make(f,'Water crisis in Afghanistan'),null);
});

test('emerging issue accounts for prior week, syndicated titles, aligned domains, city scope and public replies',()=>{
  const direct=feeds.find(x=>x.channel==='press'&&x.host==='amu.tv'),press=feeds.find(x=>x.kind==='press'&&x.domains.length===0);
  const a=make(direct,'Mazar-e-Sharif municipality faces water shortage in District 8');
  const b=indexed(press,'Mazar-i-Sharif water supply crisis','amu.tv');
  const other=make(feeds[0],'Mazar-i-Sharif residents complain about drinking water shortage');
  const social=make(feeds.find(x=>x.kind==='social'),'Mazar-i-Sharif water complaints');
  const repeat=items=>c.mzRadarPulse_(c.mzRadarRank_(items),now).find(x=>x.url===a.url);
  assert.equal(a.district,'N08');
  assert.equal(repeat([a,b,social]).emerging,false);
  assert.equal(repeat([a,b,social,other]).publishers,2);
  assert.equal(repeat([a,b,social,other]).emerging,true);
  assert.equal(repeat([a,b,social,other]).confidence,'متوسط');
  assert.equal(repeat([a,{...other,title:a.title+' - UN News'}]).emerging,false);
  assert.equal(repeat([a,other,{...a,date:'2026-11-25',url:a.url+'/old',title:a.title+' earlier'},
    {...other,date:'2026-11-25',url:other.url+'/old',title:other.title+' earlier'}]).emerging,false);
});

test('localized reputation signals stay separate from positive, unrelated or missing observations',()=>{
  for(const title of ['انتقاد از مدیریت کثافات شاروالی مزار شریف در ناحیه هشتم','د مزار ښاروالۍ د سړکونو په کار نیوکه','Mazar-i-Sharif municipality accused of corruption','Жалобы на дороги в Мазари-Шарифе']){
    const item=make(feeds[0],title);
    assert.equal(item?.risk,true,title);
    assert.equal(item?.priority,'عاجل',title);
  }
  const positive=make(feeds[0],'استقبال شهروندان از سرسبزی مزار شریف');
  assert.equal(positive.sentiment,'نشانهٔ رضایت');
  assert.equal(positive.risk,false);
  assert.equal(positive.district,'');
  assert.equal(make(feeds[0],'Mazar Municipality opens a park in District 6').district,'N06');
  assert.equal(make(feeds[0],'Mazar Municipality opens roads in N06 and N08').district,'');
  assert.equal(make(feeds[0],'سرک ناحیه دوم و سوم شاروالی شهر مزار').district,'');
  assert.equal(make(feeds[0],'Football tournament in Mazar-i-Sharif'),null);
  assert.equal(make(feeds[0],'Traffic crisis in another country'),null);
});

test('non-infrastructure uses of channel are filtered without suppressing real drainage',()=>{
  const feed=feeds.find(x=>x.kind==='government');
  const text='مؤثریت کانال های بازاریابی محصولات بادام در ولایت بلخ';
  assert.equal(indexed(feed,text,'journals.edu.gov.af'),null);
  assert.equal(indexed(feed,'مزارشریف کانال تلگرامی','example.gov.af'),null);
  assert.equal(indexed(feed,'کار ترمیم کانال دشت شور مزارشریف','mazar-m.gov.af').topic,'آب و آبرو');
  assert.equal(c.mzRadarKeep_({topic:'آب و آبرو',title:text}),false);
});
test('an unreachable official website cannot erase an unrelated UN release or misalign sources',()=>{
  const local=feeds.find(x=>x.format==='municipality'),un=feeds.find(x=>x.format==='unpress');
  const raw='<div>03 December 2026</div><a href="/en/311234-city">Drinking water disruption in Afghanistan</a>';
  c.UrlFetchApp={fetchAll:reqs=>{
    if(reqs.some(r=>r.url===local.url))throw Error('timeout');
    return reqs.map(r=>({getResponseCode:()=>r.url===un.url?200:503,getContent:()=>[1],getContentText:()=>raw}));
  }};
  const result=c.mzRadarCollect_(now);
  assert.equal(result.healthy,1);
  assert.equal(result.feeds.find(f=>f.source===un.source).count,1);
  assert.equal(result.feeds.find(f=>f.source===local.source).status,'OFFLINE');
  assert.equal(result.items[0].source,un.source);
});
