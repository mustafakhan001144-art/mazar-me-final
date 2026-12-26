/** Private, read-only public-signal processing. No external request is built from municipal records.
 * The management dashboard may offer review. Nothing in a feed can initiate a municipal action.
 * Results are bounded snapshots of public headlines, not evidence of a verified local event.
 */
function mzRadarSources_() {
  // Only fixed public queries. A search operator does not authenticate the publisher.
  const news = (source,q,kind,domains=[]) => ({source,kind,host:'news.google.com',domains,
    url:'https://news.google.com/rss/search?q='+encodeURIComponent(q+' when:14d')+'&hl=en-US&gl=US&ceid=US:en'});
  const social = q => ({source:'Bluesky · '+q,kind:'social',host:'bsky.app',term:q,
    url:'https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?limit=40&sort=latest&q='+encodeURIComponent(q)});
  const direct = (source,url,channel,format='rss') => ({source,url,host:mzRadarHost_(url),kind:'direct',channel,format});
  const donors=['un.org','undp.org','unhabitat.org','worldbank.org','adb.org','greenclimate.fund'];
  const agencies=['un.org','unicef.org','undp.org','unhabitat.org','unops.org','unhcr.org','wfp.org','who.int'];
  const partners=['worldbank.org','adb.org','ifrc.org','iom.int','icrc.org','reliefweb.int'];
  const notices=['ungm.org','procurement-notices.undp.org','unops.org'];
  const sites=domains=>'('+domains.map(d=>'site:'+d).join(' OR ')+')';
  const city='("Mazar-i-Sharif" OR "Mazar-e-Sharif" OR "مزارشریف" OR "مزار شریف" OR Balkh)';
  return [
    direct('UN News','https://news.un.org/feed/subscribe/en/news/region/asia-pacific/feed/rss.xml','organization'),
    news('Pajhwok',city+' site:pajhwok.com','press',['pajhwok.com']),
    news('TOLOnews',city+' site:tolonews.com','press',['tolonews.com']),
    news('اعلانات دولتی',city+' site:gov.af','government',['gov.af']),
    news('اخبار شهری','"Mazar-i-Sharif" OR "Mazar-e-Sharif" OR "شاروالی مزارشریف" OR "مزار ښاروالۍ"','press'),
    news('فراخوان‌های بین‌المللی','("call for proposals" OR "municipal grants" OR "call for applications") (urban OR city OR climate) '+sites(donors),'funding',donors),
    direct('شاروالی مزارشریف','https://mazar-m.gov.af/dr','government','municipality'),
    direct('ملل متحد در افغانستان','https://afghanistan.un.org/en/press-centre/press-releases','organization','unpress'),
    news('نشرات رسمی شاروالی','site:mazar-m.gov.af (شاروالی OR ښاروالۍ OR municipality)','government',['mazar-m.gov.af']),
    news('پروژه‌های انکشافی افغانستان','(Afghanistan OR Balkh) (municipal OR urban OR sanitation OR drainage) '+sites(partners),'organization',partners),
    news('آریانا نیوز',city+' site:ariananews.af','press',['ariananews.af']),
    direct('خامه پرس','https://www.khaama.com/feed/','press'),
    direct('آمو','https://amu.tv/feed/','press'),
    news('بلخ و مزارشریف','("مزار شریف" OR "مزارشریف" OR "بلخ") (شاروالی OR ښاروالۍ OR سرک OR سړک OR تنظیف OR ترافیک)','press'),
    news('نهادهای ملل متحد',city+' '+sites(agencies),'organization',agencies),
    news('نهادهای انکشافی و بشردوستانه',city+' '+sites(partners),'organization',partners),
    news('تدارکات ملل متحد','(Afghanistan OR Balkh OR Mazar) (tender OR procurement OR bid OR proposal) '+sites(notices),'funding',notices),
    social('مزارشریف'),
    {source:'Mastodon · Mazar-i-Sharif',kind:'social',format:'mastodon',host:'mastodon.social',
      url:'https://mastodon.social/api/v1/timelines/tag/mazarisharif?limit=30'},
    {source:'Hacker News · public discussion',kind:'comments',host:'news.ycombinator.com',
      url:'https://hn.algolia.com/api/v1/search_by_date?tags=comment&hitsPerPage=30&query=Mazar-i-Sharif'},
    {source:'Mastodon · Afghanistan',kind:'social',format:'mastodon',host:'mastodon.social',
      url:'https://mastodon.social/api/v1/timelines/tag/afghanistan?limit=30'}
  ];
}

