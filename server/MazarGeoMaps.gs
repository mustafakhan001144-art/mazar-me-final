/**
 * Mazar M&E — Geo, OpenStreetMap + Leaflet, and Professional Overview
 * ===================================================================
 * Additive module. Does not change existing schemas or IDs.
 * - Coordinate helpers for projects / inspections / violations
 * - Leaflet + OSM map HTML fragments (safe for HtmlService)
 * - Rich executive dashboard: due dates, follow-ups, section overview
 */

/* ─── Coordinate helpers ─────────────────────────────────────────────────── */

function mzParseCoord_(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(String(value).trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function mzHasCoords_(row) {
  const lat = mzParseCoord_(row && (row.latitude || row.snapshot && row.snapshot.latitude));
  const lng = mzParseCoord_(row && (row.longitude || row.snapshot && row.snapshot.longitude));
  return lat !== null && lng !== null && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

function mzCoordsOf_(row) {
  if (!mzHasCoords_(row)) return null;
  return {
    lat: mzParseCoord_(row.latitude || (row.snapshot && row.snapshot.latitude)),
    lng: mzParseCoord_(row.longitude || (row.snapshot && row.snapshot.longitude))
  };
}

/**
 * Collect map points from projects, inspections (field visits), and violations (buildings).
 * Returns a clean array suitable for Leaflet markers.
 */
function mzMapPoints_(ctx) {
  ctx = ctx || (typeof ucContext_ === 'function' ? ucContext_() : null);
  if (!ctx) return [];
  const points = [];
  const push = function(kind, row, color, extra) {
    const c = mzCoordsOf_(row);
    if (!c) return;
    const title = (typeof ucTitle_ === 'function') ? ucTitle_(kind, row) : (row.name || row.subject || row.id);
    const serial = (typeof ucSerial_ === 'function') ? ucSerial_(row) : '';
    const risk = !!(extra && extra.risk);
    points.push({
      kind: kind,
      id: row.id,
      title: String(title || '').slice(0, 120),
      serial: serial,
      lat: c.lat,
      lng: c.lng,
      location: String(row.location || '').slice(0, 160),
      state: row.state || row.phase || '',
      color: risk ? '#c62828' : color,
      risk: risk,
      riskReason: (extra && extra.riskReason) || '',
      layer: risk ? 'fraud' : kind
    });
  };

  // Colors by avenue (layer)
  // projects navy | inspections teal | violations gold | findings purple | fraud/risk red
  (ctx.db.projects || []).forEach(function(row) {
    if (typeof ucCanRead_ === 'function' && !ucCanRead_(ctx, 'projects', row)) return;
    push('projects', row, '#0b3142');
  });
  (ctx.db.inspections || []).forEach(function(row) {
    if (typeof ucCanRead_ === 'function' && !ucCanRead_(ctx, 'inspections', row)) return;
    push('inspections', row, '#087f7a');
  });
  (ctx.db.violations || []).forEach(function(row) {
    if (typeof ucCanRead_ === 'function' && !ucCanRead_(ctx, 'violations', row)) return;
    const permit = String(row.permitState || '');
    const risky = ['missing', 'mismatch'].indexOf(permit) >= 0 ||
      String(row.state || '') === 'open' ||
      /غصب|خلاف|بدون جواز|خودسر/i.test(String(row.observation || '') + String(row.name || ''));
    push('violations', row, '#bd8100', risky ? { risk: true, riskReason: permit === 'missing' ? 'جواز ارائه نشد' : (permit === 'mismatch' ? 'عدم مطابقت جواز' : 'پرونده ساختمانی پرریسک') } : null);
  });
  (ctx.db.findings || []).forEach(function(row) {
    if (typeof ucCanRead_ === 'function' && !ucCanRead_(ctx, 'findings', row)) return;
    // findings may inherit coords from linked project/inspection — skip if none on row
    const c = mzCoordsOf_(row);
    if (!c && row.project) {
      const proj = (ctx.db.projects || []).find(function(p) { return p.id === row.project; });
      if (proj && ucCanRead_(ctx,'projects',proj) && mzCoordsOf_(proj)) {
        const pc = mzCoordsOf_(proj);
        const title = (typeof ucTitle_ === 'function') ? ucTitle_('findings', row) : row.name;
        points.push({
          kind: 'findings', id: row.id, title: String(title || '').slice(0, 120),
          serial: (typeof ucSerial_ === 'function') ? ucSerial_(row) : '',
          lat: pc.lat, lng: pc.lng,
          location: String(proj.location || row.location || '').slice(0, 160),
          state: row.state || '', color: '#6a1b9a', risk: true,
          riskReason: 'یافته نیازمند اقدام / بررسی تقلب احتمالی',
          layer: 'fraud'
        });
        return;
      }
    }
    push('findings', row, '#6a1b9a', { risk: true, riskReason: 'یافته ثبت‌شده' });
  });
  return points;
}

/** Public RPC for map data */
function mazarMapPoints() {
  const ctx = (typeof ucContext_ === 'function') ? ucContext_() : mzRequireStaff_();
  return { points: mzMapPoints_(ctx), center: { lat: 36.7069, lng: 67.1109 }, zoom: 12 }; // Mazar-e-Sharif default
}

/**
 * Returns a self-contained Leaflet + OSM map HTML fragment.
 * Safe to inject into HtmlService pages.
 */
function mzLeafletMapHtml_(options) {
  options = options || {};
  const height = options.height || 380;
  const center = options.center || { lat: 36.7069, lng: 67.1109 };
  const zoom = options.zoom || 12;
  const pointsJson = JSON.stringify(options.points || []).replace(/</g, '\\u003c');
  const cluster = options.cluster !== false;

  return [
    '<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="">',
    cluster ? '<link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css" crossorigin="">' : '',
    cluster ? '<link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css" crossorigin="">' : '',
    '<div id="mz-map" style="width:100%;height:' + height + 'px;border-radius:14px;border:1px solid #d9e4e8;z-index:1;"></div>',
    '<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""><\/script>',
    cluster ? '<script src="https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js" crossorigin=""><\/script>' : '',
    '<script>',
    '(function(){',
    '  var points = ' + pointsJson + ';',
    '  var map = L.map("mz-map").setView([' + center.lat + ',' + center.lng + '],' + zoom + ');',
    '  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{',
    '    maxZoom:19, attribution:"&copy; <a href=\\\"https://www.openstreetmap.org/copyright\\\" target=\\\"_blank\\\" rel=\\\"noopener\\\">OpenStreetMap contributors</a>"',
    '  }).addTo(map);',
    '  var colors = {projects:"#0b3142",inspections:"#087f7a",violations:"#bd8100"};',
    '  var group = (typeof L.markerClusterGroup === "function")',
    '    ? L.markerClusterGroup({showCoverageOnHover:false,maxClusterRadius:50,spiderfyOnMaxZoom:true,disableClusteringAtZoom:17,chunkedLoading:true})',
    '    : L.featureGroup();',
    '  points.forEach(function(p){',
    '    var col = p.color||colors[p.kind]||"#333";',
    '    var icon = L.divIcon({className:"",html:"<div style=\\"width:18px;height:18px;border-radius:50% 50% 50% 0;background:"+col+";border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);transform:rotate(-45deg);\\"></div>",iconSize:[18,18],iconAnchor:[9,18],popupAnchor:[0,-16]});',
    '    var m = L.marker([p.lat,p.lng],{icon:icon});',
    '    var html = "<div style=\\"min-width:140px;direction:rtl;text-align:right\\"><b>"+ (p.title||"") +"</b><br>"+(p.serial?("کد: "+p.serial+"<br>"):"")+(p.location||"")+"<br><small>"+(p.kind||"")+"</small></div>";',
    '    m.bindPopup(html);',
    '    if (group.addLayer) group.addLayer(m); else m.addTo(group);',
    '  });',
    '  if(points.length){ map.addLayer(group); try{ map.fitBounds(group.getBounds().pad(0.2)); }catch(e){} }',
    '})();',
    '<\/script>'
  ].filter(Boolean).join('\\n');
}

/** Single-record map snippet for dossier pages */
function mazarRecordMapHtml(kind, id) {
  const ctx = (typeof ucContext_ === 'function') ? ucContext_() : mzRequireStaff_();
  const row = (ctx.db[kind] || []).find(function(r) { return r.id === id; });
  if (!UC_KINDS_.includes(kind) || !row || !ucCanRead_(ctx,kind,row) || !mzHasCoords_(row)) {
    return { hasMap: false, html: '<div class="empty">مختصات جغرافیایی برای این رکورد ثبت نشده است.</div>' };
  }
  const c = mzCoordsOf_(row);
  const points = [{
    kind: kind, id: row.id,
    title: (typeof ucTitle_ === 'function' ? ucTitle_(kind, row) : row.name) || '',
    serial: (typeof ucSerial_ === 'function' ? ucSerial_(row) : ''),
    lat: c.lat, lng: c.lng,
    location: row.location || '', state: row.state || '',
    color: kind === 'projects' ? '#0b3142' : kind === 'inspections' ? '#087f7a' : '#bd8100'
  }];
  return {
    hasMap: true,
    coords: c,
    html: mzLeafletMapHtml_({ points: points, center: c, zoom: 15, height: 280 })
  };
}

/* ─── Professional executive overview / analytics ────────────────────────── */

/**
 * Full professional overview used by the Unified Center dashboard.
 * Covers all major sections, due dates, follow-ups, and workload.
 */
function mzDashboardContext_(ctx) {
  // Hide only the canonical, unmodified seed rows from operational reporting.
  // Never infer that a record is a sample from its title alone.
  if (!ctx || ctx.config?.mode !== 'live' || typeof withoutTrainingRows_ !== 'function') return ctx;
  return Object.assign({}, ctx, {db: withoutTrainingRows_(ctx.db)});
}

function mzProfessionalOverview_(ctx) {
  ctx = mzDashboardContext_(ctx || (typeof ucContext_ === 'function' ? ucContext_() : null));
  if (!ctx) return {};
  const today = ctx.now.today;
  const visible = function(kind) {
    return (ctx.db[kind] || []).filter(function(row) {
      return row && (typeof ucCanRead_ === 'function' ? ucCanRead_(ctx, kind, row) : true);
    });
  };

  const closed = ['verified', 'archived', 'done', 'cancelled', 'removed'];
  const isComplete = function(row) {
    return closed.includes(String(row.state || '')) || closed.includes(String(row.phase || ''));
  };
  const isOpen = function(row) { return row.state !== 'draft' && !isComplete(row); };
  const isOverdue = function(row) {
    return isOpen(row) && /^\d{4}-\d{2}-\d{2}$/.test(row.due || '') && row.due < today;
  };
  const dueSoon = function(row) {
    if (!isOpen(row) || !/^\d{4}-\d{2}-\d{2}$/.test(row.due || '')) return false;
    const days = (Date.parse(row.due+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/86400000;
    return days >= 0 && days <= 7;
  };

  const letters = visible('letters');
  const tasks = visible('tasks');
  const projects = visible('projects');
  const inspections = visible('inspections');
  const findings = visible('findings');
  const decisions = visible('decisions');
  const complaints = visible('complaints');
  const activities = visible('activities');
  const meetings = visible('meetings');
  const violations = visible('violations');
  const receipts = visible('receipts');
  const requests = visible('requests');

  const section = function(label, rows, extra) {
    const open = rows.filter(isOpen).length;
    const overdue = rows.filter(isOverdue).length;
    const soon = rows.filter(dueSoon).length;
    return Object.assign({
      label: label,
      total: rows.length,
      open: open,
      overdue: overdue,
      dueSoon: soon,
      completed: rows.filter(isComplete).length
    }, extra || {});
  };

  // Collapse a task and its source only when they are actually linked.
  // Different cases can share the same need, title or due date.
  const followUps = [];
  const activeTasks = tasks.filter(isOpen);
  const sourceKeys = new Set(activeTasks.filter(r=>r.sourceKind&&r.sourceId)
    .map(r=>r.sourceKind+'/'+r.sourceId));
  const actionableLetters = letters.filter(function(row) {return row.needsAction === 'yes' && isOpen(row);});
  const lateTasks = activeTasks.filter(isOverdue);
  const overdueFindings = findings.filter(isOverdue);
  const append = function(kind, row) {
    if (!row.id || (kind !== 'tasks' && sourceKeys.has(kind+'/'+row.id))) return;
    followUps.push({
      kind: kind, id: row.id,
      title: row.name || row.subject || row.number || '',
      due: row.due || '', overdue: isOverdue(row),
      priority: row.priority || 'normal', owner: row.owner || '',
      unit: (ctx.db.units || []).find(function(unit) { return unit.id === row.unit; })?.name || ''
    });
  };
  activeTasks.forEach(r=>append('tasks', r));
  findings.filter(isOpen).forEach(r=>append('findings', r));
  actionableLetters.forEach(r=>append('letters', r));
  decisions.filter(isOpen).forEach(r=>append('decisions', r));

  followUps.sort(function(a,b) {
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    if ((a.priority==='urgent') !== (b.priority==='urgent')) return a.priority==='urgent' ? -1 : 1;
    return String(a.due || '9999').localeCompare(String(b.due || '9999'));
  });

  const mapPoints = mzMapPoints_(ctx);

  return {
    today: (typeof solar_ === 'function' ? solar_(today) : today),
    generatedAt: ctx.now.now,
    kpis: {
      openTasks: activeTasks.length,
      overdueTasks: lateTasks.length,
      openFindings: findings.filter(isOpen).length,
      overdueFindings: overdueFindings.length,
      lettersNeedingAction: actionableLetters.length,
      activeProjects: projects.filter(function(r) { return isOpen(r) && (r.phase === 'active' || r.phase === 'progress'); }).length,
      fieldVisits: inspections.filter(function(r) {return r.state !== 'draft';}).length,
      openComplaints: complaints.filter(isOpen).length,
      openViolations: violations.filter(isOpen).length,
      mapPoints: mapPoints.length
    },
    sections: {
      projects: section('پروژه‌ها', projects, {
        active: projects.filter(function(r) { return isOpen(r) && (r.phase === 'active' || r.phase === 'progress'); }).length,
        withCoords: projects.filter(mzHasCoords_).length
      }),
      letters: section('مکاتیب', letters, {
        needingAction: letters.filter(function(r) { return r.needsAction === 'yes' && isOpen(r); }).length
      }),
      meetings: section('جلسات', meetings),
      decisions: section('فیصله‌ها و هدایات', decisions),
      tasks: section('وظایف و تعقیب', tasks),
      inspections: section('بازدیدهای ساحوی', inspections, {
        withCoords: inspections.filter(mzHasCoords_).length
      }),
      findings: section('یافته‌ها', findings),
      plans: section('پلان و اجراآت', activities),
      complaints: section('شکایات و خدمات شهری', complaints),
      violations: section('پرونده‌های ساختمانی', violations, {
        withCoords: violations.filter(mzHasCoords_).length
      }),
      documents: section('اسناد درخواستی / دریافتی', requests.concat(receipts))
    },
    followUps: followUps.slice(0, 40),
    dueSoon: followUps.filter(function(x) { return !x.overdue && x.due; }).slice(0, 15),
    overdueList: followUps.filter(function(x) { return x.overdue; }).slice(0, 20),
    map: {
      points: mapPoints,
      center: { lat: 36.7069, lng: 67.1109 },
      zoom: 12
    }
  };
}

/** RPC entry for the professional overview */
function mazarProfessionalOverview() {
  const ctx = (typeof ucContext_ === 'function') ? ucContext_() : mzRequireStaff_();
  return mzProfessionalOverview_(ctx);
}

/** Enhance existing dashboard when called */
function mazarEnhancedDashboard() {
  const ctx = (typeof ucContext_ === 'function') ? ucContext_() : mzRequireStaff_();
  const reportingCtx = mzDashboardContext_(ctx);
  const base = (typeof ucDashboard_ === 'function') ? ucDashboard_(reportingCtx) : {};
  const overview = mzProfessionalOverview_(reportingCtx);
  const spatial = (typeof mzSpatialIntelligence_ === 'function') ? mzSpatialIntelligence_(reportingCtx) : null;
  let executive=null;
  try { executive=mzExecutiveAnalytics_(reportingCtx); } catch (error) { executive={unavailable:true}; console.error('Executive dashboard analytics unavailable'); }
  return Object.assign({}, base, {
    executive: executive,
    professional: overview,
    map: overview.map,
    kpis: overview.kpis,
    followUps: overview.followUps,
    overdueList: overview.overdueList,
    dueSoon: overview.dueSoon,
    sections: overview.sections,
    spatial: spatial
  });
}

/** Approved HR reporting structure, separate from login accounts and employee reviews. */
function mzExecutiveOrg_(ctx) {
  function graph(rows) {
    const byId = new Map(), duplicates = new Set(), invalid = new Set();
    rows.forEach(r=>{
      if(!r.id || !r.label){invalid.add(r);return;}
      if(byId.has(r.id))duplicates.add(r.id);
      else byId.set(r.id,r);
    });
    const good = new Map();
    function reachesRoot(row,path) {
      if(!row || duplicates.has(row.id) || path.has(row.id))return false;
      if(good.has(row.id))return good.get(row.id);
      const next = new Set(path);next.add(row.id);
      // A chain this deep cannot be usefully displayed as a hierarchy.
      if(next.size>64)return false;
      const ok=!row.parent || reachesRoot(byId.get(row.parent),next);
      good.set(row.id,ok);return ok;
    }
    const nodes = rows.filter(r=>!invalid.has(r)&&reachesRoot(r,new Set()))
      .sort((a,b)=>a.label.localeCompare(b.label,'fa'));
    return {nodes,excluded:rows.length-nodes.length};
  }
  const units=(ctx.db.units||[]).filter(r=>r.id&&r.state!=='draft'&&r.state!=='archived'&&r.state!=='removed')
    .map(r=>({id:r.id,parent:r.parent||'',label:r.name||'',type:r.type||''}));
  const structure=graph(units);
  const admin=ctx.user.role==='admin';
  const fallback=status=>({source:'units',status,admin,nodes:structure.nodes,excluded:structure.excluded});
  if(!admin)return fallback('units');
  try {
    const sheet=SpreadsheetApp.openById(ctx.config.book).getSheetByName('HR_Org_Positions');
    if(!sheet || sheet.getLastRow()<2)return fallback('waiting');
    const last=sheet.getLastRow();
    if(last>2001)return fallback('limit');
    const values=sheet.getRange(1,1,last,6).getDisplayValues().map(row=>row.map(v=>v.trim()));
    const expected=['Position_ID','Reports_To_ID','Unit_ID','Position_Title','Status','Incumbent_Name'];
    if(expected.some((k,i)=>values[0][i]!==k))return fallback('headers');
    const unitIds=new Map(units.map(r=>[r.id,r.label]));
    const idOK=s=>/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(s);
    const input=values.slice(1).filter(row=>row.some(Boolean));
    const valid=[], occurrences=new Map();
    input.forEach(([id])=>occurrences.set(id,(occurrences.get(id)||0)+1));
    input.forEach(([id,parent,unit,label,status,name])=>{
      if(!idOK(id)||occurrences.get(id)!==1||(parent&&!idOK(parent))||!unitIds.has(unit)||!label||label.length>160||
        !['filled','vacant'].includes(status)||name.length>160||(status==='vacant'&&name)) return;
      valid.push({id,parent,unit,label,status,unitLabel:unitIds.get(unit),name});
    });
    const hr=graph(valid);
    const excluded=input.length-hr.nodes.length;
    return {source:'hr',status:hr.nodes.length?'ready':'invalid',admin,nodes:hr.nodes,excluded};
  } catch (error) {
    return fallback('unavailable');
  }
}

/** Counts are based on authorized records, not on account totals or inferred history. */
function mzExecutiveAnalytics_(ctx) {
  if(!['admin','expert','leadership'].includes(ctx.user.role)) return null;
  const today=ctx.now.today, end=Date.parse(today+'T00:00:00Z'), day=86400000;
  const iso=offset=>new Date(end+offset*day).toISOString().slice(0,10);
  const dateOK=s=>typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s+'T00:00:00Z')) && new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
  const between=(s,start,finish)=>dateOK(s)&&s>=start&&s<=finish;
  const terminal=r=>['verified','archived','done','cancelled','removed'].includes(r.state)||
    ['completed','done','cancelled','archived'].includes(r.phase);
  const records=kind=>(ctx.db[kind]||[]).filter(r=>r?.id&&
    !['draft','cancelled','removed'].includes(r.state)&&!['cancelled','removed'].includes(r.phase)&&ucCanRead_(ctx,kind,r));
  const projects=records('projects'), visits=records('inspections'), findings=records('findings');
  const decisions=records('decisions'), activities=records('activities');
  const requests=records('requests');
  const maps=list=>new Map(list.map(r=>[r.id,r]));
  const projectsById=maps(projects), visitsById=maps(visits);
  const number=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
  const percent=v=>number(v)!==null&&v<=100?v:null;
  const districtIds=p=>typeof projectDistrictIds_==='function'?projectDistrictIds_(p):[p.district];
  const visitProject=v=>projectsById.get(v.project);
  const coverageByProject=new Map(projects.map(p=>[p.id,districtIds(p)]));
  const districtSet=(row,project)=>{
    if(row.district)return [row.district];
    const ids=project?coverageByProject.get(project.id)||[]:[];
    return ids.length===1?ids:[];
  };
  const summarizedProject=p=>{
    const verified=percent(p.verified), planned=percent(p.planned), reported=percent(p.reported);
    const due=effectiveDue_('projects',p);
    return {id:p.id,title:p.name||p.id,planned,verified,reported,
      late:['active','progress'].includes(p.phase)&&!terminal(p)&&dateOK(due)&&due<today,
      gap:planned!==null&&verified!==null?Math.round((planned-verified)*10)/10:null,
      budget:number(p.budget),spent:number(p.snapshot?.metrics?.spent)};
  };
  const tracked=projects.filter(p=>['active','progress'].includes(p.phase)&&!terminal(p)).map(summarizedProject);
  const portfolio=projects.filter(p=>!['procurement'].includes(p.phase)).map(summarizedProject);
  const finance=ctx.user.role!=='admin'?null:(()=>{
    const paired=portfolio.filter(p=>p.budget!==null&&p.spent!==null);
    return {covered:paired.length,total:portfolio.length,budget:paired.reduce((s,p)=>s+p.budget,0),
      spent:paired.reduce((s,p)=>s+p.spent,0)};
  })();
  const units=(ctx.db.units||[]).filter(r=>r.id&&r.type==='district'&&r.state!=='archived'&&r.state!=='draft'&&r.state!=='removed');
  const districts=units.map((unit,i)=>({id:unit.id,label:unit.name||unit.id,order:Number(String(unit.id).match(/-(\d+)$/)?.[1])||i+1}))
    .sort((a,b)=>a.order-b.order);
  const openFindings=findings.filter(r=>!terminal(r));
  const closureDay=r=>{
    const stamp=r.closed;
    if(dateOK(stamp))return stamp;
    const when=typeof stamp==='string'&&/T/.test(stamp)?new Date(stamp):null;
    return when&&Number.isFinite(when.getTime())?Utilities.formatDate(when,ZONE_,'yyyy-MM-dd'):'';
  };
  const closures=findings.filter(r=>['verified','archived'].includes(r.state)).map(closureDay).filter(Boolean);
  const openDecisions=decisions.filter(r=>!terminal(r));
  const openRequests=requests.filter(r=>!terminal(r)&&['waiting','returned'].includes(requestState_(ctx.db,r)));
  const byPeriod=[30,90,180].map(days=>{
    const start=iso(1-days),prevStart=iso(1-2*days),prevEnd=iso(-days);
    const inspectionCount=(a,b)=>visits.filter(v=>between(v.date,a,b)).length;
    const projectIds=new Set(visits.filter(v=>between(v.date,start,today)&&projectsById.has(v.project)).map(v=>v.project));
    const activeInspected=tracked.filter(p=>projectIds.has(p.id)).length;
    const due=activities.filter(r=>between(r.due,start,today));
    const actual=due.filter(r=>dateOK(r.actual)&&r.actual<=today);
    const onTime=actual.filter(r=>r.actual<=r.due);
    const groups=districts.map(unit=>({
      id:unit.id,label:unit.label,
      visits:visits.filter(r=>between(r.date,start,today)&&districtSet(r,visitProject(r)).includes(unit.id)).length,
      findings:openFindings.filter(r=>{
        const visit=visitsById.get(r.inspection);
        const project=visitProject(visit||{})||projectsById.get(entryValue_('findings',r,'project'));
        return districtSet(r.district?r:(visit||r),project).includes(unit.id);
      }).length
    }));
    const windows=Array.from({length:6},(_,i)=>{
      const from=iso(1-days+days/6*i),to=iso(-days+days/6*(i+1));
      return {from,to,visits:inspectionCount(from,to),
        closed:closures.filter(d=>between(d,from,to)).length};
    });
    return {days,start,today,visits:inspectionCount(start,today),previousVisits:inspectionCount(prevStart,prevEnd),
      activeInspected,dueActivities:due.length,actualActivities:actual.length,onTimeActivities:onTime.length,
      closedFindings:closures.filter(d=>between(d,start,today)).length,
      windows,districts:groups};
  });
  const risks=tracked.filter(p=>p.late||(p.gap!==null&&p.gap>0))
    .sort((a,b)=>Number(b.late)-Number(a.late)||(b.gap||0)-(a.gap||0))
    .slice(0,10).map(({budget,spent,...p})=>p);
  return {byPeriod,active:tracked.length,lateProjects:tracked.filter(p=>p.late).length,
    progressCoverage:tracked.filter(p=>p.gap!==null).length,risks,finance,
    openFindings:openFindings.length,openDecisions:openDecisions.length,
    overdueDecisions:openDecisions.filter(r=>dateOK(r.due)&&r.due<today).length,
    openRequests:openRequests.length,overdueRequests:openRequests.filter(r=>dateOK(r.due)&&r.due<today).length,
    undatedVisits:visits.filter(r=>!dateOK(r.date)).length,org:mzExecutiveOrg_(ctx)};
}
