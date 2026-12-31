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

/** District attribution comes only from stored references, never from point-in-polygon. */
function mzExplicitDistrictIds_(ctx, row, kind, allowedDistrictIds) {
  const values = [];
  const districtIds = allowedDistrictIds || new Set((ctx.db.units || []).filter(unit =>
    unit && unit.id && unit.state !== 'archived' && unit.state !== 'draft' && unit.state !== 'removed' &&
      (String(unit.type || '').toLowerCase() === 'district' || /ناحیه/.test(String(unit.name || '')))
  ).map(unit => String(unit.id)));
  const add = value => {
    if (Array.isArray(value)) { value.forEach(add); return; }
    const id = String(value == null ? '' : value).trim();
    if (id && districtIds.has(id) && !values.includes(id)) values.push(id);
  };
  if (!row) return values;
  add(row.district); add(row.districtId); add(row.nahia); add(row.nahiaId);
  add(row.districts); add(row.nahias); add(row.unit); add(row.unitId); add(row.Responsible_Unit);
  let project = String(kind || '') === 'projects' ? row : null;
  const projectId = row.project || row.projectId || row.relatedProjectId || row.Related_Project_ID ||
    (row.sourceKind === 'projects' ? row.sourceId : '');
  if (!project && projectId) project = (ctx.db.projects || []).find(item => String(item.id) === String(projectId)) || null;
  if (project && typeof projectDistrictIds_ === 'function') {
    const ids = projectDistrictIds_(project);
    (Array.isArray(ids) ? ids : [ids]).forEach(add);
  }
  return values;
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
      districtIds: mzExplicitDistrictIds_(ctx, row, kind),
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
          state: row.state || '', districtIds: mzExplicitDistrictIds_(ctx, proj, 'projects'),
          color: '#6a1b9a', risk: true,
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
  const height = Math.min(900, Math.max(160, Number(options.height) || 380));
  const centerIn = options.center || {};
  const center = {
    lat: Number.isFinite(Number(centerIn.lat)) ? Number(centerIn.lat) : 36.7069,
    lng: Number.isFinite(Number(centerIn.lng)) ? Number(centerIn.lng) : 67.1109
  };
  const zoom = Math.min(19, Math.max(3, Number(options.zoom) || 12));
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
    '  var tiles=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{',
    '    maxZoom:19, attribution:"&copy; <a href=\\\"https://www.openstreetmap.org/copyright\\\" target=\\\"_blank\\\" rel=\\\"noopener\\\">OpenStreetMap contributors</a>"',
    '  }).addTo(map);',
    '  var tileErrors=0,tileLoaded=false;',
    '  tiles.on("tileload",function(){tileLoaded=true;});',
    '  tiles.on("tileerror",function(){tileErrors++;if(tileErrors>=3&&!tileLoaded){var box=document.getElementById("mz-map");if(box&&!box.querySelector("[data-mz-tile-fallback]")){var note=document.createElement("div");note.setAttribute("data-mz-tile-fallback","1");note.setAttribute("dir","rtl");note.style.cssText="padding:12px;font:14px sans-serif";note.textContent="نقشه پس‌زمینه در دسترس نیست؛ اتصال اینترنت را بررسی کنید.";box.appendChild(note);}}});',
    '  function esc(v){return String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}',
    '  var colors = {projects:"#0b3142",inspections:"#087f7a",violations:"#bd8100"};',
    '  var group = (typeof L.markerClusterGroup === "function")',
    '    ? L.markerClusterGroup({showCoverageOnHover:false,maxClusterRadius:50,spiderfyOnMaxZoom:true,disableClusteringAtZoom:17,chunkedLoading:true})',
    '    : L.featureGroup();',
    '  points.forEach(function(p){',
    '    var col = /^#[0-9a-fA-F]{3,8}$/.test(String(p.color||""))?p.color:(colors[p.kind]||"#333");',
    '    var icon = L.divIcon({className:"",html:"<div style=\\"width:18px;height:18px;border-radius:50% 50% 50% 0;background:"+col+";border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);transform:rotate(-45deg);\\"></div>",iconSize:[18,18],iconAnchor:[9,18],popupAnchor:[0,-16]});',
    '    var m = L.marker([p.lat,p.lng],{icon:icon});',
    '    var html = "<div style=\\"min-width:140px;direction:rtl;text-align:right\\"><b>"+ esc(p.title) +"</b><br>"+(p.serial?("کد: "+esc(p.serial)+"<br>"):"")+esc(p.location)+"<br><small>"+esc(p.kind)+"</small></div>";',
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

function mzProfessionalOverview_(ctx, gisContext) {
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

  // Linked tasks and source records have independent deadlines and dossier actions.
  const followUps = [];
  const activeTasks = tasks.filter(isOpen);
  const actionableLetters = letters.filter(function(row) {return row.needsAction === 'yes' && isOpen(row);});
  const lateTasks = activeTasks.filter(isOverdue);
  const overdueFindings = findings.filter(isOverdue);
  const append = function(kind, row) {
    if (!row.id) return;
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
  const gis = mzGISMapData_(gisContext || ctx);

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
      zoom: 12,
      gis: gis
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
  const overview = mzProfessionalOverview_(reportingCtx, ctx);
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

/* ─── Municipal GIS feature register (additive; existing core registers untouched) ─── */

const MZ_GIS_SHEET_ = 'MZ_GIS_Features';
const MZ_GIS_HEADERS_ = Object.freeze([
  'Feature_ID','Feature_Type','Geometry_Type','Name','Map_Label','Geometry_JSON',
  'Nahia_ID','Related_Kind','Related_ID','Source','Confidence','Work_Status','State',
  'Notes','Created_By','Created_At','Updated_By','Updated_At','Revision','History_JSON'
]);
const MZ_GIS_POINT_TYPES_ = Object.freeze([
  'residential','commercial','government','municipal','market','school','health','service','other'
]);
const MZ_GIS_LINE_TYPES_ = Object.freeze(['road_work','road','canal','drainage']);

function mzGISContext_() {
  if (typeof workflowHubContext_ === 'function') return workflowHubContext_();
  const ctx = typeof ucContext_ === 'function' ? ucContext_() : mzRequireStaff_();
  return ctx;
}

function mzGISSheet_(book, required) {
  const sheet = book.getSheetByName(MZ_GIS_SHEET_);
  if (!sheet) {
    check_(!required, 'setup', 'دفتر مکان‌ها هنوز آماده نشده است؛ ابتدا مدیر سیستم آن را راه‌اندازی کند.');
    return null;
  }
  check_(sheet.getLastRow() >= 1, 'setup', 'سرستون‌های دفتر مکان‌ها موجود نیست.');
  const current = sheet.getRange(1, 1, 1, MZ_GIS_HEADERS_.length).getDisplayValues()[0];
  check_(JSON.stringify(current) === JSON.stringify(MZ_GIS_HEADERS_),
    'setup', 'ساختار دفتر مکان‌ها با نسخۀ مورد انتظار یکسان نیست؛ هیچ معلوماتی تغییر نکرد.');
  return sheet;
}

function mzGISReadRows_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, MZ_GIS_HEADERS_.length).getDisplayValues();
  return values.map(function(values, index) {
    const row = {_row:index + 2};
    MZ_GIS_HEADERS_.forEach(function(key, col) { row[key] = values[col] || ''; });
    try { row.geometry = JSON.parse(row.Geometry_JSON || 'null'); } catch (_) { row.geometry = null; }
    try { row.history = JSON.parse(row.History_JSON || '[]'); } catch (_) { row.history = []; }
    return row;
  }).filter(row => row.Feature_ID);
}

function mzGISDistricts_(ctx) {
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹', arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  return (ctx.db.units || []).filter(function(row) {
    return row && row.id && row.state !== 'archived' && row.state !== 'draft' && row.state !== 'removed' &&
      (String(row.type || '').toLowerCase() === 'district' || /ناحیه/.test(String(row.name || '')));
  }).map(function(row) {
    const name = String(row.name || '').trim();
    const ascii = name.replace(/[۰-۹٠-٩]/g, ch => {
      const p = persianDigits.indexOf(ch);
      return String(p >= 0 ? p : arabicDigits.indexOf(ch));
    });
    const nameMatch = ascii.match(/(?:ناحیه|district|pd)\s*0*(\d{1,2})/i);
    const idMatch = String(row.id).match(/(?:nahia|district|pd|d)[-_ ]*0*(\d{1,2})$/i);
    const number = nameMatch ? Number(nameMatch[1]) : (idMatch ? Number(idMatch[1]) : null);
    return {id:String(row.id),name:name,number:number};
  }).sort((a,b)=>(a.number || 99)-(b.number || 99) || a.name.localeCompare(b.name,'fa'));
}

