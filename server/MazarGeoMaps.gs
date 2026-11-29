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
    '  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{',
    '    maxZoom:19, attribution:"&copy; OpenStreetMap"',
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
function mzProfessionalOverview_(ctx) {
  ctx = ctx || (typeof ucContext_ === 'function' ? ucContext_() : null);
  if (!ctx) return {};
  const today = ctx.now.today;
  const visible = function(kind) {
    return (ctx.db[kind] || []).filter(function(row) {
      return typeof ucCanRead_ === 'function' ? ucCanRead_(ctx, kind, row) : true;
    });
  };

  const isOpen = function(row) {
    return !['verified', 'archived', 'done'].includes(String(row.state || row.phase || ''));
  };
  const isOverdue = function(row) {
    if (!row.due || !isOpen(row)) return false;
    return String(row.due) < String(today);
  };
  const dueSoon = function(row) {
    if (!row.due || !isOpen(row) || isOverdue(row)) return false;
    // within 7 days
    try {
      const d = new Date(row.due + 'T00:00:00');
      const t = new Date(today + 'T00:00:00');
      const diff = (d - t) / 86400000;
      return diff >= 0 && diff <= 7;
    } catch (e) { return false; }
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
      completed: rows.length - open
    }, extra || {});
  };

  // Follow-up queue (actionable items)
  const followUps = [];
  tasks.filter(isOpen).forEach(function(row) {
    followUps.push({
      kind: 'tasks', id: row.id,
      title: row.name || '',
      due: row.due || '',
      overdue: isOverdue(row),
      priority: row.priority || 'normal',
      owner: row.owner || ''
    });
  });
  findings.filter(isOpen).forEach(function(row) {
    followUps.push({
      kind: 'findings', id: row.id,
      title: row.name || '',
      due: row.due || '',
      overdue: isOverdue(row),
      priority: row.priority || 'normal',
      owner: row.owner || ''
    });
  });
  letters.filter(function(row) {
    return row.needsAction === 'yes' && isOpen(row);
  }).forEach(function(row) {
    followUps.push({
      kind: 'letters', id: row.id,
      title: row.subject || row.number || '',
      due: row.due || '',
      overdue: isOverdue(row),
      priority: row.priority || 'normal',
      owner: row.owner || ''
    });
  });
  decisions.filter(isOpen).forEach(function(row) {
    followUps.push({
      kind: 'decisions', id: row.id,
      title: row.name || '',
      due: row.due || '',
      overdue: isOverdue(row),
      priority: row.priority || 'normal',
      owner: row.owner || ''
    });
  });

  followUps.sort(function(a, b) {
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    return String(a.due || '9999').localeCompare(String(b.due || '9999'));
  });

  const mapPoints = mzMapPoints_(ctx);

  return {
    today: (typeof solar_ === 'function' ? solar_(today) : today),
    generatedAt: ctx.now.now,
    kpis: {
      openTasks: tasks.filter(isOpen).length,
      overdueTasks: tasks.filter(isOverdue).length,
      openFindings: findings.filter(isOpen).length,
      overdueFindings: findings.filter(isOverdue).length,
      lettersNeedingAction: letters.filter(function(r) { return r.needsAction === 'yes' && isOpen(r); }).length,
      activeProjects: projects.filter(function(r) { return r.phase === 'active' || r.phase === 'progress'; }).length,
      fieldVisits: inspections.length,
      openComplaints: complaints.filter(isOpen).length,
      openViolations: violations.filter(isOpen).length,
      mapPoints: mapPoints.length
    },
    sections: {
      projects: section('پروژه‌ها', projects, {
        active: projects.filter(function(r) { return r.phase === 'active'; }).length,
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
  const base = (typeof ucDashboard_ === 'function') ? ucDashboard_(ctx) : {};
  const overview = mzProfessionalOverview_(ctx);
  const spatial = (typeof mzSpatialIntelligence_ === 'function') ? mzSpatialIntelligence_(ctx) : null;
  return Object.assign({}, base, {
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
