// Targeted, idempotent overlay; preserve every unrelated production file.
import {readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {Script} from 'node:vm';
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Missing/ambiguous radar anchor '+a.slice(0,100));return s.replace(a,()=>b)};
export function applyRadar(dir){
 dir=resolve(dir);const read=f=>readFileSync(join(dir,f),'utf8');
 const cfg=JSON.parse(read('.clasp.json').replace(/^\uFEFF/,''));
 if(cfg.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||cfg.rootDir!=='.')throw Error('Wrong target');
 const names=['MazarRadar.js','MazarUrbanUI.html'];
 for(const n of names)if(!lstatSync(join(dir,n)).isFile()||lstatSync(join(dir,n)).isSymbolicLink())throw Error('Invalid candidate file');
 let s=read(names[0]),full=read(names[1]);
 if(!s.includes('MZ_FIRMS_SETUP_164'))s+='\n'+readFileSync(new URL('./firms-setup.txt',import.meta.url),'utf8')+'\n';
 if(!full.includes('function mzFirmsPanel164(')){
  const anchor='  mzConnect158(box,T);';
  if(full.split(anchor).length===2)full=full.replace(anchor,()=>readFileSync(new URL('./firms-panel.txt',import.meta.url),'utf8')+'\n'+anchor+'\n  mzFirmsPanel164(box,T);');
 }
 const marker='<style id="muRadarSkin">',pos=full.indexOf(marker);
 if(pos<0||full.split(marker).length!==2)throw Error('Missing installed radar UI');
 const prefix=full.slice(0,pos);let ui=full.slice(pos);
 if(!s.includes('MZ_RADAR_EXPANDED_V4')){
  s=one(s,"  return [\n    direct('UN News'","  return mzRadarExtraSources_(news,direct,city).concat([\n    direct('UN News'");
  s=one(s,"      url:'https://mastodon.social/api/v1/timelines/tag/afghanistan?limit=30'}\n  ];","      url:'https://mastodon.social/api/v1/timelines/tag/afghanistan?limit=30'}\n  ]);");
  s=one(s,"function mzRadarClean_(value)",readFileSync(new URL('./sources.txt',import.meta.url),'utf8')+"\nfunction mzRadarClean_(value)");
  s=one(s,"const social=feed.kind==='social'||feed.kind==='comments';","const social=feed.kind==='social'||feed.kind==='comments'||feed.format==='indexed-social';");
  s=one(s,"const category=hazard?'هشدار احتمالی':opportunity?'فرصت و فراخوان':issue?'مشکل گزارش‌شده':social?'دیدگاه عمومی':'خبر و اطلاعیه';","const operational=mzRadarOperational_(text,social);\n  const category=hazard?'هشدار احتمالی':operational?.category||(opportunity?'فرصت و فراخوان':issue?'مشکل گزارش‌شده':social?'دیدگاه عمومی':'خبر و اطلاعیه');");
  s=one(s,"const action=hazard?'گزارش را با مرجع مسئول اضطرار بررسی کنید.':opportunity?","const action=hazard?'گزارش را با مرجع مسئول اضطرار بررسی کنید.':operational?.action|| (opportunity?");
  s=one(s,"issue?'با گزارش ناحیه و شواهد ساحوی مقایسه کنید.':'ارتباط با برنامه‌های شاروالی را بررسی کنید.';","issue?'با گزارش ناحیه و شواهد ساحوی مقایسه کنید.':'ارتباط با برنامه‌های شاروالی را بررسی کنید.');");
  s=one(s,"const opportunity=!social&&!closed&&","const opportunity=!social&&!closed&&!(['داوطلبی و تدارکات','اعلان قرارداد','اجاره و مزایده'].includes(mzRadarOperational_(text,false)?.category))&&");
  s=one(s,"!/^\\/(?:index\\.php\\/)?(?:dr|ps|en)\\/[^/]/.test(path)","!/^\\/(?:index\\.php\\/)?(?:(?:dr|ps|en)\\/[^/]|node\\/\\d+$|[a-z0-9][a-z0-9-]{15,}$)/i.test(path)");
  s=one(s,"const local=feed.format==='municipality'||","const local=feed.format==='municipality'||(feed.domains?.length===1&&feed.domains[0]==='mazar-m.gov.af')||");
  s=one(s,"['خدمات شهری',/(?:شاروال","['برق و خدمات عامه',/(?:برق|برشنا|قطع آب|برېښنا|\\b(?:electricity|power outage|utility|utilities)\\b)/],\n    ['خدمات شهری',/(?:شاروال");
  s=one(s,"local&&(topic||issue||hazard||opportunity||feed.format==='municipality')","local&&(topic||issue||hazard||opportunity||mzRadarOperational_(text,social)||feed.format==='municipality')");
  s=one(s,"!social&&(balkh||national)&&(topic||hazard)&&(issue||hazard||opportunity||official)","!social&&(balkh||national)&&(topic||hazard||mzRadarOperational_(text,false))&&(issue||hazard||opportunity||official||mzRadarOperational_(text,false))");
  s=one(s,"kind:feed.channel||feed.kind,district:","kind:social?'social':feed.channel||feed.kind,district:");
  s=one(s,"const sources=mzRadarSources_(),items=[],feeds=[];","const sources=mzRadarSources_().filter(f=>!f.requiresKey),items=[],feeds=[];");
  // Isolate bounded groups, keeping indices intact. One failing endpoint won't cancel the rest.
  const a=s.indexOf("  const replies=Array(requests.length-1)"),b=s.indexOf("  sources.forEach((feed,i)=>",a);
  if(a<0||b<a)throw Error('Missing collection block');
  s=s.slice(0,a)+readFileSync(new URL('./fetch.txt',import.meta.url),'utf8')+"\n"+s.slice(b);
  s=one(s,"let status='OFFLINE',count=0;","let status='OFFLINE',count=0,detail='';");
  s=one(s,"const raw=mzRadarParse_(feed,res.getContentText('UTF-8'));\n      for(const x of raw){const item=mzRadarSignal_(feed,x,now);if(item){items.push(item);count++;}}","if(feed.format==='stac'||feed.format==='osm'||feed.format==='acbar'||feed.format==='firms'){\n        const summary=mzRadarMetadata_(feed,res.getContentText('UTF-8'));count=summary.count;detail=summary.detail;\n      }else{\n        const raw=mzRadarParse_(feed,res.getContentText('UTF-8'));\n        for(const x of raw){const item=mzRadarSignal_(feed,x,now);if(item){items.push(item);count++;}}\n      }");
  s=one(s,"feeds.push({source:feed.source,kind:feed.channel||feed.kind,status,count});","feeds.push({source:feed.source,kind:feed.format==='indexed-social'?'social':feed.channel||feed.kind,status,count, ...(detail?{detail}:{}),...(feed.coverage?{mode:feed.coverage}:{})});");
  s=one(s,"return {asOf:new Date(now).toISOString(),feeds,healthy:","if(!sources.some(f=>f.format==='firms'))feeds.push({source:'NASA FIRMS',kind:'geo',status:'KEY REQUIRED',count:null,mode:'api'});\n  return {asOf:new Date(now).toISOString(),feeds,healthy:");
  s=one(s,'checked:feeds.length,items:','checked:sources.length,items:');
  s=s.replaceAll("collector!==3","collector!==4").replaceAll("collector===3","collector===4").replaceAll("snapshot.collector=3","snapshot.collector=4"); 
  // No social content/handles are retained for indexed public platform results.

 }
 if(!ui.includes('MZ_RADAR_PANEL_V4')){
  ui=one(ui,'</style>','[data-intelligence-panel]{min-width:0;overflow-wrap:anywhere}[data-intelligence-panel] .muLine{flex-wrap:wrap}[data-intelligence-panel] [data-mr-quick]{min-height:42px;padding:8px 11px}\n</style>');
  ui=one(ui,"const kinds={press:","const kinds={geo:T('نقشه و ماهواره','نقشه او سپوږمکۍ','Map & satellite'),press:");

  ui=one(ui,"watch:x=>state(x)==='watch',all:()=>true","watch:x=>state(x)==='watch',proc:x=>['داوطلبی و تدارکات','اعلان قرارداد','اجاره و مزایده'].includes(x.category),milestone:x=>x.category==='پیشرفت و افتتاح پروژه',advisory:x=>x.category==='اطلاعیه خدمات شهری',all:()=>true");
  ui=one(ui,"watch:states.watch,all:T(","watch:states.watch,proc:T('تدارکات و قرارداد','تدارکات او قراردادونه','Procurement & awards'),milestone:T('پروژه‌ها و افتتاح','پروژې او پرانیستې','Milestones'),advisory:T('اطلاعیه خدمات','د خدمتونو خبرتیا','Service advisories'),all:T(");
  ui=one(ui,"    function render(){","    "+readFileSync(new URL('./panel.txt',import.meta.url),'utf8')+"\n    function render(){");
  ui=one(ui,'<div class="mrControls"></div><div data-stories></div>','\${analyticalPanel()}<div class="mrControls"></div><div data-stories></div>'.replace('\\$','$'));
  ui=one(ui,"      if(b.dataset.topic){","      if(b.hasAttribute('data-mr-pull')){await pullNow(b);return}\n      if(b.hasAttribute('data-mr-quick')){filter=b.dataset.mrQuick;kind='';show=6;list();return}\n      if(b.dataset.topic){");
  ui=one(ui,"<bdi>\${esc(f.source)}</bdi><small>\${esc(kinds[f.kind])}",'<bdi>\${esc(f.source)}</bdi><small>\${esc(kinds[f.kind]||f.kind)}'.replaceAll('\\$','$'));
  ui=one(ui,"num(f.count):'<bdi class=\"mrWarning\">'","num(f.count)+(f.detail?' · '+esc(f.detail):''):'<bdi class=\"mrWarning\">'");
 }
 new Script(s);new Script(ui.match(/<script>([\s\S]+)<\/script>/)[1]);
 writeFileSync(join(dir,names[0]),s);writeFileSync(join(dir,names[1]),prefix+ui);
}
if(process.argv[2])applyRadar(process.argv[2]);