function mzGISProjects_(ctx) {
  return (ctx.db.projects || []).filter(function(row) {
    return row && row.id && row.state !== 'draft' &&
      (typeof ucCanRead_ !== 'function' || ucCanRead_(ctx,'projects',row));
  }).map(function(row) {
    return {
      id:String(row.id),
      name:String((typeof ucTitle_ === 'function' ? ucTitle_('projects',row) : row.name || row.title) || row.id).slice(0,180),
      serial:String((typeof ucSerial_ === 'function' ? ucSerial_(row) : row.serial) || ''),
      state:String(row.state || row.phase || '')
    };
  }).sort((a,b)=>a.name.localeCompare(b.name,'fa')).slice(0,500);
}

/** Read-only map GIS payload for dashboard clients whose legacy bootstrap omits add-on fields. */
function mazarGISReadFeatures() {
  const ctx = mzGISContext_();
  return mzGISMapData_(ctx);
}

function mzGISMapData_(ctx) {
  const book = SpreadsheetApp.openById(ctx.config.book);
  const sheet = mzGISSheet_(book, false);
  const rows = mzGISReadRows_(sheet).filter(row => row.State !== 'archived');
  const role = String(ctx.user.role || '').toLowerCase();
  const manager = isManager_(ctx.user);
  const features = rows.map(function(row) {
    const owner = String(row.Created_By || '');
    return {
      id:row.Feature_ID, featureType:row.Feature_Type, geometryType:row.Geometry_Type,
      name:row.Name, label:row.Map_Label, geometry:row.geometry,
      nahiaId:row.Nahia_ID, relatedKind:row.Related_Kind, relatedId:row.Related_ID,
      source:row.Source, confidence:row.Confidence, workStatus:row.Work_Status,
      state:row.State, notes:row.Notes, revision:Number(row.Revision || 1),
      createdBy:owner, canEdit:manager,
      canVerify:manager
    };
  }).filter(row => row.geometry && row.geometry.type && row.geometry.coordinates);
  const districts = mzGISDistricts_(ctx);
  const projects = mzGISProjects_(ctx);
  const explicitDistrictIds = new Set(districts.map(d=>String(d.id)));
  const relatedKinds = ['projects','letters','decisions','tasks','inspections','findings','violations','complaints','activities','requests','receipts','reports','contracts'];
  const kindLabels = {projects:'پروژه',letters:'مکتوب',decisions:'هدایت / فیصله',tasks:'پیگیری',inspections:'بازدید ساحوی',findings:'یافته',violations:'ساختمان / تخلف',complaints:'شکایت',activities:'فعالیت',requests:'اسناد درخواستی',receipts:'اسناد دریافتی',reports:'گزارش',contracts:'قرارداد'};
  const summaries = new Map();
  districts.forEach(function(district) {
    const existing = summaries.get(String(district.id));
    const counts = existing ? existing.counts : {}, records = existing ? existing.records : [];
    district.relatedSummary = {counts:counts,records:records};
    summaries.set(String(district.id), district.relatedSummary);
  });
  if (summaries.size) relatedKinds.forEach(function(kind) {
    (ctx.db[kind] || []).forEach(function(row) {
      if (!row || !row.id || (typeof ucCanRead_ === 'function' && !ucCanRead_(ctx,kind,row))) return;
      const ids = mzExplicitDistrictIds_(ctx,row,kind,explicitDistrictIds);
      let record;
      ids.forEach(function(id) {
        const summary = summaries.get(id);
        summary.counts[kind] = (summary.counts[kind] || 0) + 1;
        if (summary.records.length >= 80) return;
        if (!record) {
          const title = typeof ucTitle_ === 'function' ? ucTitle_(kind,row) : row.name || row.subject || row.title || row.id;
          record = {kind:kind,id:String(row.id),title:String(title || row.id).slice(0,160),
            serial:String((typeof ucSerial_ === 'function' ? ucSerial_(row) : row.serial) || ''),
            state:String(row.state || row.phase || '')};
        }
        summary.records.push(record);
      });
    });
  });
  summaries.forEach(summary => { summary.counts.gis = 0; });
  features.forEach(function(feature) {
    const summary = summaries.get(String(feature.nahiaId));
    if (!summary) return;
    summary.counts.gis += 1;
    if (summary.records.length < 80) {
      summary.records.push({kind:'gis',id:feature.id,title:feature.label || feature.name,serial:'',state:feature.state});
    }
  });
  return {
    ready:!!sheet, features:features,
    districts:districts, projects:projects,
    counts:{
      total:features.length,
      pending:features.filter(row=>row.state==='draft').length,
      verified:features.filter(row=>row.state==='verified').length,
      roadSegments:features.filter(row=>row.geometryType==='LineString').length
    }
  };
}