function mzRadarClean_(value) {
  return String(value||'').slice(0,1500).replace(/<[^>]*>/g,' ').replace(/&(?:amp|nbsp|lt|gt|quot|apos|#\d+);/gi,' ')
    .replace(/[\x00-\x1f\x7f\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,' ').replace(/\s+/g,' ').trim();
}
function mzRadarNorm_(value) {
  return mzRadarClean_(value).toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u064b-\u065f\u0640]/g,'')
    .replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15)).replace(/[-‐‑–—./،,:;&()]+/g,' ').replace(/\s+/g,' ').trim();
}
function mzRadarHost_(url) {
  if(typeof url!=='string'||url.length>950||/[\s\\<>"'\x00-\x1f\x7f\u202a-\u202e]/.test(url))return '';
  const match=/^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,63})(?:[/?#]|$)/i.exec(url);
  return match?match[1].toLowerCase().replace(/^www\./,''):'';
}
function mzRadarPublisher_(feed,row) {
  if(mzRadarHost_(row.url)!==feed.host)return '';
  if(feed.kind==='direct'||feed.kind==='social'||feed.kind==='comments')return feed.source;
  if(!/^https:\/\/news\.google\.com\/rss\/articles\/[A-Za-z0-9_-]+(?:[?][A-Za-z0-9_=&%.-]+)?$/.test(row.url))return '';
  const publisher=mzRadarHost_(row.publisher);
  if(!publisher||feed.kind==='government'&&!/\.gov\.af$/.test(publisher))return '';
  if(feed.domains.length&&!feed.domains.some(d=>publisher===d||publisher.endsWith('.'+d)))return '';
  return publisher;
}

// The municipal bulletin mixes Solar Hijri and English dates. Round-trip the date
// through the Persian calendar; never substitute the scrape time for a missing date.
function mzRadarPublished_(html) {
  const text=mzRadarClean_(html.replace(/<time\b[^>]*\bdatetime=["'](\d{4}-\d\d-\d\d)[^"']*["'][^>]*>/gi,' $1 '))
    .replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15));
  const iso=text.match(/\b20\d\d-\d\d-\d\d\b/);
  if(iso)return iso[0];
  const day=text.match(/\b(?:\d{1,2} [A-Za-z]{3,9} 20\d\d|[A-Za-z]{3,9} \d{1,2},? 20\d\d)\b/);
  if(day&&Number.isFinite(Date.parse(day[0]+' GMT')))return day[0]+' GMT';
  const parts=text.match(/\b(14\d\d)\/(\d{1,2})\/(\d{1,2})\b/);
  if(!parts||typeof Intl==='undefined')return '';
  const [year,month,date]=parts.slice(1).map(Number);
  const calendar=new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{timeZone:'UTC',month:'numeric',day:'numeric',year:'numeric'});
  const offset=(month-1)*30+Math.min(month-1,6)+date-1;
  for(let base=19;base<=22;base++){
    const candidate=new Date(Date.UTC(year+621,2,base+offset));
    if(calendar.format(candidate).split(' ')[0]===month+'/'+date+'/'+year)return candidate.toISOString().slice(0,10);
  }
  return '';
}
function mzRadarBulletins_(feed,body) {
  const rows=[],un=feed.format==='unpress';
  // Both official pages publish the date immediately before the linked heading.
  const anchors=/<a\b[^>]{0,1800}?\bhref\s*=\s*["']([^"']{1,950})["'][^>]{0,1500}>([\s\S]{1,3000}?)<\/a\s*>/gi;
  let m,last=0;
  while((m=anchors.exec(body))&&rows.length<45){
    const url=(m[1].startsWith('/')?'https://'+feed.host:'')+m[1].replace(/&amp;/g,'&');
    if(mzRadarHost_(url)!==feed.host)continue;
    const path=url.replace(/^https:\/\/[^/]+/,'');
    if(un?!/^\/en\/\d{4,}-/.test(path):!/^\/(?:index\.php\/)?(?:dr|ps|en)\/[^/]/.test(path))continue;
    const title=mzRadarClean_(m[2]);
    if(title.length<12)continue;
    const date=mzRadarPublished_(body.slice(Math.max(last,m.index-1100),m.index));
    last=anchors.lastIndex;
    if(date)rows.push({url,title,date});
  }
  if(!rows.length)throw Error('FORMAT');
  return rows;
}

