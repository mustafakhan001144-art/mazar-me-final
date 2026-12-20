/**
 * Unified Operations Center
 *
 * This is an additive, compatibility-first workbench.  It intentionally uses
 * the existing audited M&E registers instead of creating a parallel database:
 *   letters + decisions + tasks + checks       = directives and correspondence
 *   projects + contracts + inspections/findings = project / field monitoring
 *   plans + activities + meetings               = plans and coordination
 *   complaints + findings                        = citizen feedback / CAPA
 *
 * Existing role checks remain the source of truth.  This file never changes
 * a record without using the normal audited mutation path.
 */

const UC_KINDS_ = Object.freeze([
  'letters', 'requests', 'receipts', 'tasks', 'checks', 'plans', 'activities',
  'projects', 'contracts', 'inspections', 'findings', 'meetings', 'decisions',
  'complaints', 'reports', 'violations', 'units', 'users', 'catalog'
]);

const UC_GROUPS_ = Object.freeze([
  { id: 'projects', label: 'پروژه‌ها', kinds: ['projects', 'contracts', 'inspections', 'findings'] },
  { id: 'letters', label: 'مکاتیب، جلسات و هدایات', kinds: ['letters', 'meetings', 'decisions', 'tasks', 'checks'] },
  { id: 'monitoring', label: 'نظارت و ارزیابی', kinds: ['inspections', 'findings', 'projects', 'violations'] },
  { id: 'plans', label: 'پلان‌ها و اجراآت', kinds: ['plans', 'activities', 'meetings'] },
  { id: 'checklists', label: 'چک‌لیست‌ها و فورم‌ها', kinds: ['checks', 'inspections'] },
  { id: 'documents', label: 'اسناد و گزارش‌ها', kinds: ['letters', 'requests', 'receipts', 'reports', 'complaints'] }
]);

function ucContext_(keys) {
  const config = config_();
  check_(config.book, 'setup', 'بانک معلومات هنوز نصب نشده است.');
  // Optional keys = faster partial read (QR / dossier / light boot)
  const loaded = keys && keys.length ? readDb_(config.book, keys) : readDb_(config.book);
  const email = mzStaffIdentityEmail_();
  check_(email, 'access', 'نشست کاربر شناسایی نشد. با حساب Google وارد شوید و صفحه را تازه کنید.');
  // users sheet required for actor_
  if (keys && keys.length && keys.indexOf('users') < 0) {
    const u = readDb_(config.book, ['users']);
    loaded.db.users = u.db.users;
    if (u.indexes) loaded.indexes.users = u.indexes.users;
  }
  const user = actor_(loaded.db, email, config.domain);
  if (mzVerifiedStaffEmail_) mzStaffOAuthCheckRole_(user);
  return { config: config, db: loaded.db, indexes: loaded.indexes, user: user, email: email, now: time_() };
}

function ucRole_(user) {
  if (user.role === 'admin') return 'ADMIN';
  if (user.role === 'leadership') return 'MAYOR';
  return 'STAFF';
}

function ucTerminal_(row) {
  return ['verified', 'archived'].includes(String(row && row.state || ''));
}

function ucCanRead_(ctx, kind, row) {
  if (!row || row.state==='deleted') return false;
  // Accounts are never exposed through the executive view.  Units and document
  // types are safe reference data required for drop-downs and filters.
  if (kind === 'users') return ctx.user.role === 'admin';
  if (kind === 'units' || kind === 'catalog') return true;
  return readable_(ctx.db, ctx.user, kind, row);
}

function ucUnitName_(ctx, unitId) {
  const unit = (ctx.db.units || []).find(function(row) { return row.id === unitId; });
  return unit ? unit.name : unitId || '—';
}

function ucTitle_(kind, row) {
  const title = REG_[kind] && REG_[kind].title;
  return String((title && row[title]) || row.name || row.subject || row.number || row.id || 'ثبت').trim();
}

function ucSerial_(row) {
  return String(row && row.snapshot && row.snapshot.registry && row.snapshot.registry.serial || row && row.id || '');
}

function ucSafeDossier_(ctx, kind, row) {
  const fields = (REG_[kind] && REG_[kind].fields || []).filter(function(field) {
    return !['phone', 'contact'].includes(field.key) && !(kind === 'complaints' && field.key === 'details');
  });
  const values = fields.map(function(field) {
    return { key: field.key, label: field.label, value: row[field.key] || '' };
  }).filter(function(item) { return item.value !== ''; });
  return {
    kind: kind, id: row.id, serial: ucSerial_(row), title: ucTitle_(kind, row), state: row.state,
    ...(kind==='reports'?{snapshot:rowView_(ctx.db,ctx.user,kind,row,ctx.now.today).snapshot}:{}),
    rev: Number(row.rev || 0),
    unit: ucUnitName_(ctx, row.unit), due: row.due || '', date: row.date || row.issue || '', values: values,
    maySubmit: !!(REG_[kind] && REG_[kind].review && ctx.user.role !== 'leadership' &&
      writable_(ctx.db, ctx.user, kind, row) && ['draft', 'open', 'returned'].includes(String(row.state || ''))),
    mayReview: !!(REG_[kind] && REG_[kind].review && isManager_(ctx.user) && row.state === 'review'),
    mayArchive: !!(isManager_(ctx.user) && row.state === 'verified'),
    files: (ctx.db.files || []).filter(function(file) { return file.kind === kind && file.record === row.id; })
      .map(function(file) { return { id: file.id, name: file.name, mime: file.mime, size: file.size }; })
  };
}

