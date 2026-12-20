/** Owner installs a single clock in the editor. The active manager is rechecked at each invocation. */
function unityLog_(ctx,kind,op,record,fields,requests=[]) {
 return unCommit_(ctx,{...fields,kind,op,record,request:Utilities.getUuid(),fingerprint:unSha_(JSON.stringify(fields))},requests);
}
function unityJobId_(m){return unSha_(JSON.stringify([m.code,m.tab]));}
function unityJobs_(ctx){
 const jobs=new Map();
 for(const e of ctx.events){
   if(e.kind!=='sync')continue;
   if(e.op==='schedule')jobs.set(e.record,{...e.mapping,id:e.record,enabled:e.enabled,schema:e.schema,at:e.at,offset:0});
   const j=jobs.get(e.record);
   if(!j||!e.automatic)continue;
   j.at=e.at;j.error=e.error||'';j.total=e.total??j.total??null;
   if(e.op==='syncPage'){
     j.offset=e.next??0;
     if(e.next===null)j.completed=e.at;
   }
 }
 return [...jobs.values()];
}
function unitySchedule(input) {
 return locked_(()=>{
   const ctx=uiImportContext_();
   if(input?.stop){
     const job=unityJobs_(ctx).find(j=>j.id===input.stop);
     unCheck_(job,'INVALID');
     return unityLog_(ctx,'sync','schedule',job.id,{mapping:{code:job.code,tab:job.tab},enabled:false});
   }
   const p=uiImportPage_(ctx,input||{}),{sheetId,name,linked,...mapping}=p.mapping;
   unCheck_(p.token===input.token&&uiCanCommit_(ctx,p.mapping)&&!p.missing&&!p.rows.some(r=>r.conflict),'CONFLICT');
   return unityLog_(ctx,'sync','schedule',unityJobId_(mapping),{mapping,enabled:true,schema:unSha_(JSON.stringify([sheetId,p.headers]))});
 });
}
function unityInstallClock_(){
 const ctx=uiImportContext_();requireOwner_(ctx.config);
 unCheck_(ctx.user.email===ctx.config.owner,'ACCESS');
 if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='unityClock_'))
   ScriptApp.newTrigger('unityClock_').timeBased().everyMinutes(15).create();
}
function unityClock_(){
 return locked_(()=>{
   const cfg=config_();requireOwner_(cfg,true);
   const ctx=uiImportContext_();
   unCheck_(ctx.user.email===cfg.owner,'ACCESS');
   const jobs=unityJobs_(ctx).filter(j=>j.enabled);
   const sources=unityFeeds_(ctx);
   for(const f of sources){
     const last=ctx.byRecord.get(unKey_('feed',f.id))?.slice(-1)[0];
     if(!last||Date.parse(ctx.at)-Date.parse(last.at)>=6*3600000)jobs.push({feed:f,id:f.id,at:last?.at||''});
   }
   const next=jobs.sort((a,b)=>a.at.localeCompare(b.at))[0];
   if(!next)return;
   const kind=next.feed?'feed':'sync';
   try{
     if(next.feed)return unityFetchFeed_(ctx,next.feed);
     const p=uiImportPage_(ctx,next);
     unCheck_(unSha_(JSON.stringify([p.mapping.sheetId,p.headers]))===next.schema,'SCHEMA');
     return unityImportPageCommit_(ctx,p,{job:next.id,token:p.token});
   }catch(err){
     // Never append from a potentially stale head following an ambiguous batch result.
     if(err.unity==='UNCERTAIN')throw err;
     const error=err.unity||err.code||'SOURCE';
     unityLog_(ctx,kind,'syncError',next.id,{automatic:true,error:String(error).slice(0,50)});
     throw Error('UNITY_SYNC '+next.id+' '+error);
   }
 });
}
// Only exact public HTTPS JSON endpoints attested by the owner in Script Properties.
// No redirects, credentials, queries, HTML scraping or requests to URLs supplied by a feed.
function unityFeeds_(ctx){
 const list=JSON.parse(ctx.props.getProperty('UNITY_PUBLIC_FEEDS')||'[]');
 unCheck_(Array.isArray(list)&&list.length<=20&&new Set(list.map(f=>f.id)).size===list.length,'SCHEMA');
 return list.map(f=>{
   unCheck_(/^[A-Za-z0-9_-]{2,40}$/.test(f.id)&&unDate_(f.verifiedOn)&&f.verifiedOn<=ctx.today&&
     /^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,24}\/[a-zA-Z0-9_./-]+$/.test(f.url)&&!f.url.includes('..'),'SCHEMA');
   return {id:f.id,url:f.url,verifiedOn:f.verifiedOn};
 });
}
function unityObservation_(ctx,feed,item){
 const {id,category,title,date,project,progress,amount}=item;
 unCheck_(typeof id==='string'&&/^[\w.-]{1,90}$/.test(id)&&typeof title==='string'&&title.trim()&&title.length<=300&&
   ['invitation','award','launch','milestone','lease','auction','gis','satellite'].includes(category)&&unDate_(date)&&
   (project==null||typeof project==='string'&&project.length<=100)&&
   (progress==null||Number.isFinite(progress)&&progress>=0&&progress<=100)&&
   (amount==null||Number.isFinite(amount)&&amount>=0&&item.currency==='AFN'),'INVALID');
 const value={id,category,title,date,project:project||'',progress:progress??null,amount:amount??null};
 const key=unSha_(JSON.stringify([feed.id,feed.url,value]));
 const p=project&&unityVisible_(ctx,'projects').find(r=>r.id===project);
 const contracts=p?unityVisible_(ctx,'contracts').filter(r=>r.project===p.id):[];
 const price=contracts.length===1?contracts[0].amount:null;
 return {...value,key,source:feed.url,feed:feed.id,retrieved:ctx.at,matched:!!p,
   progressGap:unityDelta_(progress,p?.verified),priceGap:unityDelta_(amount,price)};
}
function unityFetchFeed_(ctx,feed){
 const response=UrlFetchApp.fetch(feed.url,{followRedirects:false,muteHttpExceptions:true,validateHttpsCertificates:true});
 unCheck_(response.getResponseCode()===200&&response.getContent().length<=250000,'SOURCE');
 const items=JSON.parse(response.getContentText('UTF-8')).items;
 unCheck_(Array.isArray(items)&&items.length<=100,'SCHEMA');
 const known=new Set(ctx.events.flatMap(e=>e.op==='observations'?e.items.map(i=>i.key):[]));
 const fresh=items.map(i=>unityObservation_(ctx,feed,i)).filter(o=>!known.has(o.key)&&known.add(o.key)).slice(0,20);
 return unityLog_(ctx,'feed','observations',feed.id,{items:fresh});
}
function unityMonitor_ (ctx){
 const items=[],status=new Map();
 for(const e of ctx.events){
   if(e.kind==='feed')status.set(e.record,{at:e.at,error:e.error||''});
   if(e.op==='observations')for(const item of e.items){
     const decision=ctx.byRecord.get(unKey_('observation',item.key))?.slice(-1)[0];
     items.push({...item,verification:decision?.decision||'pending',note:decision?.note||''});
   }
 }
 return {jobs:unityJobs_(ctx),history:ctx.events.filter(e=>e.kind==='sync').slice(-30).reverse().map(e=>({
   at:e.at,op:e.op,id:e.record,created:e.created,skipped:e.skipped,error:e.error})),
   feeds:unityFeeds_(ctx).map(f=>({...f,...status.get(f.id)})),items:items.reverse()};
}
function unityMonitor(){return unityMonitor_(uiImportContext_());}
function unityVerifyObservation(input){
 return locked_(()=>{
   const ctx=uiImportContext_(),{key,decision,note}=input||{};
   const item=unityMonitor_(ctx).items.find(i=>i.key===key);
   unCheck_(item&&item.verification==='pending'&&['confirmed','dismissed'].includes(decision)&&
     typeof note==='string'&&note.trim()&&note.length<=1000,'INVALID');
   // Deliberately no automatic creation or modification of findings.
   return unityLog_(ctx,'observation','verification',key,{decision,note:note.trim()});
 });
}