function mzRadarParse_(feed,body) {
  if(typeof body!=='string'||body.length>700000)throw Error('SIZE');
  if(feed.format==='municipality'||feed.format==='unpress')return mzRadarBulletins_(feed,body);
  if(feed.format==='mastodon'){
    const statuses=JSON.parse(body);
    if(!Array.isArray(statuses))throw Error('FORMAT');
    return statuses.slice(0,30).filter(x=>x?.visibility==='public'&&!x.reblog&&!x.sensitive&&/^\d{1,24}$/.test(x.id)).map(x=>({
      title:x.content,date:x.created_at,reply:!!x.in_reply_to_id,url:'https://mastodon.social/web/statuses/'+x.id}));
  }
  if(feed.kind==='comments'){
    const list=JSON.parse(body).hits;
    if(!Array.isArray(list))throw Error('FORMAT');
    return list.filter(x=>/^[0-9]{1,15}$/.test(x?.objectID)).slice(0,30).map(x=>({
      title:x.comment_text,date:x.created_at,reply:true,url:'https://news.ycombinator.com/item?id='+x.objectID}));
  }
  if(feed.kind==='social'){
    const p=JSON.parse(body);
    if(!Array.isArray(p.posts))throw Error('FORMAT');
    // No author, handle, account ID, profile, or citizen text leaves the processing step.
    return p.posts.slice(0,40).map(x=>({title:x?.record?.text,date:x?.record?.createdAt,reply:!!x?.record?.reply,
      url:'https://bsky.app/search?q='+encodeURIComponent(feed.term)+'&sort=latest'}));
  }
  if(/<!\s*(?:ENTITY|DOCTYPE)\b/i.test(body))throw Error('UNSAFE_XML');
  const channel=XmlService.parse(body).getRootElement().getChild('channel');
  if(!channel)throw Error('FORMAT');
  return channel.getChildren('item').slice(0,85).map(item=>({
    title:item.getChildText('title'), date:item.getChildText('pubDate'),url:item.getChildText('link'),
    publisher:item.getChild('source')?.getAttribute('url')?.getValue()||''
  }));
}

function mzRadarDistrict_(text) {
  // A shared or ambiguous mention is not a routing instruction.
  const words=['اول','دوم','سوم','چهارم','پنجم','ششم','هفتم','هشتم','نهم','دهم','یازدهم','دوازدهم'];
  const refs=/(?:ناحی[هۀ] *(?:ی |شماره )?|\b(?:district|nahia|nahiya|pd) *|\bn(?=\d))([^ ]+)/g;
  const districts=new Set();
  let ref;
  while((ref=refs.exec(text))){
    const n=/^(1[0-2]|0?[1-9])$/.test(ref[1])?Number(ref[1]):words.indexOf(ref[1])+1;
    if(!n)continue;
    const next=text.slice(refs.lastIndex).match(/^ (?:و |تا |and |to )?([^ ]+)/)?.[1];
    if(words.includes(next)||/^(1[0-2]|0?[1-9])$/.test(next))return '';
    districts.add('N'+String(n).padStart(2,'0'));
  }
  return districts.size===1?[...districts][0]:'';
}