/** One-time manager-only setup. Creates only MZ_GIS_Features; does not touch existing tabs or records. */
function mazarGISSetupRegister() {
  return locked_(function() {
    const ctx = mzGISContext_();
    check_(isManager_(ctx.user), 'access', 'آماده‌سازی دفتر GIS فقط برای آمر سیستم مجاز است.');
    const book = SpreadsheetApp.openById(ctx.config.book);
    let sheet = book.getSheetByName(MZ_GIS_SHEET_);
    if (sheet) {
      mzGISSheet_(book, true);
      return {ok:true,existing:true,sheet:MZ_GIS_SHEET_};
    }
    check_(ctx.config.backups, 'setup', 'پوشۀ پشتیبان سیستم مشخص نیست؛ پیش از ایجاد دفتر GIS آن را تنظیم کنید.');
    const backup = DriveApp.getFileById(ctx.config.book).makeCopy(
      'Mazar M&E — before GIS feature register — ' + ctx.now.now,
      DriveApp.getFolderById(ctx.config.backups)
    );
    sheet = book.insertSheet(MZ_GIS_SHEET_);
    sheet.getRange(1,1,1,MZ_GIS_HEADERS_.length).setValues([MZ_GIS_HEADERS_])
      .setFontWeight('bold').setBackground('#dcefee');
    sheet.setFrozenRows(1);
    sheet.setRightToLeft(true);
    sheet.autoResizeColumns(1, Math.min(MZ_GIS_HEADERS_.length, 12));
    SpreadsheetApp.flush();
    return {ok:true,existing:false,sheet:MZ_GIS_SHEET_,backupId:backup.getId()};
  });
}

