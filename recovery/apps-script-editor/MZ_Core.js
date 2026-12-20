function myFunction() {
  /* ═══════════════════════════════════════════════════════════════════
   MZ_Core.gs — Mazar M&E Core Server Infrastructure
   Complete standalone file. Add as new file in Apps Script.
   
   Depends on existing: REG_, COLUMNS_, STATE_, ROLE_, readable_,
   getRow_, solar_, parseDate_, mutation_, dashboard_, filtered_,
   rowView_, requestState_, letterProgress_, taskState_, etc.
   (All already exist in Code.gs — this file only ADDS functions)
   ═══════════════════════════════════════════════════════════════════ */

/* ─────────────────────────────────────────────────────────────────
   1. PAGE ROUTER (doGet)
   ───────────────────────────────────────────────────────────────── */
const MZ_PAGES_ = Object.freeze({
  '':          'Index',
  'index':     'Index',
  'home':      'Index',
  'workflowhub':'WorkflowHub',
  'unified':   'UnifiedCenter',
  'print':     'PrintTemplate',
  'public':    'PublicTrack',
  'district':  'DistrictGrid'
});

function doGet(e) {
  const key = String(e?.parameter?.page || '').toLowerCase();
  const file = MZ_PAGES_[key] || 'Index';
  try {
    return HtmlService.createTemplateFromFile(file)
      .evaluate()
      .setTitle('نظارت و ارزیابی — شاروالی مزارشریف')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (err) {
    return HtmlService.createHtmlOutput(
      '<div style="font-family:Tahoma;padding:24px;color:#a12e34;direction:rtl">' +
      'صفحه «' + file + '» یافت نشد.<br>خطا: ' + err.message + '</div>'
    );
  }
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/* ─────────────────────────────────────────────────────────────────
   2. RPC DISPATCHER
   Entire Index.html talks to server through this single entry.
   ───────────────────────────────────────────────────────────────── */
function rpc(payload) {
  try {
    const action = String(payload?.action || '').toLowerCase();
    check_(action, 'input', 'action لازم است.');

    /* Public actions — no auth required */
    if (action === 'dateconvert') {
      const iso = parseDate_(payload.value || '');
      return { ok: true, data: dateEquivalents_(iso) };
    }
    if (action === 'trackvisit') {
      const db = readDb_();
      return { ok: true, data: trackVisit_(db, payload.token) };
    }

    /* Authenticated actions — inside script lock */
    return withScriptLock_(() => {
      const db = readDb_();
      const email = Session.getActiveUser().getEmail();
      const domain = PropertiesService.getScriptProperties().getProperty('MZ_DOMAIN') || '';
      const user = actor_(db, email, domain);

      const env = {
        mode: db._mode || 'live',
        domain: domain,
        today: Utilities.formatDate(new Date(), 'Asia/Kabul', 'yyyy-MM-dd'),
        now: new Date().toISOString(),
        id: (prefix) => prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
        digest: (text) => Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text))).slice(0, 32),
        upload: (kind, record, attachment) => uploadToDrive_(kind, record, attachment),
        commit: (changes) => commitChanges_(db, changes),
        deferFindingTask: false
      };

      let data;
      switch (action) {
        /* ─── Core CRUD ─── */
        case 'boot':               data = boot_(db, user, env); break;
        case 'lookup':             data = lookup_(db, user, payload); break;
        case 'list':               data = list_(db, user, payload, env.today); break;
        case 'search':             data = search_(db, user, payload, env.today); break;
        case 'detail':             data = detail_(db, user, payload, env.today); break;
        case 'save':               data = mutation_(env, db, user, Object.assign({}, payload, { action: 'save' })); break;
        case 'approve':
        case 'return':
        case 'archive':            data = mutation_(env, db, user, Object.assign({}, payload, { action: action })); break;

        /* ─── Dashboard / queues ─── */
        case 'dashboard':          data = dashboard_(db, user, payload.filter || {}, env.today); break;
        case 'reviewqueue':        data = reviewQueue_(db, user, payload.filter || {}, env.today, payload.page || 0); break;
        case 'todaywork':          data = todayWork_(db, user, env.today); break;
        case 'expertdesk':         data = expertDesk_(db, user, env.today); break;
        case 'officebrief':        data = officeBrief_(db, user, env.today); break;
        case 'dispatchqueue':      data = dispatchQueue_(db, user, env.today); break;
        case 'kabullist':          data = kabulList_(db, user, env.today); break;

        /* ─── Files ─── */
        case 'file':               data = getFile_(db, user, payload.id); break;
        case 'savefile':           data = mutation_(env, db, user, Object.assign({}, payload, { action: 'save' })); break;

        /* ─── Workflow ─── */
        case 'recorddispatch':     data = recordDispatch_(env, db, user, payload); break;
        case 'teamattendance':     data = teamAttendance_(env, db, user, payload); break;
        case 'activeexperts':      data = activeExperts_(db, user); break;
        case 'drafttext':          data = draftText_(db, user, payload); break;
        case 'recordprintcontext': data = recordPrintContext_(db, user, payload); break;
        case 'auditprint':         data = auditPrint_(db, user, payload); break;

        /* ─── System ─── */
        case 'health':             data = health_(db); break;
        case 'notices':            data = notices_(db); break;
        case 'audit':              data = audit_(db); break;
        case 'automationstatus':   data = automationStatus_(db); break;
        case 'backupdatabase':     data = backupDatabase_(); break;
        case 'reportperiod':       data = reportPeriod_(payload.period || 'month', env.today); break;

        /* ─── AI ─── */
        case 'advice':             data = aiAdvice_(payload.scope); break;
        case 'officeplan':         data = aiOfficePlan_(db, user, env.today); break;
        case 'documentreview':     data = aiDocumentReview_(payload); break;

        /* ─── Scorecard (in MZ_Analytics.gs) ─── */
        case 'districtscore':      data = computeDistrictScore_(db, payload.nahiaId, payload.period); break;
        case 'districtgrid':       data = districtGrid_(db, env.today); break;

        /* ─── Triangulation (in MZ_Analytics.gs) ─── */
        case 'triangulation':      data = computeTriangulation_(db, payload.contractId); break;
        case 'triangulationall':   data = allTriangulations_(db); break;

        /* ─── Dual QR (in MZ_Analytics.gs) ─── */
        case 'dualqr':             data = getDualQrUrls_(payload.recordId, payload.kind); break;

        default:
          fail_('action', 'دستور ناشناخته: ' + action);
      }

      return { ok: true, data: data };
    });
  } catch (err) {
    return { ok: false, code: err.code || 'error', message: err.message || String(err) };
  }
}