function mzRadarRelevantText_(text){
  // Marketing, broadcast and messaging channels are not physical infrastructure.
  return text.replace(/کانال(?: *های?)? *(?:بازاریابی|فروش|توزیع محصولات|یوتیوب|تلگرام|واتساپ|تلویزیون|انترنت|خبری|رسانه|نشراتی|ارتباطی)/g,' ')
    .replace(/\b(?:sales|marketing|media|youtube|news|broadcast|telegram|communication|distribution) channels?\b/g,' ');
}
function mzRadarSignal_(feed,row,now) {
  const source=mzRadarPublisher_(feed,row);
  const stamp=Date.parse(String(row.date||''));
  if(!source||!Number.isFinite(stamp)||stamp>now+600000||now-stamp>14*86400000)return null;
  const cleaned=mzRadarClean_(row.title),text=mzRadarRelevantText_(mzRadarNorm_(cleaned));
  const local=feed.format==='municipality'||/(?:مزار\s*(?:شریف|ښاروال|شاروال)|شاروالی (?:شهر )?مزار(?: |$)|\bmazar\s*(?:(?:i\s*|e\s*)?sharif|municipality|city)\b|\bmayor of mazar\b|мазари? шариф|мозори шариф|\bmozori sharif\b)/.test(text);
  const balkh=/(?:بلخ|\bbalkh\b|балх)/.test(text);
  const national=feed.format==='unpress'||/(?:افغانستان|\bafghanistan\b|афганистан)/.test(text);
  const scope=local?'مزارشریف':balkh?'بلخ':national?'افغانستان':'جهانی';
  const social=feed.kind==='social'||feed.kind==='comments';
  const reputation=/(?:اعتراض|انتقاد|فساد|رشوه|اختلاس|سوء مدیریت|بی توجهی|نارضایتی|نیوکه|بډې|жалоб|коррупц|\b(?:mismanagement|critici[sz]\w*|allegations?|corruption|bribery|fraud|negligence|protests?|outrage)\b)/.test(text);
  const issue=reputation||/(?:کمبود|شکایت|تأخیر|تاخیر|مسدود|خطر|تخلف|حادثه|بحران|نگرانی|ستونز|ځنډ|زیان|اندیښ|нехватк|задержк|\b(?:shortage|delays?|complaints?|complain|blocked|crisis|disruption|risk|damage|unsafe|concerns?|failure|broken|outage)\b)/.test(text);
  const hazard=/(?:سیلاب|سیل |زلزله|زمین لرزه|آتش سوزی|سقوط|سېلاب|اورلګېد|наводнени|землетрясен|\b(?:flood(?:ing|s)?|earthquake|fire|collapse|landslide)\b)/.test(text);
  const closed=/(?:اعطای قرارداد|عقد قرارداد|ختم داوطلبی|منقضی|\b(?:cancelled|canceled|closed|expired|awarded|pledged|wins?|won|received|approved|secured)\b)/.test(text);
  const opportunity=!social&&!closed&&/(?:فراخوان|داوطلبی|گرنت|تمویل|داوطلبۍ|بلاعوض|\b(?:grants?|funding|tenders?|procurement|call for (?:proposals|applications|projects)|request for (?:proposals?|quotations?)|financing|bids?)\b)/.test(text);
  const topic=[
    ['آب و آبرو',/(?:آبرو|کانال|آب رسانی|آبرسانی|آشامیدنی|فاضلاب|اوبو|водоснабж|\b(?:canal|water|sanitation|drainage|sewer)\b)/],
    ['سرک و ترانسپورت',/(?:سرک|جاده|پیاده رو|ترافیک|ترافیکي|قیرریزی|سړک|ټرانسپورټ|дорог|транспорт|\b(?:roads?|transit|transport|streets?|traffic|bridge|pavement|potholes?)\b)/],
    ['تنظیف و محیط زیست',/(?:کثافات|تنظیف|زباله|آلودگی|فضای سبز|سرسبزی|چاپېریال|کثافاتو|мусор|\b(?:climate|pollution|waste|cleaning|garbage|recycling|resilience)\b)/],
    ['ساختمان و زمین',/(?:ساختمان|غصب زمین|املاک|تعمیر|ځمک|строительств|\b(?:housing|land|buildings?|construction)\b)/],
    ['بازار و تنظیم شهری',/(?:دست ?فروش|کراچی ها|لوحه|تبلیغات|دکان|مارکیت|پلورونک|\b(?:vendors?|signage|billboards?|markets?)\b)/],
    ['خدمات شهری',/(?:شاروال|شهردار|شهری|شهروند|ښاروال|ښاری|муниципал|мэрия|\b(?:municipal(?:ity|ities)?|urban|city|cities|mayor|infrastructure|local government)\b)/]
  ].find(t=>t[1].test(text))?.[0]||'';
  const official=feed.kind==='government'||feed.kind==='organization'||feed.channel==='government'||feed.channel==='organization';
  if(!text||!(local&&(topic||issue||hazard||opportunity||feed.format==='municipality')||
    !social&&(balkh||national)&&(topic||hazard)&&(issue||hazard||opportunity||official)||
    feed.kind==='funding'&&topic&&opportunity))return null;
  const risk=local&&(reputation||issue&&/(?:شاروال|شهردار|ښاروال|municipal|mayor|мэрия)/.test(text));
  const category=hazard?'هشدار احتمالی':opportunity?'فرصت و فراخوان':issue?'مشکل گزارش‌شده':social?'دیدگاه عمومی':'خبر و اطلاعیه';
  const priority=local&&(hazard||issue)?'عاجل':local||hazard||opportunity?'مهم':'عادی';
  const sentiment=issue||hazard?'نشانهٔ نگرانی':/(?:رضایت|استقبال|خوشحال|قدردانی|بریا|ستاینه|\b(?:welcome|praise|satisfied|success)\b)/.test(text)?'نشانهٔ رضایت':'نامشخص';
  const action=hazard?'گزارش را با مرجع مسئول اضطرار بررسی کنید.':opportunity?'شرایط اشتراک، مهلت و مرجع اصلی را بررسی کنید.':
    risk?'اصل ادعا و پاسخ ادارهٔ مسئول را پیش از اطلاع‌رسانی بررسی کنید.':
    issue?'با گزارش ناحیه و شواهد ساحوی مقایسه کنید.':'ارتباط با برنامه‌های شاروالی را بررسی کنید.';
  const direct=feed.kind==='direct';
  const verification=social?'دیدگاه تأییدنشده':direct?'منبع مستقیم':'دامنهٔ درج‌شده در خبرخوان';
  const reason=social?(feed.term?'دیدگاه تأییدنشده است. پیوند به جستجوی عمومی است.':'نظر عمومی، تأییدنشده.'):
    direct?'عنوان از نشر مستقیم مرجع است. محتوا نیاز به تأیید دارد.':'دامنهٔ ناشر در خبرخوان درج شده است. اصل خبر را بررسی کنید.';
  return {title:social?(row.reply?'پاسخ عمومی':'نشر عمومی')+' در مورد '+(topic||category):cleaned.replace(/[^\s@]+@[^\s@]+|(?:[+۰-۹٠-٩0-9][۰-۹٠-٩0-9 .()-]{6,}[۰-۹٠-٩0-9])/g,'…').slice(0,165),
    url:row.url,source,date:new Date(stamp).toISOString().slice(0,10),category,topic:topic||'رویداد محلی',priority,confidence:direct?'متوسط':'پایین',
    sentiment,action,reason:scope+' — '+reason,scope,kind:feed.channel||feed.kind,district:local?mzRadarDistrict_(text):'',
    risk,verification,social,opportunity,publishers:social?0:1,emerging:false};
}