function mzGISValidateGeometry_(featureType, geometryType, coordinates) {
  const expected = MZ_GIS_LINE_TYPES_.includes(featureType) ? 'LineString' :
    MZ_GIS_POINT_TYPES_.includes(featureType) ? (geometryType === 'Polygon' ? 'Polygon' : 'Point') : '';
  check_(expected && geometryType === expected, 'geometry', 'نوع مکان با شکل هندسی انتخاب‌شده همخوان نیست.');
  const validPair = pair => Array.isArray(pair) && pair.length === 2 &&
    Number.isFinite(Number(pair[0])) && Number.isFinite(Number(pair[1])) &&
    Number(pair[0]) >= -180 && Number(pair[0]) <= 180 &&
    Number(pair[1]) >= -90 && Number(pair[1]) <= 90;
  if (geometryType === 'Point') {
    check_(validPair(coordinates), 'geometry', 'مختصات نقطه معتبر نیست.');
    return [Number(coordinates[0]), Number(coordinates[1])];
  }
  if (geometryType === 'Polygon') {
    check_(Array.isArray(coordinates) && coordinates.length === 1 && Array.isArray(coordinates[0]) && coordinates[0].length >= 4 && coordinates[0].length <= 501 && coordinates[0].every(validPair), 'geometry', 'حدود ساختمان باید حداقل سه نقطۀ معتبر و حلقۀ بسته داشته باشد.');
    const ring = coordinates[0].map(pair=>[Number(pair[0]),Number(pair[1])]);
    const first = ring[0], last = ring[ring.length-1];
    check_(first[0] === last[0] && first[1] === last[1], 'geometry', 'خط پایانی حدود ساختمان باید به نقطۀ آغاز وصل باشد.');
    check_(new Set(ring.slice(0,-1).map(pair=>pair.join(','))).size >= 3, 'geometry', 'برای حدود ساختمان حداقل سه نقطۀ جداگانه لازم است.');
    return [ring];
  }
  check_(Array.isArray(coordinates) && coordinates.length >= 2 && coordinates.length <= 300 && coordinates.every(validPair), 'geometry', 'مسیر باید حداقل دو و حداکثر ۳۰۰ نقطۀ معتبر داشته باشد.');
  return coordinates.map(pair=>[Number(pair[0]),Number(pair[1])]);
}

