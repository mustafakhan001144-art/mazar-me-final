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
  if (Object.keys(request).length!==1 || !['urbanIntelligence','urbanRefresh'].includes(request.op)) return {ok:false,code:'INVALID'};
  try {
    const ctx=unContext_();
    if (!ctx.admin || !unAdmin_(ctx.user) || !mzRadarAdmin_(ctx)) return {ok:false,code:'ACCESS'};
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
    const saved=JSON.parse(PropertiesService.getScriptProperties().getProperty('MZ_RADAR_V1_'+config.book)||'null');
    if (!saved || !saved.scheduled || Date.now()-Date.parse(saved.asOf)>32*3600000) {
      muComplaintsSync_();
      mzRadarWorker_(config,false);
    }
  } catch (_) {console.warn('MUIC scheduled refresh unavailable');}
}
