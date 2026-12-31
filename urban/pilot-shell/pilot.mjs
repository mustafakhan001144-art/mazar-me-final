// MAZAR pilot shell logic — flag-off, additive, no live wiring.
// Canonical deployment: B (release target), updated in place; no new link.
// Pilot identities are role placeholders only; owner confirms emails in the
// roster before production. Server must resolve role from roster per request
// and ignore any client-supplied role.
export const PILOT_SHELL_DEFAULT = false;
export const PILOT_ROLES = {
  owner: ['complaints:read','complaints:task','complaints:postpone','focal:write','mayor:view','admin'],
  staff: ['complaints:read','complaints:task','complaints:postpone','focal:write'],
  mayor: ['mayor:view','complaints:read']
};
export const PILOT_SLOTS = ['owner','staff1','staff2','mayor'];
export const FOCAL_NAHIAS = [4,6,11];
export function pilotEnabled(flag){ return flag === true; }
export function can(role, perm){ return Array.isArray(PILOT_ROLES[role]) && PILOT_ROLES[role].includes(perm); }
export function complaintToTask(state, role, id, opts={}){
  if(!can(role,'complaints:task')) throw Error('FORBIDDEN');
  const c = state.complaints.find(x=>x.id===id);
  if(!c) throw Error('NOT_FOUND');
  if(c.status==='task') return state; // exactly once
  const t = {id:'TSK-'+c.id, complaintId:c.id, nahia:c.nahia, title:c.summary||'', owner:opts.owner||'', deadline:opts.deadline||'', status:'open'};
  state.tasks.push(t); c.status='task'; c.taskId=t.id;
  state.audit.push({by:role,msg:'Complaint '+c.id+' converted to task'});
  return state;
}
export function complaintPostpone(state, role, id, opts={}){
  if(!can(role,'complaints:postpone')) throw Error('FORBIDDEN');
  const c = state.complaints.find(x=>x.id===id);
  if(!c) throw Error('NOT_FOUND');
  if(!opts.until || !opts.reason) throw Error('UNTIL_REASON_REQUIRED');
  c.status='postponed'; c.postponedUntil=opts.until; c.postponeReason=opts.reason;
  state.audit.push({by:role,msg:'Complaint '+c.id+' postponed'});
  return state;
}
export function focalSave(state, role, payload={}){
  if(!can(role,'focal:write')) throw Error('FORBIDDEN');
  const f = state.focals.find(x=>x.nahia===Number(payload.nahia));
  if(!f) throw Error('NAHIA_NOT_PILOT');
  Object.assign(f,{name:payload.name||'',role:payload.role||'',phone:payload.phone||'',whatsapp:payload.whatsapp||'',email:payload.email||'',updatedBy:role,updatedAt:payload.now||''});
  state.audit.push({by:role,msg:'Focal Nahia '+f.nahia+' saved'});
  return state;
}
export function loopStatus(state){
  return {
    new: state.complaints.filter(c=>c.status==='new').length,
    task: state.complaints.filter(c=>c.status==='task').length,
    postponed: state.complaints.filter(c=>c.status==='postponed').length,
    focalsComplete: state.focals.filter(f=>f.name&&f.whatsapp).length,
    focalsTotal: state.focals.length
  };
}

// Future paradigm (synthetic design, flag-off, no network/CDN):
// zero-chrome generative canvas, intent synthesis, anomaly/decision
// simulation, ambient Dari/English directive, 3D extruded terrain time
// scrubber (MapLibre concept simulated on canvas until licensed/approved).
export function intentSynthesize(text){
  const t=String(text||'').toLowerCase();
  if(/شکایت|complaint/.test(t)) return {intent:'complaints',panel:'complaints'};
  if(/ناحیه|nahia|district|map|نقشه/.test(t)) return {intent:'spatial',panel:'map'};
  if(/فیصله|decision|mayor|ښاروال|شاروال/.test(t)) return {intent:'decision',panel:'mayor'};
  if(/تأخیر|overdue|sla|alert/.test(t)) return {intent:'anomaly',panel:'alerts'};
  return {intent:'overview',panel:'home'};
}
export function anomalySimulate(state){
  const s=loopStatus(state);
  return {risk: s.new*3+s.postponed*2+(s.focalsTotal-s.focalsComplete)*4,
    decision: s.new>0?'Convert oldest complaint to task':'Review focals and overdue',
    focalsMissing: s.focalsTotal-s.focalsComplete};
}
export function terrainAt(nahia, hour){
  // Deterministic synthetic extrusion height for time scrubber demo.
  const h=Math.max(0,Math.min(23,Number(hour)||0));
  return Math.round((Math.sin((Number(nahia)||1)+h/4)+1)*50);
}