function mzGISCell_(value) {
  if (value == null) return '';
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return text.startsWith('=') ? "'" + text : text;
}

function mzGISFeatureById_(rows, id) {
  return rows.find(row=>String(row.Feature_ID)===String(id)) || null;
}

/** Create a map-only place or road segment, or revise an owned draft. */
function mazarGISSaveFeature(input) {
  return locked_(function() {
    const ctx = mzGISContext_();
    const role = String(ctx.user.role || '').toLowerCase();
    const manager = isManager_(ctx.user);
    check_(manager || role === 'expert', 'access', 'ثبت مکان فقط برای آمر سیستم و کارشناسان مجاز است.');
    const data = input || {};
    const featureType = String(data.featureType || '');
    const geometryType = String(data.geometryType || '');
    const geometry = mzGISValidateGeometry_(featureType, geometryType, data.coordinates);
    const name = String(data.name || '').trim().slice(0,180);
    const label = String(data.label || name).trim().slice(0,100);
    check_(name.length >= 2 && label.length >= 1, 'input', 'نام و برچسب مکان را وارد کنید.');
    const note = String(data.notes || '').trim().slice(0,2000);
    const source = ['field_gps','map_digitized','official_document','reported'].includes(data.source) ? data.source : 'map_digitized';
    const confidence = ['surveyed','gps','approximate','document','unverified'].includes(data.confidence) ? data.confidence : 'unverified';
    const workStatus = ['planned','active','suspended','completed','not_applicable'].includes(data.workStatus) ? data.workStatus : 'not_applicable';
    const book = SpreadsheetApp.openById(ctx.config.book);
    const sheet = mzGISSheet_(book, true);
    const rows = mzGISReadRows_(sheet);
    const districts = mzGISDistricts_(ctx);
    const nahiaId = String(data.nahiaId || '').trim();
    check_(nahiaId && districts.some(row=>row.id===nahiaId), 'nahia', 'ناحیۀ مرتبط را از فهرست ادارات ناحیه انتخاب کنید؛ مختصات به تنهایی ناحیه را تعیین نمی‌کند.');
    const relatedKind = String(data.relatedKind || '').trim();
    const relatedId = String(data.relatedId || '').trim();
    if (featureType === 'road_work') check_(relatedKind === 'projects' && relatedId, 'project', 'هر قطعه سرک ساختمانی باید به دوسیۀ یک پروژه مرتبط شود.');
    if (relatedId) {
      check_(relatedKind === 'projects', 'related', 'فعلاً ارتباط مکان با دوسیۀ پروژه پشتیبانی می‌شود.');
      const project = (ctx.db.projects || []).find(row=>String(row.id)===relatedId);
      check_(project && (typeof ucCanRead_ !== 'function' || ucCanRead_(ctx,'projects',project)), 'related', 'دوسیۀ پروژه پیدا نشد یا دسترسی ندارید.');
    }
    const now = ctx.now && ctx.now.now ? ctx.now.now : new Date().toISOString();
    const actor = String(ctx.user.id || 'unknown');
    const id = String(data.id || '').trim();
    let current = id ? mzGISFeatureById_(rows,id) : null;
    if (id) {
      check_(current, 'missing', 'مکان مورد نظر پیدا نشد.');
      check_(Number(data.revision) === Number(current.Revision || 1), 'conflict', 'این مکان تغییر کرده است؛ فهرست را تازه کنید.');
      check_(manager,
        'access', 'ویرایش مکان ثبت‌شده فقط برای مدیر مجاز است.');
    }
    const history = current ? (current.history || []) : [];
    history.push({at:now,by:actor,action:id?'update':'create',name:name,geometryType:geometryType});
    const next = {
      Feature_ID:current ? current.Feature_ID : 'GIS-' + Utilities.getUuid().replace(/-/g,'').slice(0,20).toUpperCase(),
      Feature_Type:featureType, Geometry_Type:geometryType, Name:name, Map_Label:label,
      Geometry_JSON:JSON.stringify({type:geometryType,coordinates:geometry}),
      Nahia_ID:nahiaId, Related_Kind:relatedKind, Related_ID:relatedId,
      Source:source, Confidence:confidence, Work_Status:workStatus,
      State:current ? current.State : 'draft', Notes:note,
      Created_By:current ? current.Created_By : actor,
      Created_At:current ? current.Created_At : now,
      Updated_By:actor, Updated_At:now, Revision:current ? Number(current.Revision || 1)+1 : 1,
      History_JSON:JSON.stringify(history.slice(-50))
    };
    const values = MZ_GIS_HEADERS_.map(key=>mzGISCell_(next[key]));
    if (current) sheet.getRange(current._row,1,1,MZ_GIS_HEADERS_.length).setValues([values]);
    else sheet.getRange(sheet.getLastRow()+1,1,1,MZ_GIS_HEADERS_.length).setValues([values]);
    SpreadsheetApp.flush();
    return {ok:true,id:next.Feature_ID,revision:next.Revision,state:next.State};
  });
}