function ucOption_(ctx, kind, row) {
  return { id: row.id, name: ucTitle_(kind, row), unit: row.unit || '', state: row.state || '', serial: ucSerial_(row) };
}

function ucReferences_(ctx) {
  const kinds = ['units', 'users', 'catalog', 'projects', 'plans', 'meetings', 'letters', 'requests', 'receipts', 'tasks', 'inspections', 'decisions', 'complaints', 'findings'];
  return Object.fromEntries(kinds.map(function(kind) {
    const rows = (ctx.db[kind] || []).filter(function(row) {
      if (kind === 'users') return ctx.user.role === 'leadership' ? false : ctx.user.role === 'admin' ? row.active === 'yes' : row.active === 'yes' && row.role !== 'leadership';
      return ucCanRead_(ctx, kind, row) && row.state !== 'draft';
    }).slice(0, 250).map(function(row) { return ucOption_(ctx, kind, row); });
    return [kind, rows];
  }));
}

function ucForms_(ctx) {
  return UC_KINDS_.filter(function(kind) { return REG_[kind]; }).map(function(kind) {
    const form = REG_[kind];
    return {
      kind: kind, label: form.label, title: form.title, attach: !!form.attach, review: !!form.review,
      create: ctx.user.role !== 'leadership' && writable_(ctx.db, ctx.user, kind, null),
      fields: form.fields.filter(function(field) {
        return !field.legacy && (!field.manager || isManager_(ctx.user));
      }).map(function(field) {
        return { key: field.key, label: field.label, type: field.type, ref: field.ref || '', required: !!field.required,
          onlyPhase:field.onlyPhase||'', hiddenPhases:field.hiddenPhases||[], optionalPhases:field.optionalPhases||[],
          options: field.options || null, entry: !!field.entry, metadata: !!field.metadata, placeholder: field.placeholder || '' };
      })
    };
  });
}

function ucPriority_(ctx) {
  // One visible row per active task, never duplicate alerts for its source record.
  const today = ctx.now.today;
  const latestCheck = new Map();
  for (const check of (ctx.db.checks || [])) {
    if (!check || !check.task || check.state === 'draft' || !ucCanRead_(ctx, 'checks', check)) continue;
    const prior = latestCheck.get(check.task);
    if (!prior || String(check.updated || check.date || '') >= String(prior.updated || prior.date || ''))
      latestCheck.set(check.task, check);
  }
  const byTask = new Map();
  for (const task of (ctx.db.tasks || [])) {
    if (!task || !task.id || !ucCanRead_(ctx, 'tasks', task) || ucTerminal_(task) ||
        ['draft', 'review'].includes(task.state)) continue;
    const state = taskState_(ctx.db, task, today);
    if (!['overdue', 'followup', 'open', 'waiting', 'progress'].includes(state)) continue;
    const related = task.sourceKind && task.sourceId && (ctx.db[task.sourceKind] || [])
      .find(row => row && row.id === task.sourceId && ucCanRead_(ctx, task.sourceKind, row));
    const action = String(task.details || related?.action || related?.details ||
      'پیگیری وظیفه و ثبت نتیجۀ اقدام').trim().slice(0, 500);
    const check = latestCheck.get(task.id);
    const item = {
      kind: 'tasks', id: task.id, taskId: task.id,
      title: ucTitle_('tasks', task),
      due: task.due || '', unit: ucUnitName_(ctx, task.unit),
      level: state === 'overdue' ? 'critical' : 'warning',
      reason: 'اقدام لازم: ' + action, nextAction: action,
      lastFollowup: check ? { id: check.id, date: check.date || '', summary: check.summary || '' } : null,
      updated: String(task.updated || task.created || '')
    };
    const previous = byTask.get(task.id);
    if (!previous || item.updated >= previous.updated) byTask.set(task.id, item);
  }
  return [...byTask.values()].sort((a,b) =>
    String(a.due || '9999-12-31').localeCompare(String(b.due || '9999-12-31')))
    .slice(0, 24);
}