/* ─────────────────────────────────────────────────────────────────
   3. LOCK — prevents race conditions
   ───────────────────────────────────────────────────────────────── */
function withScriptLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    const err = new Error('سیستم مشغول است. چند لحظه بعد دوباره تلاش کنید.');
    err.code = 'busy';
    throw err;
  }
  try { return fn(); }
  finally { lock.releaseLock(); }
}

/* ─────────────────────────────────────────────────────────────────
   4. DATABASE READ / WRITE
   ───────────────────────────────────────────────────────────────── */
function readDb_() {
  const props = PropertiesService.getScriptProperties();
  const bookId = props.getProperty('MZ_BOOK');
  if (!bookId) fail_('config', 'MZ_BOOK در Script Properties تنظیم نشده است.');
  const ss = SpreadsheetApp.openById(bookId);
  const db = {
    _bookId: bookId,
    _mode: props.getProperty('MZ_MODE') || 'live',
    _tabs: {}
  };

  const knownKinds = Object.keys(COLUMNS_);
  for (const sheet of ss.getSheets()) {
    const name = sheet.getName();
    const kind = name.charAt(0).toLowerCase() + name.slice(1);
    if (knownKinds.indexOf(kind) >= 0) {
      db[kind] = readSheet_(sheet, COLUMNS_[kind]);
      db._tabs[kind] = sheet.getSheetId();
    }
  }
  for (const kind of knownKinds) {
    if (!db[kind]) db[kind] = [];
  }
  return db;
}

