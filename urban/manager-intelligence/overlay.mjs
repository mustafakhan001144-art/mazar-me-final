// Overlay transforms for production wiring. Not wired by this PR (flag-off):
// a reviewed deploy workflow must apply, diff, test, then promote the SAME
// canonical deployment. Idempotent; fails closed if anchors drift.
const MARK = '/* MANAGER-INTELLIGENCE-V1 */';
function once(src, from, to, label){
  if(src.includes(to)) return src;
  if(!src.includes(from)) throw new Error('anchor drift: '+label);
  return src.replace(from,to);
}
export function patchGeoMaps(src){
  let out = src;
  out = once(out,
    "  if(!['admin','expert','leadership'].includes(ctx.user.role)) return null;",
    "  "+MARK+" if(!ctx.user || ctx.user.role!=='admin') return null;",
    'mzExecutiveAnalytics_ role gate');
  return out;
}
export function patchOfficeOps(src){
  let out = src;
  out = once(out,
    "  check_(ctx && ctx.user, 'access', 'Sign-in is required.');",
    "  check_(ctx && ctx.user && ['admin','expert','leadership'].includes(ctx.user.role), 'access', 'Sign-in is required.'); "+MARK,
    'mazarCommandBoard role gate');
  out = once(out,
    "  return {preview: false, people: people, tasks: tasks, projects: projects, audit: audit, kpis: {waste: null, located: null, openFindings: 0, closedFindings: 0, withCause: 0}};",
    `  var kpis = {waste: null, located: null, openFindings: 0, closedFindings: 0, withCause: 0};
  if (ctx.user.role === 'admin') return {preview: false, people: people, tasks: tasks, projects: projects, audit: audit, kpis: kpis};
  if (ctx.user.role === 'leadership') return {preview: false, people: [], tasks: [], projects: [], audit: [], kpis: kpis, approvedReportOnly: true};
  var ownTasks = tasks.filter(function (t) { return t.ownerId === String(ctx.user.id || '') || t.ownerName === String(ctx.user.name || ''); });
  var ownProjects = projects.filter(function (p) { return p.unit === String(ctx.user.unit || ''); })
    .map(function (p) { var q = Object.assign({}, p); delete q.budget; return q; });
  return {preview: false, people: [], tasks: ownTasks, projects: ownProjects, audit: [], kpis: kpis};`,
    'mazarCommandBoard scoping');
  return out;
}
export function applyManagerIntelligence(files){
  const out = {...files};
  for(const p of ['server/MazarGeoMaps.gs','recovery/apps-script-editor/MazarGeoMaps.js'])
    if(out[p]) out[p]=patchGeoMaps(out[p]);
  for(const p of ['server/OfficeOps.gs','OfficeOps.gs','recovery/apps-script-editor/OfficeOps.js'])
    if(out[p]) out[p]=patchOfficeOps(out[p]);
  return out;
}