function mzRadarRank_(rows) {
  const index=new Map(),urls=new Set();
  const weight={'عاجل':3,'مهم':2,'عادی':1};
  for(const row of rows) {
    // Redacted comments sharing a public search link are grouped by theme and day.
    const key=row.social?'comment:'+row.source+row.date+row.title+row.sentiment+row.scope+row.district:mzRadarNorm_(row.title.replace(/\s+-\s+[^-]{1,45}$/,''));
    const old=index.get(key);
    if(old&&(old.confidence==='متوسط'||row.confidence!=='متوسط')||!row.social&&urls.has(row.url))continue;
    index.set(key,row);urls.add(row.url);
  }
  return [...index.values()].sort((a,b)=>weight[b.priority]-weight[a.priority]||Number(b.risk)-Number(a.risk)||b.date.localeCompare(a.date)||a.source.localeCompare(b.source));
}
function mzRadarPulse_(rows,now) {
  // Compare two seven-day windows of available headlines. Syndication and repeated
  // public comments do not count as independent verification of a local event.
  const aliases=new Map(mzRadarSources_().filter(f=>f.kind==='direct').map(f=>[f.source,f.host]));
  const today=Date.parse(new Date(now).toISOString().slice(0,10));
  const weight={'عاجل':3,'مهم':2,'عادی':1};
  const byTheme=new Map(),key=x=>x.category+'\n'+x.topic;
  for(const x of rows){
    if(x.social||x.scope!=='مزارشریف')continue;
    const age=today-Date.parse(x.date);
    if(age>=14*86400000)continue;
    if(!byTheme.has(key(x)))byTheme.set(key(x),[new Set(),new Set()]);
    byTheme.get(key(x))[age>=7*86400000?1:0].add(aliases.get(x.source)||x.source);
  }
  return rows.map(x=>{
    if(x.social||x.scope!=='مزارشریف'||today-Date.parse(x.date)>=7*86400000)return x;
    const [week,previous]=byTheme.get(key(x));
    if(week.size<2)return x;
    const emerging=week.size>previous.size&&(x.sentiment==='نشانهٔ نگرانی');
    return {...x,publishers:week.size,emerging,reason:x.reason+' در این موضوع طی هفت روز '+week.size+' ناشر دیده شد. تکرار خبر، تأیید رویداد نیست.'};
  }).sort((a,b)=>weight[b.priority]-weight[a.priority]||Number(b.emerging)-Number(a.emerging)).slice(0,20);
}
function mzRadarCollect_(now) {
  const sources=mzRadarSources_(),items=[],feeds=[];
  const requests=sources.map(f=>({url:f.url,timeoutSeconds:5,method:'get',followRedirects:false,muteHttpExceptions:true,validateHttpsCertificates:true}));
  const replies=Array(requests.length-1).fill(null),started=Date.now();
  function fetchGroup(batch,offset){
    if(!batch.length||Date.now()-started>16000)return;
    try{
      const result=UrlFetchApp.fetchAll(batch);
      for(let j=0;j<batch.length;j++)replies[offset+j]=result[j];
    }catch(_){
      if(batch.length===1)return;
      const mid=Math.ceil(batch.length/2);
      fetchGroup(batch.slice(0,mid),offset);
      fetchGroup(batch.slice(mid),offset+mid);
    }
  }
  // Timeout of a single government web server must never discard a reachable UN bulletin.
  const slow=sources.findIndex(f=>f.format==='municipality');
  if(slow<0)fetchGroup(requests,0);
  else{
    const ordered=requests.slice(),isolated=ordered.splice(slow,1);
    fetchGroup(ordered,0);
    replies.splice(slow,0,null);
    fetchGroup(isolated,slow);
  }
  sources.forEach((feed,i)=>{
    let status='OFFLINE',count=0;
    try{
      const res=replies[i];
      if(!res)throw Error('NETWORK');
      const code=res.getResponseCode();
      if(code!==200){status='HTTP '+code;throw Error('SOURCE');}
      status='FORMAT';
      if(res.getContent().length>700000){status='SIZE';throw Error('SIZE');}
      const raw=mzRadarParse_(feed,res.getContentText('UTF-8'));
      for(const x of raw){const item=mzRadarSignal_(feed,x,now);if(item){items.push(item);count++;}}
      status='OK';
    }catch(_){}
    feeds.push({source:feed.source,kind:feed.channel||feed.kind,status,count});
  });
  return {asOf:new Date(now).toISOString(),feeds,healthy:feeds.filter(f=>f.status==='OK').length,checked:feeds.length,items:mzRadarPulse_(mzRadarRank_(items),now)};
}
function mzRadarPack_(data) {
  // One property update, under the Apps Script 9 KB per-value limit including UTF-8.
  const packet={...data,items:[]};
  for(const item of data.items){
    packet.items.push(item);
    if(encodeURIComponent(JSON.stringify(packet)).replace(/%[0-9A-F]{2}/g,'x').length>8200)packet.items.pop();
  }
  return JSON.stringify(packet);
}
function mzRadarAdmin_(ctx) {
  return !!(ctx&&ctx.admin===true&&ctx.user?.role==='admin'&&ctx.user.active==='yes'&&ctx.config?.mode==='live'&&ctx.config.book&&
    ctx.user.email&&ctx.user.email===ctx.config.owner);
}
// Two bounded generations. Publish the manifest only after every chunk was written.
function mzRadarKey_(config){return 'MZ_RADAR_V2_'+config.book;}
function mzRadarBytes_(text){return encodeURIComponent(text).replace(/%[0-9A-F]{2}/g,'x').length;}
function mzRadarRead_(props,key){
  try{
    const manifest=JSON.parse(props.getProperty(key)||'null');
    if(!manifest||!Number.isInteger(manifest.chunks)||manifest.chunks<1||manifest.chunks>12)return null;
    const parts=[];
    for(let i=0;i<manifest.chunks;i++){
      const part=JSON.parse(props.getProperty(key+'_'+manifest.slot+'_'+i));
      if(part.at!==manifest.asOf)return null;
      parts.push(...part.rows);
    }
    return {...manifest,items:parts};
  }catch(_){return null;}
}
function mzRadarWrite_(props,key,data){
  let slot=1;
  try{if(JSON.parse(props.getProperty(key)||'null')?.slot===1)slot=0;}catch(_){}
  const {items,...header}=data,values={};
  const chunks=[[]],pack=rows=>JSON.stringify({at:data.asOf,rows});
  for(const item of items){
    const rows=chunks[chunks.length-1];
    if(mzRadarBytes_(pack(rows.concat(item)))<=7950)rows.push(item);
    else if(chunks.length<12&&mzRadarBytes_(pack([item]))<=7950)chunks.push([item]);
    else header.limited=true;
  }
  chunks.forEach((rows,i)=>values[key+'_'+slot+'_'+i]=pack(rows));
  const manifest=JSON.stringify({...header,slot,chunks:chunks.length});
  if(mzRadarBytes_(manifest)>8200)throw Error('RADAR_HEADER');
  if(props.setProperties)props.setProperties(values);
  else for(const k of Object.keys(values))props.setProperty(k,values[k]);
  props.setProperty(key,manifest);
  return {...header,items:chunks.flat()};
}
function mzRadarView_(ctx){
  if(!mzRadarAdmin_(ctx))return null;
  const empty={asOf:'',checked:0,healthy:0,scheduled:false,items:[],feeds:[],stale:true,needsRefresh:true};
  try{
    const saved=mzRadarRead_(PropertiesService.getScriptProperties(),mzRadarKey_(ctx.config));
    if(!saved)return empty;
    const age=Date.now()-Date.parse(saved.asOf);
    const data={...saved,stale:!saved.healthy||age>6*3600000,needsRefresh:saved.collector!==3||!Number.isFinite(age)||age>4*3600000};
    if(saved.collector!==3)data.items=data.items.filter(mzRadarKeep_);
    if(ctx.book){
      try{
        const log=mzRadarTab_(ctx.book,'reviews',false);
        const reviews=mzRadarReviews_(log);
        for(const x of data.items)x.review=reviews.get(x.id)||null;
      }catch(_){data.reviewError=true;}
    }
    return data;
  }catch(_){return {...empty,needsRefresh:false};}
}
function mzRadarRefresh_(ctx){
  if(!mzRadarAdmin_(ctx))return null;
  return mzRadarWorker_(ctx.config,false);
}
function mzRadarDaily_(){
  const c=config_();requireOwner_(c,true);
  if(c.mode!=='live')return;
  try{if(typeof muComplaintsSync_==='function')muComplaintsSync_();}catch(_){console.warn('Complaint sync unavailable');}
  return mzRadarWorker_(c,true);
}
function mzRadarInterval_(){
  const c=config_();requireOwner_(c,true);
  if(c.mode==='live')return mzRadarWorker_(c,false);
}
function mzRadarKeep_(x){
  const text=mzRadarNorm_(x.title);
  return x.topic!=='آب و آبرو'||mzRadarRelevantText_(text)===text;
}
function mzRadarWorker_(config,daily){
  if(config.mode!=='live'||!config.book)return null;
  const props=PropertiesService.getScriptProperties(),key=mzRadarKey_(config);
  const lock=LockService.getScriptLock(),now=Date.now(),claim=String(now+10*60000);
  const last=()=>mzRadarRead_(props,key);
  if(!lock.tryLock(1500))return last();
  let scheduled=false,interval=false,previous;
  try{
    previous=last();
    if((Number(props.getProperty(key+'_claim'))||0)>now||previous?.collector===3&&now-Date.parse(previous.asOf)<(daily?0.25:1)*3600000)return previous;
    props.setProperty(key+'_claim',claim);
    try{
      const jobs=ScriptApp.getProjectTriggers(),has=name=>jobs.some(t=>t.getHandlerFunction()===name);
      scheduled=has('mzRadarDaily_')||!!ScriptApp.newTrigger('mzRadarDaily_').timeBased().atHour(6).everyDays(1).inTimezone('Asia/Kabul').create();
      interval=has('mzRadarInterval_')||!!ScriptApp.newTrigger('mzRadarInterval_').timeBased().everyHours(4).create();
    }catch(_){}
  }finally{lock.releaseLock();}
  try{
    // Fixed public queries only. No app lock while waiting for networks.
    const snapshot=mzRadarCollect_(now);
    snapshot.scheduled=scheduled;snapshot.interval=interval;snapshot.collector=3;
    for(const x of snapshot.items){
      if(typeof unSha_==='function')x.id='SIG-'+unSha_(JSON.stringify([x.source,x.url,x.date,x.title,...(x.social?[x.sentiment,x.scope,x.district]:[])])).slice(0,32);
    }
    const stillValid=(previous?.items||[]).filter(mzRadarKeep_).filter(x=>Date.parse(x.date)>=now-14*86400000);
    if(!snapshot.healthy&&stillValid.length){
      snapshot.items=stillValid;snapshot.retainedFrom=previous.retainedFrom||previous.asOf;
    }else if(stillValid.length){
      const seen=new Set(snapshot.items.map(x=>x.id));
      const missed=stillValid.filter(x=>x.id&&!seen.has(x.id)).map(x=>({...x,retained:x.retained||previous.asOf,emerging:false}));
      snapshot.items=snapshot.items.concat(missed).slice(0,60);
    }
    if(props.getProperty(key+'_claim')!==claim)return last();
    try{snapshot.persisted=mzRadarArchive_(config,snapshot);}
    catch(_){snapshot.persisted=false;console.warn('Radar archive unavailable');}
    const saved=mzRadarWrite_(props,key,snapshot);
    return {...saved,stale:!snapshot.healthy,needsRefresh:false};
  }finally{if(props.getProperty(key+'_claim')===claim)props.setProperty(key+'_claim','0');}
}