function readSheet_(sheet, columns) {
  const range = sheet.getDataRange();
  if (range.getNumRows() < 2) return [];
  const values = range.getValues();
  const header = values[0].map(function (h) { return String(h).trim(); });
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const row = {};
    let hasData = false;
    for (let j = 0; j < header.length; j++) {
      const key = header[j];
      if (!key) continue;
      let value = values[i][j];
      if (value instanceof Date) {
        value = Utilities.formatDate(value, 'Asia/Kabul', 'yyyy-MM-dd');
      }
      if (value === '' || value === null || value === undefined) continue;
      if (typeof value === 'string' && /^[\[{]/.test(value)) {
        try { value = JSON.parse(value); } catch (_) {}
      }
      if (key === 'rev') value = Number(value) || 0;
      row[key] = value;
      hasData = true;
    }
    if (hasData) rows.push(row);
  }
  return rows;
}

function writeDb_(db, changes) {
  const ss = SpreadsheetApp.openById(db._bookId);
  const byTable = {};
  for (let i = 0; i < changes.length; i++) {
    const change = changes[i];
    if (!change.kind || !change.row) continue;
    if (!byTable[change.kind]) byTable[change.kind] = [];
    byTable[change.kind].push(change);
  }

  const tableNames = Object.keys(byTable);
  for (let t = 0; t < tableNames.length; t++) {
    const kind = tableNames[t];
    const sheet = ensureSheet_(ss, kind);
    const columns = COLUMNS_[kind] || Object.keys(byTable[kind][0].row);
    const lastCol = Math.max(1, sheet.getLastColumn());
    const header = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    const headerMap = {};
    for (let i = 0; i < header.length; i++) {
      if (header[i]) headerMap[String(header[i]).trim()] = i;
    }
    for (let c = 0; c < columns.length; c++) {
      if (!(columns[c] in headerMap)) {
        const newCol = sheet.getLastColumn() + 1;
        sheet.getRange(1, newCol).setValue(columns[c]);
        headerMap[columns[c]] = newCol - 1;
      }
    }
    const batch = byTable[kind];
    for (let b = 0; b < batch.length; b++) {
      const row = batch[b].row;
      if (!row.id) continue;
      const rowValues = columns.map(function (col) { return serializeCell_(row[col]); });
      const existing = findRowIndex_(sheet, row.id);
      if (existing > 0) {
        sheet.getRange(existing, 1, 1, rowValues.length).setValues([rowValues]);
      } else {
        sheet.appendRow(rowValues);
      }
    }
  }
  SpreadsheetApp.flush();
}

function findRowIndex_(sheet, id) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) return i + 2;
  }
  return -1;
}

function serializeCell_(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  if (value instanceof Date) return Utilities.formatDate(value, 'Asia/Kabul', 'yyyy-MM-dd');
  return value;
}

