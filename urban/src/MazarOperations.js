/** Pure projection of unFetch_'s authenticated load result. No request fields,
 * extra reads, generated due dates, new authorizations or workflow writes. */
function muOperations_(live) {
  const user = live?.account;
  const manager = live?.admin === true && user?.role === 'admin';
  unCheck_(user?.id && (manager || (live.admin === false &&
    ['leadership', 'expert', 'department'].includes(user.role))), 'ACCESS');
  const asOf = live.today;
  unCheck_(unDate_(asOf), 'DATE');
  const list = a => Array.isArray(a) ? a : [];
  if (user.role === 'leadership') {
    return {role:'mayor', asOf, approved:muApproved_(list(live.approved)), totals:null,
      forecast:null, coverage:null, riskProjects:null, actions:[], districts:[], departments:[], workload:[]};
  }
  const day = 86400000;
  const base = Date.parse(asOf + 'T00:00:00Z');
  const byDay = Array.from({length:7}, (_, i) => ({
    date:new Date(base + (i+1)*day).toISOString().slice(0,10), count:0
  }));
  const totals = {total:0,approvals:0,projects:0};
  const boardRows = list(live.districtBoard?.rows);
  const board = new Map(boardRows.filter(row => row && /^(0[1-9]|1[0-2])$/.test(row.key))
    .map(row => ['N'+row.key,row]));
  const projectData = Array.isArray(live.executive?.projects);
  const counters = () => ({
    open:0,overdue:0,today:0,soon:0,undated:0,unassigned:0,complaints:0,
    riskProjects:projectData ? 0 : null,critical:0,changed:0,missingPlan:0,maxDaysOverdue:null,focusBy:{}
  });
  const spatial = counters();
  const districts = Array.from({length:12}, (_, i) => {
    const id = 'N'+String(i+1).padStart(2,'0'), row = board.get(id);
    return {id, name:row?.name || 'ناحیه '+(i+1), quality:row?.quality || 'ناموجود',...counters()};
  });
  const zones = new Map(districts.map(d => [d.id,d]));
  const source = live.districtBoard?.ready === true && boardRows.length === 12 && board.size === 12;
  const coverage = {
    reported:source ? districts.filter(d => board.get(d.id)?.status === 'جواب ثبت شده').length : null,
    verified:source ? districts.filter(d => d.quality === 'تأیید شده').length : null,
    located:0
  };
  const names = new Map(list(live.operational).map(u => [u.id,u.fa]));
  const risks = new Set(list(live.executive?.projects).filter(p => list(p.risks).length).map(p => p.id));
  const departments = new Map(), workload = new Map(), seen = new Set(), actions = [];
  const operations = manager ? ['approve','reject','finish','assign'] :
    user.role === 'expert' ? ['start','submit','review','return','follow'] : [];
  const reasons = {approve:'در انتظار تأیید مدیر',finish:'بررسی سند اختتام',assign:'تعیین مسئول',
    start:'آغاز کار',submit:'ثبت سند اجرا',review:'بررسی سند اجرا',follow:'تعقیب پس از تأیید'};
  for (const r of list(live.records)) {
    if (!UN_KINDS_.includes(r.k) || !r.id || unDemo_(r.id) || ['deleted','draft'].includes(r.state)) continue;
    const key = unKey_(r.k,r.id);
    if (seen.has(key)) continue;
    seen.add(key);
    const allowed = operations.filter(op => list(r.allowed).includes(op));
    const ownUnit = user.unit && r.unit === user.unit;
    if (!manager && !ownUnit && !(user.role === 'expert' &&
      (allowed.length || r.owner === user.id || r.reviewer === user.id || r.k === 'complaints'))) continue;
    totals.total++;
    if (r.sla === 'closed' || UN_CLOSE_.includes(r.state) || r.phase === 'finished') continue;
    const due = unDate_(r.due) ? r.due : '';
    const days = due ? (Date.parse(due+'T00:00:00Z') - base)/day : null;
    const late = days !== null && days < 0, soon = days > 0 && days <= 7;
    const pending = allowed.includes('approve');
    const changed = r.phase === 'changed';
    const unassigned = !r.owner || changed;
    const risky = r.k === 'projects' && risks.has(r.id);
    // An overdue item with stale ownership or a reported project risk needs intervention.
    const critical = late && (unassigned || risky);
    if (r.k === 'projects') totals.projects++;
    if (pending) totals.approvals++;
    if (soon) byDay[days-1].count++;
    const count = target => {
      target.open++;
      if (late) target.overdue++;
      if (soon) target.soon++;
    };
    // A multi-Nahia item counts locally in every linked district but only once citywide.
    const locations = new Set(list(r.districts).filter(id => zones.has(id)));
    if (locations.size) coverage.located++;
    const flags = {
      open:true,overdue:late,today:days === 0,soon,undated:!due,unassigned,complaints:r.k === 'complaints',
      riskProjects:risky,critical,changed,missingPlan:unassigned && !due
    };
    const layers = Object.keys(flags).filter(key => flags[key]);
    const countSpatial = zone => {
      for (const layer of layers) zone[layer]++;
      if (due) zone.maxDaysOverdue = Math.max(zone.maxDaysOverdue ?? 0,-days);
    };
    countSpatial(spatial);
    for (const id of locations) countSpatial(zones.get(id));
    const id = r.unit || '', unit = names.get(id) || id || 'اداره تعیین نشده';
    if (!departments.has(id)) departments.set(id,{id,name:unit,open:0,overdue:0,soon:0,unassigned:0});
    count(departments.get(id));
    if (unassigned) departments.get(id).unassigned++;
    if (manager && !unassigned) {
      if (!workload.has(r.owner)) workload.set(r.owner,{owner:r.owner,open:0,overdue:0,soon:0});
      count(workload.get(r.owner));
    }
    if (!manager && !allowed.length && !ownUnit && r.owner !== user.id && r.k !== 'complaints') continue;
    // The UI opens the original dossier. A queue entry never contains a complaint narrative.
    const sensitive = r.k === 'complaints' || list(r.related).some(s => String(s).startsWith('complaints|'));
    const title = sensitive ? 'پیگیری شکایت شهروندی' : String(r.title || r.id).slice(0,120);
    const signals = [late ? 'مهلت گذشته' : days === 0 ? 'مهلت امروز' : soon ? 'مهلت در هفت روز آینده' : '',
      risky ? 'هشدار پروژه' : '', changed ? 'سند تغییر کرده' : '',
      unassigned && allowed[0] !== 'assign' ? 'نیازمند تعیین مسئول' : '',
      allowed[0] === 'assign' && !unassigned ? '' : reasons[allowed[0]],
      !due ? 'فاقد مهلت ثبت‌شده' : ''].filter(Boolean);
    const priority = late || pending ? 1 : days === 0 || risky || unassigned || allowed.includes('review') ? 2 : 3;
    actions.push({kind:r.k,id:r.id,title,due,days,phase:r.phase,allowed,unit,priority,
      districts:[...locations],critical,risky,layers,
      reason:signals.join(' · ') || 'پیگیری وضعیت اجرا'});
  }
  for (const key of ['open','overdue','today','soon','undated','unassigned','complaints']) totals[key] = spatial[key];
  const rank = (a,b) => b.overdue-a.overdue || b.soon-a.soon || b.open-a.open;
  actions.sort((a,b) => a.priority-b.priority || Number(b.critical)-Number(a.critical) ||
    (a.days ?? Infinity)-(b.days ?? Infinity) ||
    Number(b.allowed.includes('approve'))-Number(a.allowed.includes('approve')) ||
    unKey_(a.kind,a.id).localeCompare(unKey_(b.kind,b.id)));
  // Resolve district links from the complete authorized queue before the citywide display limit.
  for (const action of actions) {
    const ref = {kind:action.kind,id:action.id};
    const link = zone => {
      for (const key of action.layers) if (!zone.focusBy[key]) zone.focusBy[key] = ref;
    };
    link(spatial);
    for (const id of action.districts) link(zones.get(id));
  }
  for (const zone of [spatial,...districts]) {
    const dated = zone.open-zone.undated;
    zone.overduePct = dated ? Math.round(100*zone.overdue/dated) : null;
    zone.focus = zone.focusBy.open || null;
  }
  // End-of-window backlog IF nothing closes. Undated and later items are not assumed late.
  const forecast = {next7:totals.soon, exposed:totals.overdue+totals.today+totals.soon, byDay};
  return {role:manager?'manager':'staff',asOf,totals,forecast,districts,coverage,spatial,riskProjects:spatial.riskProjects,
    departments:[...departments.values()].sort(rank),workload:[...workload.values()].sort(rank),
    actions:actions.slice(0,24)};
}

