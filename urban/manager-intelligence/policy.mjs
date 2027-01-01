// Private Manager Intelligence policy. Flag-off until production wiring is approved.
// Server-side only: never rely on hiding UI. Confidential payloads must not be
// serialized to expert, department, leadership/Mayor, or anonymous browsers.
export const MANAGER_INTELLIGENCE_FLAG = 'MANAGER_INTELLIGENCE';
export const CONFIDENTIAL_CATEGORIES = Object.freeze([
  'financial','audit','risk','staff-performance','comparative','ai-analytics'
]);
const CONFIDENTIAL_KEYS = new Set([
  'finance','financial','budget','spent','amount','cost','salary','payroll',
  'audit','auditlog','activitylog','risk','risks','staffperformance','performance',
  'comparative','comparison','ai','aianalytics','executive','incumbentname','hr'
]);
const norm = v => String(v ?? '').trim().toLowerCase().replace(/[^a-z]/g,'');
export function isOwnerAdmin(user){ return !!user && user.active !== 'no' && user.role === 'admin'; }
export function isLeadership(user){ return !!user && user.active !== 'no' && user.role === 'leadership'; }
export function isExpert(user){ return !!user && user.active !== 'no' && user.role === 'expert'; }
export function canAccessConfidential(user, category){
  return CONFIDENTIAL_CATEGORIES.includes(category) && isOwnerAdmin(user);
}
export function assertConfidential(user, category){
  if(!canAccessConfidential(user, category)){
    const e = new Error('ACCESS'); e.code='access'; throw e;
  }
  return true;
}
// Deep-strip confidential keys for any non-admin response (defense in depth).
export function stripConfidential(value, user){
  if(isOwnerAdmin(user)) return value;
  if(Array.isArray(value)) return value.map(v=>stripConfidential(v,user));
  if(value && typeof value==='object'){
    const out={};
    for(const [k,v] of Object.entries(value)){
      if(CONFIDENTIAL_KEYS.has(norm(k))) continue;
      out[k]=stripConfidential(v,user);
    }
    return out;
  }
  return value;
}
const same = (a,b)=> !!a && !!b && String(a)===String(b);
export function expertOwnsTask(user, task){
  return isExpert(user) && !!task && [task.ownerId,task.owner,task.assigned,task.assignee]
    .some(v=>same(v,user.id)||same(v,user.name));
}
// Command-board scoping: admin full; expert assigned tasks + own-unit operational
// projects without budget/audit/people; leadership/Mayor approved aggregates only.
export function scopeCommandBoard(user, board){
  if(!user || user.active==='no'){ const e=new Error('ACCESS'); e.code='access'; throw e; }
  if(isOwnerAdmin(user)) return board;
  if(isLeadership(user)){
    return {preview:false, people:[], tasks:[], projects:[], audit:[],
      kpis: board?.kpis ?? {}, approvedReportOnly:true};
  }
  if(isExpert(user)){
    const tasks=(board?.tasks??[]).filter(t=>expertOwnsTask(user,t));
    const projects=(board?.projects??[])
      .filter(p=>same(p.unit,user.unit))
      .map(({budget,spent,amount,...p})=>p);
    return {preview:false, people:[], tasks, projects, audit:[], kpis:board?.kpis ?? {}};
  }
  const e=new Error('ACCESS'); e.code='access'; throw e;
}
// Mayor: only explicitly approved management reports, stripped of confidential keys.
export function mayorApprovedReport(user, report){
  if(!isLeadership(user) && !isOwnerAdmin(user)){ const e=new Error('ACCESS'); e.code='access'; throw e; }
  if(!report || report.approvedForMayor !== true) return null;
  return stripConfidential(report, user);
}
// Route registry: every alternate route must declare its class before wiring.
export const ROUTES = Object.freeze([
  {route:'mzExecutiveAnalytics_', class:'confidential', roles:['admin']},
  {route:'mazarEnhancedDashboard', class:'mixed', executive:'admin-only'},
  {route:'mazarProfessionalOverview', class:'operational-scoped'},
  {route:'mazarCommandBoard', class:'mixed', scope:'admin-full/expert-assigned/leadership-aggregate'},
  {route:'mazarSpatialIntelligence', class:'operational-scoped'},
  {route:'mzDemographicDashboard', class:'comparative', roles:['admin']},
  {route:'mazarOrgGetData/mazarOrgSaveEvaluation', class:'staff-performance', roles:['admin']},
  {route:'mzOpenAI*', class:'ai-analytics', roles:['admin']},
  {route:'search/export/report/print', class:'mixed', rule:'stripConfidential + role scope server-side'}
]);
