/** Private, read-only public-signal processing. No external request is built from municipal records.
 * The management dashboard may offer review. Nothing in a feed can initiate a municipal action.
 * Results are bounded snapshots of public headlines, not evidence of a verified local event.
 */
function mzRadarSources_() {
  const news = (source,q,kind) => ({source,kind,host:'news.google.com',
    url:'https://news.google.com/rss/search?q='+encodeURIComponent(q+' when:14d')+'&hl=en-US&gl=US&ceid=US:en'});
  const social = q => ({source:'Bluesky · '+q,kind:'social',host:'bsky.app',term:q,
    url:'https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?limit=40&sort=latest&q='+encodeURIComponent(q)});
  return [
    {source:'UN News',kind:'direct',host:'news.un.org',url:'https://news.un.org/feed/subscribe/en/news/region/asia-pacific/feed/rss.xml'},
    news('Pajhwok','(Mazar OR Balkh OR مزارشریف) site:pajhwok.com','press'),
    news('TOLOnews','(Mazar OR Balkh OR مزارشریف) site:tolonews.com','press'),
    news('اعلانات دولتی','("Mazar-i-Sharif" OR "Mazar-e-Sharif" OR "مزارشریف" OR Balkh) site:gov.af','government'),
    news('اخبار شهری','"Mazar-i-Sharif" OR "Mazar-e-Sharif" OR "شاروالی مزارشریف" OR "مزار ښاروالۍ"','press'),
    news('فراخوان‌های بین‌المللی','("call for proposals" OR "municipal grants" OR "call for applications") (urban OR city OR climate) (site:un.org OR site:undp.org OR site:unhabitat.org OR site:worldbank.org OR site:adb.org OR site:greenclimate.fund)','funding'),
    social('مزارشریف'),social('Mazar-i-Sharif'),
    {source:'Hacker News · public discussion',kind:'comments',host:'news.ycombinator.com',
      url:'https://hn.algolia.com/api/v1/search_by_date?tags=comment&hitsPerPage=30&query=Mazar-i-Sharif'}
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
  const match=/^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:[/?#]|$)/i.exec(url);
  return match?match[1].toLowerCase().replace(/^www\./,''):'';
}
function mzRadarPublisher_(feed,row) {
  if(mzRadarHost_(row.url)!==feed.host)return '';
  if(feed.kind==='direct'||feed.kind==='social'||feed.kind==='comments')return feed.source;
  if(!/^https:\/\/news\.google\.com\/rss\/articles\/[A-Za-z0-9_-]+(?:[?][A-Za-z0-9_=&%.-]+)?$/.test(row.url))return '';
  const publisher=mzRadarHost_(row.publisher);
  if(!publisher)return '';
  if(feed.kind==='government'&&!/\.gov\.af$/.test(publisher))return '';
  if(feed.kind==='funding'&&!/(^|\.)(un\.org|undp\.org|unhabitat\.org|worldbank\.org|adb\.org|greenclimate\.fund)$/.test(publisher))return '';
  return publisher;
}

function mzRadarParse_(feed,body) {
  if(typeof body!=='string'||body.length>700000)throw Error('SIZE');
  if(feed.kind==='comments'){
    const list=JSON.parse(body).hits;
    if(!Array.isArray(list))throw Error('FORMAT');
    return list.filter(x=>/^[0-9]{1,15}$/.test(x.objectID)).slice(0,30).map(x=>({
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

function mzRadarSignal_(feed,row,now) {
  const source=mzRadarPublisher_(feed,row);
  const stamp=Date.parse(String(row.date||''));
  if(!source||!Number.isFinite(stamp)||stamp>now+600000||now-stamp>14*86400000)return null;
  const cleaned=mzRadarClean_(row.title), text=mzRadarNorm_(cleaned);
  const local=/(?:مزار\s*(?:شریف|ښاروال|شاروال)|\bmazar\s*(?:i\s*|e\s*)?sharif\b)/i.test(text);
  const regional=/(?:بلخ|\bbalkh\b|افغانستان|\bafghanistan\b)/.test(text);
  const issue=/(?:کمبود|شکایت|تأخیر|تاخیر|مسدود|خطر|تخلف|حادثه|بحران|نارضایتی|نگرانی|اعتراض|ستونز|شکایتونه|ځنډ|زیان|انديښ|اندیښ|\b(?:shortage|delays?|complaints?|complain|blocked|crisis|protests?|disruption|risk|damage|unsafe|concerns?|failure|mismanagement)\b)/.test(text);
  const hazard=/(?:سیلاب|سیل |زلزله|زمین لرزه|آتش سوزی|سقوط|سېلاب|زلزله|اورلګېد|\b(?:flood(?:ing|s)?|earthquake|fire|collapse|landslide)\b)/.test(text);
  const opportunity=/(?:فراخوان|داوطلبی|گرنت|تمویل|اعلان قرارداد|داوطلبۍ|بلاعوض|\b(?:grants?|funding|tenders?|procurement|call for (?:proposals|applications|projects)|financing|bids?)\b)/.test(text);
  const topic=[
    ['آب و آبرو',/(?:آبرو|کانال|آب رسانی|آبرسانی|آشامیدنی|فاضلاب|اوبو|\b(?:canal|water|sanitation|drainage|sewer)\b)/],
    ['سرک و ترانسپورت',/(?:سرک|جاده|پیاده رو|ترافیک|سړک|ټرانسپورټ|\b(?:roads?|transit|transport|streets?|traffic|bridge|pavement)\b)/],
    ['تنظیف و محیط زیست',/(?:کثافات|تنظیف|زباله|آلودگی|فضای سبز|چاپېریال|کثافاتو|\b(?:climate|pollution|waste|cleaning|garbage|recycling|resilience)\b)/],
    ['ساختمان و زمین',/(?:ساختمان|زمین|املاک|ساختماني|ځمک|\b(?:housing|land|building|construction)\b)/],
    ['خدمات شهری',/(?:شاروالی|شهرداری|شهری|شهروند|ښاروال|ښاري|\b(?:municipal(?:ity|ities)?|urban|city|cities|mayor|infrastructure|local government)\b)/]
  ].find(t=>t[1].test(text))?.[0]||'';
  if(!text||!(local&&(topic||issue||hazard||opportunity)||regional&&(topic||hazard)&&(issue||hazard||opportunity||feed.kind==='government')||feed.kind==='funding'&&topic&&opportunity))return null;
  const social=feed.kind==='social'||feed.kind==='comments';
  const category=hazard?'هشدار محلی':opportunity?'فرصت و فراخوان':issue?'مشکل گزارش‌شده':social?'دیدگاه عمومی':'خبر و اطلاعیه';
  const priority=local&&(hazard||issue)?'عاجل':local||hazard||opportunity?'مهم':'عادی';
  const sentiment=issue||hazard?'نشانهٔ نگرانی':/(?:رضایت|استقبال|خوشحال|بریا|\b(?:welcome|praise|satisfied|success)\b)/.test(text)?'نشانهٔ رضایت':'نامشخص';
  const scope=local?'مزارشریف':regional?'منطقه یا افغانستان':'جهانی';
  const action=hazard?'گزارش را با مرجع مسئول اضطرار بررسی کنید.':opportunity?'شرایط اشتراک، مهلت و مرجع اصلی را بررسی کنید.':
    issue?'با گزارش ناحیه و شواهد ساحوی مقایسه کنید.':'ارتباط با برنامه‌های شاروالی را بررسی کنید.';
  const direct=feed.kind==='direct';
  const reason=feed.kind==='comments'?'نظر عمومی، تأییدنشده.':social?'گفت‌وگوی عمومی، تأییدنشده. پیوند به جستجوی عمومی است.':direct?'عنوان از خوراک ناشر است. محتوا نیاز به تأیید دارد.':'دامنهٔ ناشر در خبرخوان درج شده است. اصل خبر را بررسی کنید.';
  return {title:social?(row.reply?'پاسخ عمومی':'نشر عمومی')+' در مورد '+(topic||category):cleaned.replace(/[^\s@]+@[^\s@]+|(?:[+۰-۹٠-٩0-9][۰-۹٠-٩0-9 .()-]{6,}[۰-۹٠-٩0-9])/g,'…').slice(0,165),
    url:row.url,source,date:new Date(stamp).toISOString().slice(0,10),category,topic:topic||'رویداد محلی',priority,confidence:direct?'متوسط':'پایین',
    sentiment,action,reason:scope+' — '+reason};
}

function mzRadarRank_(rows) {
  const index=new Map(),urls=new Set();
  const weight={'عاجل':3,'مهم':2,'عادی':1};
  for(const row of rows) {
    const social=row.url.startsWith('https://bsky.app/search?');
    const key=social?'comment:'+row.date+row.title+row.sentiment:mzRadarNorm_(row.title.replace(/\s+-\s+[^-]{1,45}$/,''));
    const old=index.get(key);
    if(old&&(old.confidence==='متوسط'||row.confidence!=='متوسط')||!social&&urls.has(row.url))continue;
    index.set(key,row);urls.add(row.url);
  }
  return [...index.values()].sort((a,b)=>weight[b.priority]-weight[a.priority]||b.date.localeCompare(a.date)||a.source.localeCompare(b.source)).slice(0,20);
}
function mzRadarPulse_(rows,now) {
  // Recurrence is a review cue. Distinct publisher domains do not prove independent reporting.
  const sourceSet=new Map();
  for(const x of rows){
    if(x.url.startsWith('https://bsky.app/')||!x.reason.startsWith('مزارشریف')||now-Date.parse(x.date)>7*86400000)continue;
    const key=x.category+'\n'+x.topic;
    if(!sourceSet.has(key))sourceSet.set(key,new Set());
    sourceSet.get(key).add(x.source);
  }
  return rows.map(x=>{
    const n=sourceSet.get(x.category+'\n'+x.topic)?.size||0;
    if(n<2||!x.reason.startsWith('مزارشریف')||now-Date.parse(x.date)>7*86400000)return x;
    return {...x,reason:x.reason+' در این موضوع طی هفت روز '+n+' ناشر دیده شد. تکرار خبر، تأیید رویداد نیست.'};
  });
}
function mzRadarCollect_(now) {
  const sources=mzRadarSources_(),items=[],feeds=[];
  const requests=sources.map(f=>({url:f.url,method:'get',followRedirects:false,muteHttpExceptions:true,validateHttpsCertificates:true}));
  let replies;
  try{replies=UrlFetchApp.fetchAll(requests);}catch(_){
    // A transport failure in one network must not disable every other source.
    replies=[];
    for(let i=0;i<requests.length;i+=2){
      try{replies.push(...UrlFetchApp.fetchAll(requests.slice(i,i+2)));}catch(_){replies.push(null,null);}
    }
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
    feeds.push({source:feed.source,status,count});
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
function mzRadarView_(ctx) {
  if(!mzRadarAdmin_(ctx))return null;
  const empty={asOf:'',checked:0,healthy:0,scheduled:false,items:[],feeds:[],stale:true,needsRefresh:true};
  try{
    const p=PropertiesService.getScriptProperties();
    const saved=JSON.parse(p.getProperty('MZ_RADAR_V1_'+ctx.config.book)||'null');
    if(!saved)return empty;
    const age=Date.now()-Date.parse(saved.asOf);
    return {...saved,stale:!saved.healthy||age>30*3600000,needsRefresh:!Number.isFinite(age)||age>(saved.healthy&&saved.scheduled?30:4)*3600000};
  }catch(_){return {...empty,needsRefresh:false};}
}
function mzRadarRefresh_(ctx) {
  if(!mzRadarAdmin_(ctx))return null;
  return mzRadarWorker_(ctx.config,false);
}
function mzRadarDaily_() {
  const c=config_();requireOwner_(c,true);
  if(c.mode!=='live')return;
  if (typeof muComplaintsSync_ === 'function') muComplaintsSync_();
  return mzRadarWorker_(c,true);
}
function mzRadarWorker_(config,daily) {
  const props=PropertiesService.getScriptProperties(),key='MZ_RADAR_V1_'+config.book;
  const lock=LockService.getScriptLock(),now=Date.now();
  const last=()=>JSON.parse(props.getProperty(key)||'null');
  if(!lock.tryLock(1500))return last();
  let scheduled=false;
  try{
    const saved=last();
    if((Number(props.getProperty(key+'_claim'))||0)>now||saved&&now-Date.parse(saved.asOf)<(daily?2:1)*3600000)return saved;
    props.setProperty(key+'_claim',String(now+10*60000));
    try{
      let trigger=ScriptApp.getProjectTriggers().find(t=>t.getHandlerFunction()==='mzRadarDaily_');
      if(!trigger&&!daily)trigger=ScriptApp.newTrigger('mzRadarDaily_').timeBased().atHour(6).everyDays(1).inTimezone('Asia/Kabul').create();
      scheduled=!!trigger;
    }catch(_){}
  }finally{lock.releaseLock();}
  // No workflow lock while waiting for public services. The claim expires after a failed run.
  const snapshot=mzRadarCollect_(now);
  const previous=last();
  if(!snapshot.healthy&&previous?.items?.length){
    snapshot.items=previous.items.filter(x=>Date.parse(x.date)>=now-14*86400000);
    snapshot.retainedFrom=previous.retainedFrom||previous.asOf;
  }
  snapshot.scheduled=scheduled;
  const value=mzRadarPack_(snapshot);
  props.setProperty(key,value);
  return {...JSON.parse(value),stale:!snapshot.healthy,needsRefresh:false};
}