function ucDashboard_(ctx) {
  const visible = function(kind) { return (ctx.db[kind] || []).filter(function(row) { return ucCanRead_(ctx, kind, row); }); };
  const decisions = visible('decisions');
  const letters = visible('letters');
  const projects = visible('projects');
  const tasks = visible('tasks');
  const findings = visible('findings');
  const complaints = visible('complaints');
  const activities = visible('activities');
  const inspections = visible('inspections');
  const completed = function(rows) { return rows.filter(ucTerminal_).length; };
  const unitScore = (ctx.db.units || []).filter(function(unit) { return unit.active !== 'no'; }).map(function(unit) {
    const owned = function(rows) { return rows.filter(function(row) { return row.unit === unit.id; }); };
    const unitTasks = owned(tasks);
    const unitActivities = owned(activities);
    const unitInspections = owned(inspections);
    const unitComplaints = owned(complaints);
    return {
      id: unit.id, name: unit.name, type: unit.type,
      directivesTotal: owned(decisions).length, directivesDone: completed(owned(decisions)),
      tasksOpen: unitTasks.filter(function(row) { return !ucTerminal_(row); }).length,
      activitiesTotal: unitActivities.length, activitiesDone: completed(unitActivities),
      inspections: unitInspections.length, openFindings: owned(findings).filter(function(row) { return !ucTerminal_(row); }).length,
      complaintsOpen: unitComplaints.filter(function(row) { return !ucTerminal_(row); }).length
    };
  }).filter(function(row) { return row.directivesTotal || row.tasksOpen || row.activitiesTotal || row.inspections || row.openFindings || row.complaintsOpen; });
  return {
    webAppUrl: ScriptApp.getService().getUrl() || '',
    today: solar_(ctx.now.today),
    metrics: {
      directives: { total: decisions.length, completed: completed(decisions), rate: decisions.length ? Math.round(completed(decisions) * 100 / decisions.length) : 0 },
      correspondence: { total: letters.length, awaiting: letters.filter(function(row) { return row.needsAction === 'yes' && !ucTerminal_(row); }).length },
      projects: { total: projects.length, active: projects.filter(function(row) { return row.phase === 'active'; }).length,
        completed: projects.filter(function(row) { return row.phase === 'done'; }).length, halted: projects.filter(function(row) { return ['paused', 'reviewing'].includes(row.phase); }).length },
      fieldwork: { inspections: inspections.length, openFindings: findings.filter(function(row) { return !ucTerminal_(row); }).length },
      plans: { total: activities.length, completed: completed(activities), rate: activities.length ? Math.round(completed(activities) * 100 / activities.length) : 0 },
      citizen: { total: complaints.length, open: complaints.filter(function(row) { return !ucTerminal_(row); }).length },
      tasks: { total: tasks.length, overdue: tasks.filter(function(row) { return taskState_(ctx.db, row, ctx.now.today) === 'overdue'; }).length }
    },
    priority: ucPriority_(ctx), unitScore: unitScore.slice(0, 60)
  };
}

/** Authorised bootstrap for the standalone unified workbench. */
function unifiedCenterBootstrap() {
  // LIGHT boot: only what the shell needs. Dashboard/map load async (much faster QR/open).
  const need = ['users', 'units', 'catalog', 'projects', 'plans', 'meetings', 'letters', 'requests',
    'receipts', 'tasks', 'inspections', 'decisions', 'complaints', 'findings'];
  const ctx = ucContext_(need);
  const emptyDash = {
    metrics: {
      directives: { total: 0, completed: 0, rate: 0 },
      correspondence: { total: 0, awaiting: 0 },
      projects: { total: 0, active: 0, completed: 0, halted: 0 },
      fieldwork: { inspections: 0, openFindings: 0 },
      plans: { total: 0, completed: 0, rate: 0 },
      citizen: { total: 0, open: 0 },
      tasks: { total: 0, overdue: 0 }
    },
    priority: [], unitScore: [], kpis: {}, sections: {}, followUps: [],
    map: { points: [], center: { lat: 36.7069, lng: 67.1109 }, zoom: 12 },
    _deferred: true
  };
  return {
    webAppUrl: ScriptApp.getService().getUrl() || '',
    user: { id: ctx.user.id, name: ctx.user.name, role: ucRole_(ctx.user), coreRole: ctx.user.role, unit: ctx.user.unit },
    today: solar_(ctx.now.today),
    groups: UC_GROUPS_,
    forms: ucForms_(ctx),
    references: ucReferences_(ctx),
    dashboard: emptyDash,
    map: emptyDash.map,
    overview: null
  };
}

/** Full dashboard payload (call after light boot when user opens dashboard). */
function unifiedCenterDashboardFull() {
  const ctx = ucContext_();
  try {
    if (typeof mazarEnhancedDashboard === 'function') return unityAttachCoverage_(mazarEnhancedDashboard(),ctx);
  } catch (err) { console.error(err); }
  return unityAttachCoverage_(ucDashboard_(ctx),ctx);
}

