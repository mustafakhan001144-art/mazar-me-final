/** The dashboard is derived from the same permission-filtered load as the register. */
function muAttach_(ctx, result) {
  try {
    const source = ctx.user.role === 'leadership' ? {...result, approved:unityVisible_(ctx,'reports')} : result;
    const projection = muOperations_(source);
    if (JSON.stringify(projection).length < 175000) result.urban = projection;
    if (JSON.stringify(result).length >= 4800000) delete result.urban;
  } catch (_) {
    // An optional projection must never block the existing register or change its authorization.
    console.warn('MUIC projection unavailable');
  }
}
function muAuthorityStats_(ctx) {
  const a=unAuthority_(ctx);
  const stats={letters:a.letterCount,instructions:a.instructionCount,missingUnit:0,missingDate:0,byUnit:[]};
  const units=new Map();
  for (const letter of a.letters) for (const item of letter.instructions) {
    const unit=String(item.Responsible_Unit||letter.Responsible_Unit||'').trim();
    if (!unit) stats.missingUnit++;
    if (!String(item.Deadline||'').trim()) stats.missingDate++;
    if (unit) units.set(unit,(units.get(unit)||0)+1);
  }
  stats.byUnit=Array.from(units,([unit,count])=>({unit:unit.slice(0,100),count})).sort((a,b)=>b.count-a.count).slice(0,6);
  return stats;
}
function muIntel_(request) {
  const review=request.op==='urbanRadarReview';
  if (review ? Object.keys(request).sort().join(',')!=='id,op,related,state,version' :
      Object.keys(request).length!==1 || !['urbanIntelligence','urbanRefresh'].includes(request.op)) return {ok:false,code:'INVALID'};
  try {
    const ctx=unContext_();
    if (!ctx.admin || !unAdmin_(ctx.user) || !mzRadarAdmin_(ctx)) return {ok:false,code:'ACCESS'};
    if (review) return mzRadarReview_(ctx,request);
    if (request.op==='urbanRefresh') {
      mzRadarRefresh_(ctx);
      return {ok:true,value:{radar:mzRadarView_(ctx)}};
    }
    let authority=null;
    try {authority=muAuthorityStats_(ctx);} catch (_) {}
    return {ok:true,value:{authority,complaints:muComplaintsHealth_(),radar:mzRadarView_(ctx)}};
  } catch (_) {return {ok:false,code:'SERVICE'};}
}

// An existing authorized daily job can start the radar before the first manager visit.
// Keep the new network calls outside its transaction and never block its own work on a feed error.
function muDailyBootstrap_(config) {
  if (config.mode!=='live'||!config.book)return;
  try {
    const saved=mzRadarRead_(PropertiesService.getScriptProperties(),mzRadarKey_(config));
    if (!saved || !saved.scheduled || !saved.interval || Date.now()-Date.parse(saved.asOf)>6*3600000) {
      try{muComplaintsSync_();}catch(_){console.warn('Complaint sync unavailable');}
      mzRadarWorker_(config,false);
    }
  } catch (_) {console.warn('MUIC scheduled refresh unavailable');}
}