/** Leadership can only see approved report aggregates. No snapshot rows, free
 * text, names, IDs, file links or totals made by adding overlapping periods. */
function muApproved_(reports) {
  const seen = new Set(), periods = new Map();
  const rows = reports.filter(r => {
    if (!r.id || seen.has(r.id) || unDemo_(r.id) || !['verified','archived'].includes(r.state) ||
        !r.snapshot || !unDate_(r.from) || !unDate_(r.to) || r.from > r.to) return false;
    seen.add(r.id);
    return true;
  }).sort((a,b) => b.to.localeCompare(a.to) || b.from.localeCompare(a.from));
  for (const {from,to} of rows) {
    const key = from+'|'+to;
    if (!periods.has(key)) periods.set(key,{from,to,count:0});
    periods.get(key).count++;
  }
  const city = r => !r.unit && !r.project;
  const r = rows.find(city) || rows[0];
  const result = {total:rows.length,latest:rows[0]?.to || '',periods:[...periods.values()].slice(0,12),snapshot:null};
  if (!r) return result;
  const s = r.snapshot, numeric = n => Number.isSafeInteger(n) && n>=0 ? n : null;
  const snapshot = {from:r.from,to:r.to,scope:city(r)?'city':'filtered',stats:[]};
  for (const key of ['pending','overdue','overdueLetters','unresolvedFindings','procurement']) {
    snapshot[key] = numeric(s[key]);
  }
  // Fixed order of the seven counters in V142 report_(). Never echo sheet labels.
  const kinds = ['letters','receipts','activities','inspections','findings','violations','tasks'];
  if (Array.isArray(s.stats) && s.stats.length === kinds.length) kinds.forEach((kind,i) => {
    const values = s.stats[i];
    if (!Array.isArray(values)) return;
    const current = numeric(values[1]), previous = numeric(values[2]);
    snapshot.stats.push({kind,current,previous,change:current === null || previous === null ? null : current-previous});
  });
  result.snapshot = snapshot;
  return result;
}