/** Read-only refresh; suitable for the Mayor's dashboard too. */
function unifiedCenterDashboard() {
  return ucDashboard_(ucContext_());
}

/**
 * One-time, non-destructive migration for records created before short serial
 * numbers were introduced. It changes only snapshot.registry.serial and writes
 * an audit event; original IDs, states, dates, attachments, and references stay intact.
 */
function unifiedCenterBackfillShortSerials() {
  return locked_(function() {
    const ctx = ucContext_();
    check_(ctx.user.role === 'admin', 'access', 'ایجاد کدهای کوتاه فقط برای مدیر سیستم مجاز است.');
    const moment = time_();
    const changes = [];
    const byKind = {};

    UC_KINDS_.filter(function(kind) {
      return !!REG_[kind] && !!SHORT_SERIAL_PREFIX_[kind];
    }).forEach(function(kind) {
      const reservations = new Set();
      (ctx.db[kind] || []).forEach(function(source, index) {
        const current = source.snapshot && source.snapshot.registry && source.snapshot.registry.serial;
        if (current) return;
        const row = { ...source, snapshot: { ...(source.snapshot || {}) } };
        applyShortSerial_(ctx.db, kind, row, moment.today, reservations);
        const serial = row.snapshot && row.snapshot.registry && row.snapshot.registry.serial;
        if (!serial) return;
        ctx.db[kind][index] = row;
        byKind[kind] = (byKind[kind] || 0) + 1;
        changes.push({ kind: kind, row: row });
        changes.push({ kind: 'audit', row: {
          id: uuid_('AUD'), at: moment.now, by: ctx.user.id, action: 'serialBackfill',
          kind: kind, record: row.id, detail: { serial: serial }
        }});
      });
    });

    if (changes.length) batch_(ctx.config, ctx.indexes, changes);
    return {
      updated: Object.keys(byKind).reduce(function(total, kind) { return total + byKind[kind]; }, 0),
      byKind: byKind
    };
  });
}

function ucSummary_(ctx, kind, row) {
  return {
    mayEdit: canEditRecord_(ctx.db,ctx.user,kind,row),
    kind: kind,
    id: row.id,
    serial: ucSerial_(row),
    title: ucTitle_(kind, row),
    state: row.state || '',
    unit: ucUnitName_(ctx, row.unit),
    owner: row.owner || '',
    due: row.due || '',
    date: row.date || row.issue || '',
    updated: row.updated || row.created || '',
    priority: row.priority || '',
    number: row.number || '',
    phase: row.phase || ''
  };
}

function ucMatches_(row, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const registry = row.snapshot && row.snapshot.registry || {};
  return [row.id, registry.serial, row.number, row.name, row.subject, row.details,
    row.unit, row.owner, row.due, row.state, row.phase].join(' ').toLowerCase().indexOf(q) >= 0;
}

/** Paged, permission-filtered register list for the unified workbench. */
function unifiedCenterRecords(kind, query, limit) {
  const ctx = ucContext_();
  check_(UC_KINDS_.includes(kind) && REG_[kind], 'kind', 'بخش مورد نظر معتبر نیست.');
  const page = limit && typeof limit === 'object' ? limit : {size:limit};
  const cap = Math.max(1, Math.min(Math.trunc(Number(page.size)) || 120, 250));
  const offset = Number(page.offset == null ? 0 : page.offset);
  check_(Number.isSafeInteger(offset) && offset >= 0,'input','صفحۀ نامعتبر است.');
  const rows = (ctx.db[kind] || [])
    .filter(function(row) { return ucCanRead_(ctx, kind, row) && ucMatches_(row, query); })
    .sort((a,b)=>String(b.updated||b.created||'').localeCompare(String(a.updated||a.created||''))||String(a.id).localeCompare(String(b.id)));
  return {kind, total:rows.length, next:offset+cap<rows.length?offset+cap:null,
    rows:rows.slice(offset,offset+cap).map(row=>ucSummary_(ctx,kind,row))};
}

/** Search by short serial, official letter number, subject, or record title. */
function unifiedCenterSearch(query) {
  const ctx = ucContext_();
  const q = String(query || '').trim();
  check_(q.length >= 2, 'query', 'حداقل دو حرف یا رقم برای جستجو وارد کنید.');
  const rows = [];
  UC_KINDS_.forEach(function(kind) {
    if (!REG_[kind]) return;
    (ctx.db[kind] || []).forEach(function(row) {
      if (rows.length < 80 && ucCanRead_(ctx, kind, row) && ucMatches_(row, q)) rows.push(ucSummary_(ctx, kind, row));
    });
  });
  return rows.sort(function(a, b) { return String(b.updated || '').localeCompare(String(a.updated || '')); });
}