// The master owns the public signal index, run history and manager decisions.
// A fresh row never edits a municipal record or resolves a finding.
function mzRadarTab_(book,key,create){
  const [name,fields]={
    signals:['MUIC_Radar','Signal_ID Published Publisher URL Kind Scope District Topic Priority Confidence Sentiment Verification Risk Opportunity First_seen Title Suggested_action'],
    runs:['MUIC_Radar_Runs','At_UTC Kabul_day Available Checked Current New Risks Opportunities Schedule Source_health Lead_ID'],
    reviews:['MUIC_Radar_Reviews','Signal_ID Decision Related_record Reviewed_at Reviewer Version']
  }[key];
  const headers=fields.split(' ');
  let tab=book.getSheetByName(name);
  if(!tab){
    if(!create)return null;
    tab=book.insertSheet(name);
    tab.getRange(1,1,1,headers.length).setValues([headers]);
    tab.setFrozenRows(1);
    SpreadsheetApp.flush();
  }
  if(tab.getLastColumn()!==headers.length||tab.getRange(1,1,1,headers.length).getDisplayValues()[0].join(' ')!==fields)throw Error('RADAR_SCHEMA');
  return tab;
}
function mzRadarArchive_(config,data){
  const book=SpreadsheetApp.openById(config.book);
  const signals=mzRadarTab_(book,'signals',true),runs=mzRadarTab_(book,'runs',true);
  mzRadarTab_(book,'reviews',true);
  const n=signals.getLastRow()-1;
  const ids=new Set(n?signals.getRange(2,1,n,1).getDisplayValues().flat():[]);
  const unique=[],fresh=[],seen=new Set();
  for(const x of data.items){
    if(!x.id)throw Error('RADAR_ID');
    if(seen.has(x.id))continue;
    seen.add(x.id);
    if(!x.retained&&!data.retainedFrom)fresh.push(x);
    if(ids.has(x.id))continue;
    ids.add(x.id);
    unique.push([x.id,x.date,x.source,x.url,x.kind,x.scope,x.district,x.topic,x.priority,x.confidence,x.sentiment,x.verification,
      !!x.risk,!!x.opportunity,x.retained||data.retainedFrom||data.asOf,x.title,x.action]);
  }
  const row=[data.asOf,Utilities.formatDate(new Date(data.asOf),'Asia/Kabul','yyyy-MM-dd'),data.healthy,data.checked,
    fresh.length,unique.length,fresh.filter(x=>x.risk).length,fresh.filter(x=>x.opportunity).length,
    [data.scheduled?'06 Kabul':'',data.interval?'4h':''].filter(Boolean).join(' + '),JSON.stringify(data.feeds),fresh[0]?.id||''];
  const requests=[muComplaintAppend_(runs.getSheetId(),[row])];
  if(unique.length)requests.push(muComplaintAppend_(signals.getSheetId(),unique));
  Sheets.Spreadsheets.batchUpdate({requests},config.book);
  data.added=unique.length;
  return true;
}
function mzRadarReviews_(tab){
  const out=new Map();
  if(!tab||tab.getLastRow()<=1)return out;
  for(const [id,state,related,at,,version] of tab.getRange(2,1,tab.getLastRow()-1,6).getDisplayValues()){
    if(!['watch','reviewed','dismissed','new'].includes(state)||!Number.isSafeInteger(+version)||+version!==(out.get(id)?.version||0)+1)throw Error('RADAR_VERSION');
    out.set(id,{state,related,at,version:+version});
  }
  return out;
}
function mzRadarReview_(ctx,q){
  if(!mzRadarAdmin_(ctx))return {ok:false,code:'ACCESS'};
  if(typeof q.id!=='string'||!/^SIG-[a-f0-9]{32}$/i.test(q.id)||typeof q.related!=='string'||q.related.length>200||
    !Number.isSafeInteger(q.version)||q.version<0||!['watch','reviewed','dismissed','new'].includes(q.state))return {ok:false,code:'INVALID'};
  if(q.related){
    const target=unRecords_(ctx).get(q.related)?.out;
    if(!target||target.k==='complaints'||['draft','deleted'].includes(target.state)||q.related!==unKey_(target.k,target.id))return {ok:false,code:'LINK'};
  }
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(2500))return {ok:false,code:'BUSY'};
  try{
    const current=mzRadarRead_(ctx.props,mzRadarKey_(ctx.config));
    if(!current?.persisted||!current.items.some(x=>x.id===q.id))return {ok:false,code:'STALE'};
    const tab=mzRadarTab_(ctx.book,'reviews',false);
    if(!tab)return {ok:false,code:'SCHEMA'};
    const prior=mzRadarReviews_(tab).get(q.id);
    if(prior?.state===q.state&&prior.related===q.related)return {ok:true,value:prior};
    if((prior?.version||0)!==q.version)return {ok:false,code:'CONFLICT'};
    const row=[q.id,q.state,q.related,ctx.at,ctx.user.id,q.version+1];
    Sheets.Spreadsheets.batchUpdate({requests:[muComplaintAppend_(tab.getSheetId(),[row])]},ctx.config.book);
    return {ok:true,value:{state:q.state,related:q.related,at:ctx.at,version:q.version+1}};
  }finally{lock.releaseLock();}
}