function ensureSheet_(ss, kind) {
  const title = kind.charAt(0).toUpperCase() + kind.slice(1);
  let sheet = ss.getSheetByName(title);
  if (!sheet) {
    sheet = ss.insertSheet(title);
    const columns = COLUMNS_[kind] || ['id', 'state', 'rev', 'created'];
    sheet.getRange(1, 1, 1, columns.length).setValues([columns]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function commitChanges_(db, changes) {
  for (let i = 0; i < changes.length; i++) {
    const change = changes[i];
    if (!change.kind || !change.row) continue;
    const arr = db[change.kind] || (db[change.kind] = []);
    const idx = arr.findIndex(function (r) { return r.id === change.row.id; });
    if (idx >= 0) arr[idx] = Object.assign({}, arr[idx], change.row);
    else arr.push(change.row);
  }
  writeDb_(db, changes);
  return { ok: true, count: changes.length };
}

/* ─────────────────────────────────────────────────────────────────
   5. FILES
   ───────────────────────────────────────────────────────────────── */
function uploadToDrive_(kind, recordId, attachment) {
  if (!attachment || !attachment.base64) fail_('file', 'فایل نامعتبر است.');
  const folderId = PropertiesService.getScriptProperties().getProperty('MZ_FILES_FOLDER');
  if (!folderId) fail_('config', 'MZ_FILES_FOLDER تنظیم نشده است.');
  const folder = DriveApp.getFolderById(folderId);
  const blob = Utilities.newBlob(
    Utilities.base64Decode(attachment.base64),
    attachment.mime || 'application/octet-stream',
    attachment.name || ('file-' + Date.now())
  );
  const file = folder.createFile(blob);
  return {
    name: file.getName(),
    mime: file.getMimeType(),
    size: file.getSize(),
    driveId: file.getId(),
    url: file.getUrl()
  };
}

function getFile_(db, user, id) {
  const file = (db.files || []).find(function (f) { return f.id === id; });
  check_(file, 'file', 'فایل یافت نشد.');
  const record = getRow_(db, file.kind, file.record);
  check_(readable_(db, user, file.kind, record), 'access', 'دسترسی ندارید.');
  const driveFile = DriveApp.getFileById(file.driveId);
  const blob = driveFile.getBlob();
  return {
    base64: Utilities.base64Encode(blob.getBytes()),
    name: file.name,
    mime: file.mime
  };
}

/* ─────────────────────────────────────────────────────────────────
   6. FOURTEEN MISSING FUNCTIONS
   ───────────────────────────────────────────────────────────────── */
function dispatchHold_(letter) {
  if (!letter) return null;
  if (letter.direction !== 'outgoing') return null;
  if (letter.state === 'draft' || letter.state === 'archived') return null;
  const snap = letter.snapshot || {};
  if (!snap.dispatchRequired) return null;
  if (snap.dispatch && snap.dispatch.date) return null;
  return 'unsent';
}

const DISPATCH_LABELS_ = Object.freeze({
  unsent: 'منتظر ارسال رسمی',
  pending: 'در حال ارسال'
});

const KABUL_FIELDS_ = ['kabulRef', 'kabulIssuer', 'kabulDate'];

function applyShortSerial_(db, kind, row, today, reservations) {
  const needs = ['letters','requests','receipts','tasks','checks',
    'inspections','findings','violations','complaints','activities','reports'];
  if (needs.indexOf(kind) < 0) return;
  if (row.snapshot && row.snapshot.registry && row.snapshot.registry.serial) return;

  const prefixMap = {
    letters:'LTR', requests:'REQ', receipts:'RCP', tasks:'TSK',
    checks:'CHK', inspections:'INS', findings:'FND', violations:'VIO',
    complaints:'CMP', activities:'ACT', reports:'RPT'
  };
  const prefix = prefixMap[kind] || kind.slice(0, 3).toUpperCase();
  const year = (solar_(today) || '').slice(0, 4);
  const key = prefix + '-' + year + '-';

  const used = {};
  const list = db[kind] || [];
  for (let i = 0; i < list.length; i++) {
    const s = list[i].snapshot && list[i].snapshot.registry && list[i].snapshot.registry.serial;
    if (s && String(s).indexOf(key) === 0) {
      used[Number(String(s).slice(key.length)) || 0] = true;
    }
  }
  if (reservations && typeof reservations.forEach === 'function') {
    reservations.forEach(function (v) {
      if (typeof v === 'string' && v.indexOf(key) === 0) used[Number(v.slice(key.length)) || 0] = true;
    });
  }

  let n = 1;
  while (used[n]) n++;
  const serial = key + String(n).padStart(4, '0');
  row.snapshot = Object.assign({}, row.snapshot || {});
  row.snapshot.registry = Object.assign({}, row.snapshot.registry || {}, { serial: serial });
  if (reservations && typeof reservations.add === 'function') reservations.add(serial);
}

function nextStep_(db, kind, row, user, today) {
  if (!row || terminal_(row) || row.state === 'draft') return null;
  if (row.state === 'review') {
    if (!isManager_(user)) return null;
    return { label: 'در انتظار تأیید آمر', action: 'review' };
  }
  if (kind === 'tasks') {
    const state = taskState_(db, row, today);
    if (state === 'overdue') return { label: 'پیگیری معوق', action: 'followup' };
    if (state === 'dispatchPending') return { label: 'ابتدا ارسال رسمی', action: 'dispatch' };
    return { label: 'ثبت پیگیری', action: 'check' };
  }
  if (kind === 'letters') {
    const progress = letterProgress_(db, row, today);
    if (progress && progress.key === 'dispatchPending') return { label: DISPATCH_LABELS_.unsent, action: 'dispatch' };
    if (progress && progress.needsFollowUp) return { label: 'نیازمند پیگیری', action: 'followup' };
  }
  return null;
}

function withoutTrainingRows_(db) {
  const pattern = /training|آزمایش|تست|test|demo|sample/i;
  const out = {};
  const kinds = Object.keys(REG_);
  for (let k = 0; k < kinds.length; k++) {
    const kind = kinds[k];
    out[kind] = (db[kind] || []).filter(function (row) {
      return !pattern.test(String(row.name || row.id || '')) &&
        !(row.snapshot && row.snapshot.training === true);
    });
  }
  const sys = ['files','approvals','audit','notices','intake','commands'];
  for (let s = 0; s < sys.length; s++) {
    out[sys[s]] = (db[sys[s]] || []).filter(function (row) {
      return !pattern.test(String(row.name || row.id || ''));
    });
  }
  return out;
}

function fieldProgressSources_(db) {
  const map = new Map();
  const tasks = db.tasks || [];
  for (let i = 0; i < tasks.length; i++) {
    const task = tasks[i];
    if (task.sourceKind !== 'projects') continue;
    const progress = task.snapshot && task.snapshot.progress;
    if (!progress || !isFinite(progress.percent)) continue;
    const current = map.get(progress.project);
    if (!current || progress.percent > current.percent) {
      map.set(progress.project, {
        project: progress.project,
        percent: progress.percent,
        taskId: task.id,
        updated: task.updated || ''
      });
    }
  }
  return map;
}

function awaitingDeadlines_(db, letters, requests, today) {
  const items = [];
  const horizon = dayOffset_(today, 30);
  function push(kind, row, due, state) {
    if (!due || due > horizon) return;
    items.push({ kind: kind, id: row.id, name: label_(kind, row), due: due, state: state });
  }
  for (let i = 0; i < letters.length; i++) {
    const letter = letters[i];
    if (terminal_(letter) || letter.state === 'draft') continue;
    push('letters', letter, letter.due, viewState_(db, 'letters', letter, today));
  }
  for (let i = 0; i < requests.length; i++) {
    const req = requests[i];
    if (terminal_(req) || req.state === 'draft') continue;
    const st = requestState_(db, req);
    if (st === 'verified') continue;
    push('requests', req, req.due, st);
  }
  const tasks = db.tasks || [];
  for (let i = 0; i < tasks.length; i++) {
    const task = tasks[i];
    if (terminal_(task) || task.state === 'draft' || task.state === 'review') continue;
    push('tasks', task, task.due, taskState_(db, task, today));
  }
  return items;
}

/* Visual stubs — disable if no real visual module exists */
function visualRisk_() { return null; }
function visualFindingVisit_() { return null; }
function visualRecord_(input) { return input || null; }
function visualBuilding_() { throw new Error('ثبت ساختمان جدید غیرفعال است.'); }
function visualCatalog_() { return {}; }
function visualText_(value, max) {
  const s = String(value || '').trim();
  return s.length <= (max || 220) ? s : s.slice(0, max || 220);
}

/* ─────────────────────────────────────────────────────────────────
   7. CORE HELPERS (boot, lookup, list, search, detail, health)
   ───────────────────────────────────────────────────────────────── */
function boot_(db, user, env) {
  const registers = Object.keys(REG_).map(function (kind) {
    const cfg = REG_[kind];
    return {
      kind: kind,
      label: cfg.label,
      title: cfg.title,
      create: writable_(db, user, kind, null),
      fields: cfg.fields
        .filter(function (f) { return !f.manager || isManager_(user); })
        .map(function (f) {
          return {
            key: f.key, label: f.label, type: f.type,
            options: f.options, required: f.required,
            onlyPhase: f.onlyPhase, hiddenPhases: f.hiddenPhases,
            optionalPhases: f.optionalPhases,
            currency: f.currency, placeholder: f.placeholder
          };
        })
    };
  });
  return {
    mode: env.mode,
    user: { id: user.id, name: user.name, role: user.role, unit: user.unit },
    roles: ROLE_,
    states: STATE_,
    today: solar_(env.today),
    ai: !!PropertiesService.getScriptProperties().getProperty('MZ_AI_ENABLED'),
    team: true,
    visual: false,
    queueScope: user.id + '@' + env.mode,
    registers: registers
  };
}

function lookup_(db, user, payload) {
  const kind = payload.kind;
  check_(own_(REG_, kind), 'kind', 'بخش نامعتبر.');
  const q = ascii_(payload.q || '').trim().toLowerCase();
  const isDistrict = !!payload.district;
  let rows = (db[kind] || []).filter(function (r) {
    return readable_(db, user, kind, r) && r.state !== 'draft';
  });
  if (isDistrict) rows = rows.filter(function (r) { return r.type === 'district'; });
  if (q) {
    rows = rows.filter(function (r) {
      const text = ascii_(r[REG_[kind].title] || r.name || r.id).toLowerCase();
      return text.indexOf(q) >= 0;
    });
  }
  return rows.slice(0, 100).map(function (r) {
    return {
      id: r.id,
      name: r[REG_[kind].title] || r.name || r.id,
      number: r.number || r.id,
      group: r.catalogGroup || r.group,
      direction: r.direction,
      unit: r.unit,
      type: r.type,
      state: r.state
    };
  });
}

function list_(db, user, payload, today) {
  const kind = payload.kind;
  check_(own_(REG_, kind), 'kind', 'بخش نامعتبر.');
  const page = Math.max(0, Number(payload.page) || 0);
  const filter = payload.filter || {};
  const rows = filtered_(db, user, kind, filter, today).filter(function (r) { return r.state !== 'draft'; });
  return {
    rows: rows.slice(page * 30, (page + 1) * 30).map(function (r) { return rowView_(db, user, kind, r, today); }),
    total: rows.length,
    page: page
  };
}

function search_(db, user, payload, today) {
  const q = ascii_(payload.filter && payload.filter.q || '').trim().toLowerCase();
  if (q.length < 2) return [];
  const results = [];
  const kinds = Object.keys(REG_);
  for (let k = 0; k < kinds.length; k++) {
    const kind = kinds[k];
    if (kind === 'staffReviews') continue;
    const rows = (db[kind] || []).filter(function (r) {
      return readable_(db, user, kind, r) && r.state !== 'draft' &&
        (ascii_(label_(kind, r)).toLowerCase().indexOf(q) >= 0 ||
         ascii_(r.id).toLowerCase().indexOf(q) >= 0);
    });
    for (let i = 0; i < Math.min(5, rows.length); i++) {
      results.push({
        kind: kind, id: rows[i].id, name: label_(kind, rows[i]),
        state: viewState_(db, kind, rows[i], today)
      });
    }
  }
  return results;
}

function detail_(db, user, payload, today) {
  const kind = payload.kind;
  const row = getRow_(db, kind, payload.id);
  check_(row, 'notfound', 'رکورد یافت نشد.');
  check_(readable_(db, user, kind, row), 'access', 'دسترسی ندارید.');
  return rowView_(db, user, kind, row, today);
}

function health_(db) {
  const props = PropertiesService.getScriptProperties();
  return {
    version: 46,
    mode: props.getProperty('MZ_MODE') || 'live',
    mail: !!props.getProperty('MZ_MAIL_ENABLED'),
    whatsapp: {
      enabled: !!props.getProperty('MZ_WHATSAPP_ENABLED'),
      configured: !!props.getProperty('MZ_WHATSAPP_TOKEN')
    },
    deadlineAlerts: true,
    deadlineTriggerInstalled: ScriptApp.getProjectTriggers().some(function (t) {
      return t.getHandlerFunction() === 'dailyDigest_';
    }),
    release: '4.6',
    lastBackup: props.getProperty('MZ_LAST_BACKUP') || '',
    lastAutomation: props.getProperty('MZ_LAST_AUTOMATION') || '',
    automationError: '',
    ai: !!props.getProperty('MZ_AI_KEY'),
    aiSetup: {
      keySaved: !!props.getProperty('MZ_AI_KEY'),
      enabled: props.getProperty('MZ_AI_ENABLED') === 'yes',
      model: props.getProperty('MZ_AI_MODEL') || '',
      validModel: ['gpt-4o-mini','gpt-4o','gpt-4'].indexOf(props.getProperty('MZ_AI_MODEL')) >= 0
    }
  };
}

/* ─────────────────────────────────────────────────────────────────
   8. STUBS (match the calls from Index.html)
   ───────────────────────────────────────────────────────────────── */
function draftText_(db, user, payload) {
  return 'پیش‌نویس — متن قابل تولید نیست. لطفاً دستی وارد کنید.';
}
function recordDispatch_(env, db, user, payload) {
  const letter = getRow_(db, 'letters', payload.id);
  check_(letter, 'notfound', 'مکتوب یافت نشد.');
  check_(isManager_(user) || letter.createdBy === user.id, 'access', 'دسترسی ندارید.');
  const changes = [{
    kind: 'letters',
    row: Object.assign({}, letter, {
      rev: (letter.rev || 0) + 1,
      updated: env.now,
      updatedBy: user.id,
      snapshot: Object.assign({}, letter.snapshot || {}, {
        dispatch: {
          date: payload.date || env.today,
          method: payload.method || 'paper',
          reference: payload.reference || '',
          confirmed: true,
          at: env.now,
          by: user.id
        }
      })
    })
  }];
  changes.push({
    kind: 'audit',
    row: {
      id: env.id('AUD'), at: env.now, by: user.id, action: 'dispatch',
      kind: 'letters', record: letter.id, detail: { date: payload.date }
    }
  });
  env.commit(changes);
  return { ok: true };
}
function dispatchQueue_(db, user, today) {
  const rows = (db.letters || []).filter(function (l) {
    return l.needsAction === 'yes' && l.state === 'verified' && dispatchHold_(l) === 'unsent';
  });
  return { rows: rows, total: rows.length };
}
function officeBrief_(db, user, today) {
  return { items: [] };
}
function todayWork_(db, user, today) {
  return {
    groups: {
      now: { items: [], total: 0 },
      week: { items: [], total: 0 },
      later: { items: [], total: 0 }
    },
    today: today,
    year: solar_(today).slice(0, 4),
    through: dayOffset_(today, 7),
    planCount: 0
  };
}
function expertDesk_(db, user, today) {
  return { returned: [], drafts: [], tasks: [] };
}
function kabulList_(db, user, today) {
  return {
    counts: { done: 0, pending: 0, review: 0, overdue: 0, draft: 0 },
    rows: []
  };
}
function activeExperts_(db, user) {
  return { experts: (db.users || []).filter(function (u) {
    return u.role === 'expert' && u.active === 'yes';
  }) };
}
function teamAttendance_(env, db, user, payload) {
  return { ok: true };
}
function auditPrint_(db, user, payload) {
  return { rows: [], total: 0 };
}
function recordPrintContext_(db, user, payload) {
  return { project: null, inspections: [], findings: [], contracts: [] };
}
function notices_(db) {
  return (db.notices || []).slice(-30).reverse();
}
function audit_(db) {
  return (db.audit || []).slice(-50).reverse();
}
function automationStatus_(db) {
  return {
    readiness: {
      editor: '', published: false, link: '', collectsEmail: false,
      trigger: false, available: false, members: []
    },
    teamActive: false, fieldActive: false,
    tracker: '', trackerLink: '', trackerUpdated: '',
    projections: '', fieldEditor: '',
    intake: [], teamDrafts: [], failures: []
  };
}
function backupDatabase_() {
  const bookId = PropertiesService.getScriptProperties().getProperty('MZ_BOOK');
  const file = DriveApp.getFileById(bookId);
  const copy = file.makeCopy('MZ_BACKUP_' + Utilities.formatDate(new Date(), 'Asia/Kabul', 'yyyyMMdd_HHmmss'));
  PropertiesService.getScriptProperties().setProperty('MZ_LAST_BACKUP', new Date().toISOString());
  return { id: copy.getId(), url: copy.getUrl() };
}
function reportPeriod_(period, today) {
  const map = {
    day: [today, today],
    week: [dayOffset_(today, -6), today],
    month: [dayOffset_(today, -29), today],
    quarter: [dayOffset_(today, -89), today],
    year: [dayOffset_(today, -364), today]
  };
  const window = map[period] || map.month;
  return { from: window[0], to: window[1] };
}

/* AI stubs */
function aiAdvice_() { return { source: 'system', steps: ['کلید AI تنظیم نشده است.'], issue: null }; }
function aiOfficePlan_() { return { actions: [], issue: 'AI تنظیم نشده.' }; }
function aiDocumentReview_() { return { issue: 'AI تنظیم نشده.', summary: '', observations: [], gaps: [], actions: [], experts: [] }; }
}