/** Manager review gate for spatial records. */
function mazarGISReviewFeature(input) {
  return locked_(function() {
    const ctx = mzGISContext_();
    check_(isManager_(ctx.user), 'access', 'تأیید یا آرشیف مکان فقط برای آمر سیستم مجاز است.');
    const data = input || {};
    const action = String(data.action || '');
    check_(['verify','archive'].includes(action), 'input', 'عملیات بازبینی معتبر نیست.');
    const book = SpreadsheetApp.openById(ctx.config.book);
    const sheet = mzGISSheet_(book, true);
    const rows = mzGISReadRows_(sheet);
    const current = mzGISFeatureById_(rows,data.id);
    check_(current, 'missing', 'مکان مورد نظر پیدا نشد.');
    check_(Number(data.revision) === Number(current.Revision || 1), 'conflict', 'این مکان تغییر کرده است؛ دوباره تازه‌سازی کنید.');
    const now = ctx.now && ctx.now.now ? ctx.now.now : new Date().toISOString();
    const history = current.history || [];
    history.push({at:now,by:String(ctx.user.id || ''),action:action});
    const patch = Object.assign({}, current, {
      State:action==='verify'?'verified':'archived',
      Updated_By:String(ctx.user.id || ''), Updated_At:now,
      Revision:Number(current.Revision || 1)+1, History_JSON:JSON.stringify(history.slice(-50))
    });
    const values = MZ_GIS_HEADERS_.map(key=>mzGISCell_(patch[key]));
    sheet.getRange(current._row,1,1,MZ_GIS_HEADERS_.length).setValues([values]);
    SpreadsheetApp.flush();
    return {ok:true,state:patch.State,revision:patch.Revision};
  });
}