/** Minimal non-sensitive card for phone-camera QR scans (no login required). */
function mzPublicRecordCard(kind, id) {
  const config = config_();
  check_(config.book, 'setup', 'بانک معلومات نصب نشده است.');
  check_(UC_KINDS_.includes(kind) && REG_[kind], 'kind', 'بخش معتبر نیست.');
  // Only safe kinds on the public card
  const allowed = ['projects', 'inspections', 'letters', 'violations', 'meetings', 'tasks', 'findings', 'decisions'];
  check_(allowed.indexOf(kind) >= 0, 'access', 'این نوع ثبت کارت عمومی ندارد.');
  const loaded = readDb_(config.book, [kind, 'units']);
  const row = getRow_(loaded.db, kind, String(id || ''));
  check_(row&&!['draft','deleted'].includes(row.state), 'missing', 'ثبت پیدا نشد.');
  const serial = (typeof ucSerial_ === 'function') ? ucSerial_(row) : (row.snapshot && row.snapshot.registry && row.snapshot.registry.serial) || '';
  const title = (typeof ucTitle_ === 'function') ? ucTitle_(kind, row) : (row.name || row.subject || row.id);
  const unitName = (loaded.db.units || []).find(function(u) { return u.id === row.unit; });
  const kindLabels = {
    projects: 'پروژه', inspections: 'بازدید ساحوی', letters: 'مکتوب',
    violations: 'پرونده ساختمانی', meetings: 'جلسه', tasks: 'وظیفه',
    findings: 'یافته', decisions: 'فیصله / هدایت'
  };
  return {
    kind: kind,
    kindLabel: kindLabels[kind] || kind,
    id: row.id,
    serial: serial || String(row.id).slice(0, 16),
    title: String(title || '').slice(0, 180),
    location: String(row.location || '').slice(0, 160),
    state: String(row.state || row.phase || '').slice(0, 40),
    unit: unitName ? unitName.name : '',
    date: String(row.date || row.issue || row.created || '').slice(0, 32)
  };
}