/** Return only explicitly linked M&E records; never match by distance or similar text. */
function mazarGISRelatedRecords(kind, id) {
  const ctx = mzGISContext_();
  check_(kind === 'projects', 'input', 'نمایش روابط مکانی فعلاً از دوسیۀ پروژه آغاز می‌شود.');
  const project = (ctx.db.projects || []).find(row=>String(row.id)===String(id));
  check_(project && typeof ucCanRead_ === 'function' && ucCanRead_(ctx,'projects',project), 'access', 'دوسیه پیدا نشد یا دسترسی ندارید.');
  const relations = [
    ['inspections',['project','projectId','Project_Record_ID']],
    ['findings',['project','projectId','Project_Record_ID']],
    ['violations',['project','projectId','Project_Record_ID']],
    ['letters',['project','projectId','relatedProjectId','Related_Project_ID']],
    ['tasks',['project','projectId','relatedProjectId']],
    ['decisions',['project','projectId','relatedProjectId']],
    ['requests',['project','projectId','relatedProjectId']],
    ['receipts',['project','projectId','relatedProjectId']],
    ['reports',['project','projectId','relatedProjectId']],
    ['contracts',['project','projectId','relatedProjectId']]
  ];
  const result = [];
  relations.forEach(function(pair) {
    const register = pair[0];
    (ctx.db[register] || []).forEach(function(row) {
      if (!row || !row.id || (typeof ucCanRead_ === 'function' && !ucCanRead_(ctx,register,row))) return;
      if(row.state==='draft'||row.state==='deleted')return;
      const keys=[...new Set(pair[1].map(key=>row[key]).filter(Boolean))];
      if(register==='findings'&&row.inspection&&!ctx.db.inspections.some(v=>v.id===row.inspection&&v.project===project.id&&ucCanRead_(ctx,'inspections',v)))return;
      if(register==='findings')keys.push(projectOf_(ctx.db,register,row));
      if(keys.some(key=>key!==project.id))return;
      const direct = keys.length>0;
      const source = String(row.sourceKind || '')==='projects' && String(row.sourceId || '')===String(id);
      if (!direct && !source) return;
      const title = (typeof ucTitle_ === 'function' ? ucTitle_(register,row) : row.name || row.subject || row.title || row.id);
      result.push({kind:register,id:String(row.id),title:String(title || row.id).slice(0,180),
        serial:String((typeof ucSerial_ === 'function' ? ucSerial_(row) : row.serial) || ''),
        state:String(row.state || row.phase || ''),due:String(row.due || ''),date:String(row.date || '')});
    });
  });
  const book = SpreadsheetApp.openById(ctx.config.book);
  const gisSheet = mzGISSheet_(book,false);
  mzGISReadRows_(gisSheet).filter(row=>row.State!=='archived'&&row.Related_Kind==='projects'&&String(row.Related_ID)===String(id))
    .forEach(row=>result.push({kind:'gis',id:row.Feature_ID,title:String(row.Name),serial:'',state:String(row.State)}));
  return {records:result};
}