/** HTML landing page for QR scans: little info + sign-in for full dossier. */
function mzPublicCardPage(kind, id) {
  const card = mzPublicRecordCard(kind, id);
  const base = ScriptApp.getService().getUrl() || '';
  const sep = base.indexOf('?') >= 0 ? '&' : '?';
  const fullUrl = base + sep + 'unified=1&open=' + encodeURIComponent(kind) + '&id=' + encodeURIComponent(id);
  const esc = function(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };
  const html = [
    '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>' + esc(card.kindLabel) + ' · ' + esc(card.serial) + '</title>',
    '<style>',
    'body{margin:0;background:#f4f7f7;color:#173041;font:16px/1.75 Tahoma,"Segoe UI",Arial,sans-serif}',
    '.wrap{max-width:480px;margin:24px auto;padding:0 14px}',
    '.card{background:#fff;border:1px solid #d9e4e8;border-radius:18px;padding:22px;box-shadow:0 10px 28px rgba(14,43,56,.08)}',
    '.badge{display:inline-block;background:#eef7f7;color:#087f7a;border-radius:999px;padding:4px 12px;font-size:12px;font-weight:700}',
    'h1{font-size:20px;margin:12px 0 6px;line-height:1.4}',
    '.meta{color:#607482;font-size:13px;margin:4px 0}',
    '.serial{font-family:monospace;font-weight:700;letter-spacing:.02em}',
    '.btn{display:block;text-align:center;margin-top:18px;background:#0b3142;color:#fff;text-decoration:none;',
    'padding:12px 16px;border-radius:12px;font-weight:700}',
    '.btn2{display:block;text-align:center;margin-top:10px;color:#0b3142;font-size:13px}',
    '.foot{margin-top:16px;font-size:12px;color:#607482;text-align:center}',
    '</style></head><body><div class="wrap"><div class="card">',
    '<div class="badge">' + esc(card.kindLabel) + '</div>',
    '<h1>' + esc(card.title) + '</h1>',
    '<div class="meta serial">کد: ' + esc(card.serial) + '</div>',
    card.location ? '<div class="meta">موقعیت: ' + esc(card.location) + '</div>' : '',
    card.unit ? '<div class="meta">واحد: ' + esc(card.unit) + '</div>' : '',
    card.state ? '<div class="meta">وضعیت: ' + esc(card.state) + '</div>' : '',
    card.date ? '<div class="meta">تاریخ: ' + esc(card.date) + '</div>' : '',
    '<a class="btn" href="' + esc(fullUrl) + '">ورود و مشاهده کامل</a>',
    '<a class="btn2" href="' + esc(base) + '">صفحه اصلی سامانه</a>',
    '<div class="foot">شاروالی مزارشریف · آمریت نظارت و ارزیابی<br>جزئیات کامل فقط پس از ورود کاربران مجاز</div>',
    '</div></div></body></html>'
  ].join('');
  return HtmlService.createHtmlOutput(html)
    .setTitle(card.kindLabel + ' · ' + card.serial)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** QR encodes public card URL; after sign-in user opens full dossier. */
function unifiedCenterQr(kind, id) {
  const ctx = ucContext_();
  check_(UC_KINDS_.includes(kind) && REG_[kind], 'kind', 'بخش مورد نظر معتبر نیست.');
  const row = getRow_(ctx.db, kind, String(id || ''));
  check_(ucCanRead_(ctx, kind, row), 'access', 'به این ثبت دسترسی ندارید.');
  const serial = ucSerial_(row);
  const base = ScriptApp.getService().getUrl() || '';
  check_(base, 'setup', 'پیوند وب‌اپ در دسترس نیست. یک‌بار Deploy کنید و دوباره QR بسازید.');
  const sep = base.indexOf('?') >= 0 ? '&' : '?';
  // Phone camera → small info card; button → login + full overview
  const url = base + sep + 'card=1&kind=' + encodeURIComponent(kind) + '&id=' + encodeURIComponent(row.id);
  const fullUrl = base + sep + 'unified=1&open=' + encodeURIComponent(kind) + '&id=' + encodeURIComponent(row.id);
  const destination=['projects','inspections','letters','violations','meetings','tasks','findings','decisions'].includes(kind)&&row.state!=='draft'?url:fullUrl;
  return {
    serial: serial || row.id,
    kind: kind,
    id: row.id,
    title: ucTitle_(kind, row),
    url: destination,
    fullUrl: fullUrl,
    qr: fieldFormQr_(destination)
  };
}

/** Returns an authorised dossier without making Drive files public. */
function unifiedCenterDossier(kind, id) {
  check_(UC_KINDS_.includes(kind) && REG_[kind], 'kind', 'بخش مورد نظر معتبر نیست.');
  const ctx = ucContext_();
  const row = getRow_(ctx.db, kind, String(id || ''));
  check_(ucCanRead_(ctx, kind, row), 'access', 'به این ثبت دسترسی ندارید.');
  if (ctx.user.role === 'leadership') return ucSafeDossier_(ctx, kind, row);
  const detail = rowView_(ctx.db, ctx.user, kind, row, ctx.now.today);
  if(kind==='letters'&&row.direction==='outgoing'&&internal_(ctx.user))detail.caseHistory=unityCase_(ctx,row);
  if(kind==='projects'&&internal_(ctx.user))detail.intelligence=unityPortfolio_(ctx,row.id)[0]||null;
  detail.rev = Number(row.rev || detail.rev || 0);
  if (kind==='receipts' && row.snapshot?.departmentSource) {
    const source=row.snapshot.departmentSource;
    detail.values=REG_.receipts.fields.map(f=>({label:f.label,value:detail[f.key]??''})).filter(x=>x.value!=='');
    detail.values.push({label:'مرجع دریافت دیجیتال',value:source.code+' · '+source.tab+' · '+source.row});
    if(isManager_(ctx.user))(source.headers||[]).forEach((header,i)=>detail.values.push({label:String(header||('ستون '+(i+1))),value:String(source.cells?.[i]??'')}));
  }
  detail.serial = detail.serial || ucSerial_(row);
  detail.maySubmit = !!(REG_[kind] && REG_[kind].review && ctx.user.role !== 'leadership' &&
    writable_(ctx.db, ctx.user, kind, row) && ['draft', 'open', 'returned'].includes(String(row.state || '')));
  detail.mayReview = !!(REG_[kind] && REG_[kind].review && isManager_(ctx.user) && row.state === 'review');
  detail.mayArchive = !!(isManager_(ctx.user) && row.state === 'verified');
  detail.files = (ctx.db.files || []).filter(function(file) { return file.kind === kind && file.record === row.id; })
    .map(function(file) { return { id: file.id, name: file.name, mime: file.mime, size: file.size }; });
  return detail;
}

/** Downloads an existing protected attachment only after the record permission check. */
function unifiedCenterFile(fileId) {
  const ctx = ucContext_();
  const file = (ctx.db.files || []).find(function(row) { return row.id === String(fileId || ''); });
  check_(file && UC_KINDS_.includes(file.kind), 'missing', 'فایل پیدا نشد.');
  const row = getRow_(ctx.db, file.kind, file.record);
  check_(ucCanRead_(ctx, file.kind, row), 'access', 'به این فایل دسترسی ندارید.');
  return fileDownload_(file);
}

/**
 * Narrow wrapper around the existing audited write path.  Only normal record
 * creation is exposed here; approvals, archive and system administration stay
 * in the established owner/admin controls.
 */
function unifiedCenterCreate(command) {
  check_(command && command.action === 'save' && UC_KINDS_.includes(command.kind), 'input', 'درخواست ثبت معتبر نیست.');
  return locked_(function() {
    const ctx = ucContext_();
    check_(ctx.user.role !== 'leadership' && writable_(ctx.db, ctx.user, command.kind, null), 'access', 'اجازۀ ثبت در این بخش ندارید.');
    check_(!command.id, 'rule', 'ویرایش ثبت‌های قبلی از این صفحه مجاز نیست.');
    return execute_(ctx.config, command);
  });
}

/** Keeps review, return, and archive decisions on the existing audited path. */
function unifiedCenterAction(command) {
  check_(command && ['submit', 'approve', 'return', 'archive'].includes(command.action), 'input', 'عمل مورد نظر معتبر نیست.');
  check_(UC_KINDS_.includes(command.kind) && REG_[command.kind], 'kind', 'بخش مورد نظر معتبر نیست.');
  return locked_(function() {
    const ctx = ucContext_();
    const row = getRow_(ctx.db, command.kind, String(command.id || ''));
    check_(ucCanRead_(ctx, command.kind, row), 'access', 'به این ثبت دسترسی ندارید.');
    if (command.action === 'submit') {
      check_(REG_[command.kind].review, 'state', 'این ثبت به بررسی آمر نیاز ندارد.');
      const data = {};
      (REG_[command.kind].fields || []).forEach(function(field) {
        if (field.legacy) return;
        let value = row[field.key];
        if ((value === undefined || value === '') && field.entry && row.snapshot && row.snapshot.entry &&
          Object.prototype.hasOwnProperty.call(row.snapshot.entry, field.key)) value = row.snapshot.entry[field.key];
        if (value !== undefined) data[field.key] = value;
      });
      return execute_(ctx.config, {
        action: 'save', kind: command.kind, id: row.id, rev: Number(command.rev), data: data,
        intent: 'submit', forceReview: true, nonce: String(command.nonce || '').slice(0, 90), files: []
      });
    }
    return execute_(ctx.config, {
      action: command.action,
      kind: command.kind,
      id: row.id,
      rev: Number(command.rev),
      note: String(command.note || '').slice(0, 2000),
      nonce: String(command.nonce || '').slice(0, 90)
    });
  });
}

/** Manager-only, two-stage shortcut: original directive followed by numbered orders. */
function unifiedCenterCreateDirectiveBundle(input) {
  return locked_(function() {
    const ctx = ucContext_();
    check_(isManager_(ctx.user), 'access', 'ثبت فرمان و سفارش چندمرحله‌ای به آمر محدود است.');
    const payload = input || {};
    const master = payload.master || {};
    const orders = Array.isArray(payload.orders) ? payload.orders : [];
    check_(master.number && master.issue && master.unit && master.subject, 'required', 'شماره، تاریخ، اداره مسئول و موضوع سند اصلی لازم است.');
    check_(orders.length, 'required', 'حداقل یک فقره هدایت را درج کنید.');
    const parent = execute_(ctx.config, {
      action: 'save', kind: 'letters', nonce: 'UCD' + Utilities.getUuid().replace(/-/g, ''),
      data: { direction: 'incoming', number: String(master.number).slice(0, 100), issue: String(master.issue).slice(0, 20),
        date: String(master.received || master.issue).slice(0, 20), unit: String(master.unit).slice(0, 80),
        other: String(master.issuer || '').slice(0, 180), subject: String(master.subject).slice(0, 300),
        details: String(master.details || '').slice(0, 4000), owner: String(master.owner || ctx.user.id).slice(0, 80),
        due: String(master.due || '').slice(0, 20), priority: 'urgent', needsAction: 'no' },
      files: Array.isArray(master.files) ? master.files : []
    }).row;
    const saved = [];
    orders.forEach(function(order, index) {
      check_(order && order.clauseNo && order.name && order.unit && order.due, 'required', 'شماره فقره، موضوع، اداره مسئول و مهلت هر سفارش لازم است.');
      const item = execute_(ctx.config, {
        action: 'save', kind: 'decisions', nonce: 'UCO' + index + Utilities.getUuid().replace(/-/g, ''),
        data: { meeting: '', name: String(order.name).slice(0, 300), unit: String(order.unit).slice(0, 80),
          owner: String(order.owner || ctx.user.id).slice(0, 80), due: String(order.due).slice(0, 20),
          priority: String(order.priority || 'urgent').slice(0, 20), details: String(order.details || '').slice(0, 4000),
          kabulRef: parent.number, kabulIssuer: parent.other || 'مرجع صادرکننده', kabulDate: parent.issue || parent.date },
        files: []
      }).row;
      saved.push({ id: item.id, serial: ucSerial_(item), clauseNo: String(order.clauseNo) });
    });
    return { parent: { id: parent.id, serial: ucSerial_(parent) }, orders: saved };
  });
}


// A new verified Google identity can request access once. Activation uses
// the existing manager-only users editor and its audit/revision checks.
function requestMazarStaffAccess(name) {
  const config = config_();
  const email = cleanEmail_(Session.getActiveUser().getEmail());
  check_(allowedEmail_(email,config.domain),'access','ایمیل حساب کاری شما قابل تشخیص نیست. با حساب کاری وارد شوید.');
  const label = String(name || '').trim();
  check_(label.length >= 2 && label.length <= 100 && !/^[=]/.test(label),'input','نام کامل خود را وارد کنید.');
  return locked_(() => {
    const {db,indexes} = readDb_(config.book,['users','audit']);
    if (db.users.some(u=>cleanEmail_(u.email)===email)) return {received:true};
    const id = uuid_('USER'), now = time_().now;
    batch_(config,indexes,[
      {kind:'users',row:{id:id,rev:1,state:'open',name:label,email:email,role:'expert',active:'no',
        created:now,updated:now,createdBy:id,updatedBy:id}},
      {kind:'audit',row:{id:uuid_('AUD'),at:now,by:id,action:'accessRequest',kind:'users',record:id,detail:{}}}
    ]);
    return {received:true};
  });
}

/** UNITY R05: read-only, role-scoped dashboard coverage. No schema writes. */
function unityCoverage_(ctx) {
  const kinds = ['projects','contracts','inspections','findings','violations','letters',
    'requests','receipts','tasks','checks','plans','activities','meetings','decisions','complaints','reports'];
  const visible = {};
  kinds.forEach(k => {
    visible[k] = unityVisible_(ctx,k);
  });
  const counts = kinds.map(k => ({kind:k,label:REG_[k].label,total:visible[k].length}));
  const number = v => v === '' || v == null || typeof v === 'boolean' || !Number.isFinite(Number(v)) ? null : Number(v);
  const projects = visible.projects.map(r=>({...r,spent:r.snapshot?.metrics?.spent??r.spent}));
  const finance = projects.filter(r => number(r.budget)>0 && number(r.spent)!==null && number(r.spent)>=0);
  const budget = finance.reduce((s,r)=>s+number(r.budget),0);
  const spent = finance.reduce((s,r)=>s+number(r.spent),0);
  const progress = projects.filter(r=>[r.planned,r.verified].every(v=>number(v)!==null && number(v)>=0 && number(v)<=100));
  const links = [['contracts','project','projects'],['inspections','project','projects'],
    ['findings','inspection','inspections'],['receipts','request','requests'],['checks','task','tasks'],
    ['activities','plan','plans'],['decisions','meeting','meetings']];
  const relationships = links.map(([kind,field,target])=>{
    const ids = new Set(visible[target].map(r=>String(r.id)));
    const linked = visible[kind].filter(r=>r[field]);
    return {label:REG_[kind].label,total:visible[kind].length,linked:linked.filter(r=>ids.has(String(r[field]))).length};
  });
  const result = {counts,relationships,finance:{budget:finance.length?budget:null,spent:finance.length?spent:null,coverage:finance.length,total:projects.length,
    rate:budget?100*spent/budget:null},progress:{coverage:progress.length,total:projects.length,
    variance:progress.length?progress.reduce((s,r)=>s+number(r.verified)-number(r.planned),0)/progress.length:null},
    scope:ctx.user.role, sources:null};
  // Supplemental manifest contains organization-wide correspondence metadata.
  // Never expose it to staff or leadership through this endpoint.
  if(ctx.user.role==='admin'){
    try {
      const sh=SpreadsheetApp.openById(ctx.config.book).getSheetByName('MZ_QR_Correspondence_Manifest');
      if(!sh) throw Error('manifest missing');
      const rows=sh.getDataRange().getDisplayValues();
      const h=rows.shift();
      const cols=['کد ضمیمه','مرجع','نشانی اصلی ورق','شناسه اداره در بانک','وضعیت تسلیمی','شناسه پاسخ'].map(x=>h.indexOf(x));
      if(cols.some(i=>i<0)) throw Error('manifest schema');
      const ids=new Set((ctx.db.units||[]).map(r=>String(r.id)));
      const seen=new Set(), sources=[];
      rows.forEach(r=>{
        const [code,name,url,unit,status,response]=cols.map(i=>String(r[i]||'').trim());
        if(!code) return;
        if(seen.has(code)) throw Error('duplicate manifest code');
        seen.add(code);
        sources.push({code,name,linked:ids.has(unit),response:!!response,status});
      });
      result.sources={total:sources.length,linked:sources.filter(r=>r.linked).length,
        responses:sources.filter(r=>r.response).length,rows:sources};
    } catch(err){result.sources={unavailable:true};}
  }
  return result;
}
function unityAttachCoverage_(dashboard,ctx){
  try { dashboard.unityCoverage=unityCoverage_(ctx); }
  catch(err){ dashboard.unityCoverage={unavailable:true}; }
  return dashboard;
}

function unityConfirmDispatch(input){
  mzRequireAdmin_();
  const {id,rev,date,reference,method,due}=input||{};
  const result=rpc({action:'recordDispatch',id,rev,date,reference,method,due});
  check_(result.ok,result.code,result.message);
  return result.data;
}
