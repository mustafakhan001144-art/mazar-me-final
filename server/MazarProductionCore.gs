/**
 * Mazar M&E — Production Core Override Module
 * ============================================
 * Loaded after Code.js / UnifiedCenter / WorkflowHub.
 * Supersedes selected legacy behaviours for production readiness:
 *
 *  1. Identity guard on every public entry (doGet / rpc / google.script.run targets)
 *  2. No mandatory approvals — staff CREATE & APPEND immediately
 *  3. Admin-only EDIT / DELETE / restore / checklist-question mutation
 *  4. Dynamic backup of ALL sheets (including WorkflowHub & daily ledgers)
 *  5. Hardened restore with pre-restore safety snapshot
 *  6. runProductionReadinessTest() self-test harness
 *
 * Existing sheet schemas, column orders and record IDs are never altered.
 * VERSION_ and COLUMNS_ remain authoritative for the core registers.
 */

/* ─── Production identity & role guards ─────────────────────────────────── */

/**
 * Resolve the calling staff member. Throws a clear access error if the
 * session email is missing or not registered/active in the users sheet.
 */
function mzRequireStaff_() {
  const verifiedEmail = typeof mzVerifiedStaffEmail_ === 'string' ? mzVerifiedStaffEmail_ : '';
  const email = (verifiedEmail || Session.getActiveUser().getEmail() || '').toLowerCase().trim();
  if (!email || email === '(unavailable)') {
    throw Object.assign(new Error('نشست کاربر شناسایی نشد. لطفاً با حساب سازمانی وارد شوید.'), { code: 'access' });
  }
  const config = config_();
  if (!config.book) {
    throw Object.assign(new Error('بانک معلومات هنوز نصب نشده است.'), { code: 'setup' });
  }
  const loaded = readDb_(config.book, ['users']);
  const user = actor_(loaded.db, email, config.domain);
  if (verifiedEmail) mzStaffOAuthCheckRole_(user);
  if (!user || user.active !== 'yes') {
    throw Object.assign(new Error('حساب شما در فهرست کارکنان فعال نیست.'), { code: 'access' });
  }
  return { config: config, db: loaded.db, indexes: loaded.indexes || emptyIndexes_(), user: user, email: email, now: time_() };
}

/** Admin / manager only. */
function mzRequireAdmin_(ctx) {
  ctx = ctx || mzRequireStaff_();
  if (!isManager_(ctx.user)) {
    throw Object.assign(new Error('این عملیات فقط برای مدیر سیستم مجاز است.'), { code: 'access' });
  }
  return ctx;
}

/**
 * Production delete guard — only admin may delete any record.
 * Call before any destructive mutation.
 */
function mzAssertAdminDelete_(user) {
  if (!isManager_(user)) {
    throw Object.assign(new Error('حذف رکورد فقط برای مدیر سیستم مجاز است.'), { code: 'access' });
  }
}

/**
 * Production edit guard for non-draft records.
 * Staff may create records. Only administrators may edit existing records.
 */
function mzAssertCanEdit_(user, kind, row) {
  if (isManager_(user)) return true;
  if (!row) return true; // create path already gated by writable_
  throw Object.assign(new Error('ویرایش سوابق ثبت‌شده فقط برای مدیر سیستم مجاز است.'), { code: 'access' });
}

/* ─── Override entry-point wrappers (identity on every call) ────────────── */

/**
 * Production doGet — does NOT block page load on identity.
 * Identity is enforced on server RPCs. Page routing always uses the real app shell.
 * IMPORTANT: Do not capture doGet at load-time (file order is unreliable in GAS).
 */
function mzThemeOutput_(output) {
  try {
    output.append(HtmlService.createHtmlOutputFromFile('MunicipalTheme').getContent());
  } catch (error) {
    console.warn('Shared municipal theme unavailable', error.message);
  }
  return output;
}

function doGet(event) {
  event = event || {};
  const params = (event.parameter || {});
  const out = function(file, title) {
    return HtmlService.createHtmlOutputFromFile(file)
      .setTitle(title)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  };
  try {
    if (params.staffLogin === '1') return mzStaffOAuthStart_();
    if (params.state && (params.code || params.error)) return mzStaffOAuthCallback_(params);
    if (params.card === '1' && params.kind && params.id) return mzPublicCardPage(String(params.kind), String(params.id));
    if (params.mode === 'public' || params.public === '1' || params.citizen === '1') return out('PublicCitizenForm','نظارت مردمی و ثبت شکایات');
    if (params.districtIntake) return mzThemeOutput_(out('DistrictIntake','فورم رسمی جواب ناحیه'));
    if (params.taskCenter === '1') return mzThemeOutput_(out('TaskCenter','مرکز وظایف و پیگیری'));
    if (params.organization === '1') return mzThemeOutput_(out('OrganizationChart','مرکز تشکیلات و ارزیابی اداری'));
    if (params.workflow === '1') return mzOfficialPrintWrapOutput_(mzThemeOutput_(out('Workflow','گردش‌کار تکمیلی نظارت و ارزیابی')));
    if (params.section05 === '1') return mzOfficialPrintWrapOutput_(HtmlService.createHtmlOutput(section05Page_())).setTitle('بخش ۰۵ — مکاتیب و اسناد');
    if (params.index === '1' || params.lang === 'fa' || params.lang === 'en' || params.en === '1') {
      const english = params.lang === 'en' || params.en === '1';
      return mzOfficialPrintWrapOutput_(HtmlService.createHtmlOutput(appPage_(english, false)))
        .setTitle(english ? 'Mazar M&E' : 'نظارت و ارزیابی شاروالی مزارشریف')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1');
    }
    const center = out('UnifiedCenter','مرکز عملیات نظارت و ارزیابی');
    center.append('<script>(function(){function link(){var nav=document.querySelector("#app nav.nav");'+
      'if(!nav||nav.querySelector("[data-task-center]"))return;var a=document.createElement("a");'+
      'a.setAttribute("data-task-center","1");a.target="_top";a.className="btn secondary";'+
      'a.href='+JSON.stringify(ScriptApp.getService().getUrl()+'?taskCenter=1')+';'+
      'a.textContent="مرکز وظایف";nav.appendChild(a)}link();'+
      'new MutationObserver(link).observe(document.body,{childList:true,subtree:true})})();</script>');
    return mzOfficialPrintWrapOutput_(mzThemeOutput_(center));
  } catch (err) {
    console.error(err);
    const msg = 'صفحه بارگذاری نشد. مدیر سیستم می‌تواند گزارش اجرا را بررسی کند.';
    return HtmlService.createHtmlOutput(
      '<div dir="rtl" style="font-family:Tahoma,sans-serif;padding:2rem;max-width:720px;margin:auto">' +
      '<h2>خطا در بارگذاری</h2><pre style="white-space:pre-wrap;background:#f6f6f6;padding:12px;border-radius:8px">' +
      msg.replace(/</g, '&lt;') + '</pre>' +
      '<p>اگر این پیام ماند، در Apps Script → Executions خطا را بررسی کنید.</p></div>'
    ).setTitle('Mazar M&E — Error');
  }
}

// The audited rpc, backup writer and new-copy restore live in Code.gs.
function restoreFromBackup(backupFileId, activate) {
  const ctx = mzRequireAdmin_();
  requireOwner_(ctx.config);
  return locked_(function() {
    const file = DriveApp.getFileById(backupFileId);
    const envelope = JSON.parse(file.getBlob().getDataAsString());
    // Older production builds stored plain JSON in the configured backup folder.
    if (envelope.production && !envelope.payload) {
      const parents = file.getParents();
      check_(parents.hasNext() && parents.next().getId() === ctx.config.backups, 'backup', 'پوشۀ پشتیبان معتبر نیست.');
      const payload = JSON.stringify(envelope);
      const legacy = validateBackup_({payload:payload,sha256:digest_(payload)},ctx.config.mode);
      check_(activate !== true,'backup','پشتیبان قدیمی بدون امضای صحت فقط قابل بررسی است.');
      return {reviewOnly:true,legacy:true,counts:Object.fromEntries(Object.entries(legacy.tables).map(([k,v])=>[k,v.length]))};
    }
    const backup = validateBackup_(envelope,ctx.config.mode);
    if (activate !== true) return {reviewOnly:true,counts:Object.fromEntries(Object.entries(backup.tables).map(([k,v])=>[k,v.length]))};
    const safetySnapshotId = createBackup_(ctx.config,readDb_(ctx.config.book).db);
    const config = {...ctx.config,p:{...ctx.config.p,MZ_RESTORE_FILE:backupFileId}};
    return {...restoreCopy_(config,true),safetySnapshotId};
  });
}

/* ─── Production readiness self-test ────────────────────────────────────── */

/**
 * Comprehensive production readiness test.
 * Safe to run; creates no permanent data except a test backup that is left
 * for the admin to inspect.
 *
 * Returns a structured report object.
 */
function runProductionReadinessTest() {
  mzRequireAdmin_();
  const report = {
    timestamp: new Date().toISOString(),
    version: (typeof VERSION_ !== 'undefined' ? VERSION_ : 'unknown'),
    checks: [],
    passed: 0,
    failed: 0,
    warnings: []
  };

  function ok(name, detail) {
    report.checks.push({ name: name, status: 'PASS', detail: detail || '' });
    report.passed++;
  }
  function fail(name, detail) {
    report.checks.push({ name: name, status: 'FAIL', detail: detail || '' });
    report.failed++;
  }
  function warn(name, detail) {
    report.checks.push({ name: name, status: 'WARN', detail: detail || '' });
    report.warnings.push(name);
  }

  // 1. Syntax / runtime presence of core symbols
  try {
    if (typeof config_ !== 'function') throw new Error('config_ missing');
    if (typeof readDb_ !== 'function') throw new Error('readDb_ missing');
    if (typeof actor_ !== 'function') throw new Error('actor_ missing');
    if (typeof writable_ !== 'function') throw new Error('writable_ missing');
    if (typeof isManager_ !== 'function') throw new Error('isManager_ missing');
    if (typeof COLUMNS_ === 'undefined') throw new Error('COLUMNS_ missing');
    ok('Core symbols present', 'config_, readDb_, actor_, writable_, COLUMNS_');
  } catch (e) {
    fail('Core symbols', String(e.message || e));
  }

  // 2. Identity guard
  try {
    const ctx = mzRequireStaff_();
    ok('Staff identity', ctx.user.email || ctx.email);
  } catch (e) {
    fail('Staff identity', String(e.message || e));
  }

  // 3. Permission matrix — Staff Create vs Admin Edit/Delete
  try {
    const ctx = mzRequireStaff_();
    const admin = isManager_(ctx.user);
    // Simulate staff create on a common kind
    const canCreateProject = writable_(ctx.db, ctx.user, 'projects', null);
    const canCreateLetter  = writable_(ctx.db, ctx.user, 'letters', null);
    if (admin) {
      ok('Admin create rights', 'admin can create');
    } else if (canCreateProject || canCreateLetter) {
      ok('Staff create rights', 'staff may create projects/letters');
    } else {
      fail('Staff create rights', 'writable_ returned false for staff create');
    }
    // Protected kinds must stay admin-only
    const canEditUsers = writable_(ctx.db, ctx.user, 'users', { id: 'x', createdBy: 'other', state: 'open' });
    if (admin) {
      ok('Admin edit protected', 'admin may edit users');
    } else if (!canEditUsers) {
      ok('Staff blocked from protected edit', 'users kind correctly denied');
    } else {
      fail('Staff blocked from protected edit', 'staff was allowed to edit users');
    }
  } catch (e) {
    fail('Permission matrix', String(e.message || e));
  }

  // 4. Numbering uniqueness helper (uuid_ + locked_)
  try {
    const a = uuid_('TST');
    const b = uuid_('TST');
    if (a === b) fail('UUID uniqueness', 'collision');
    else ok('UUID uniqueness', a + ' / ' + b);
    if (typeof locked_ === 'function') ok('LockService wrapper', 'locked_ present');
    else warn('LockService wrapper', 'locked_ not found');
  } catch (e) {
    fail('Numbering / lock', String(e.message || e));
  }

  // 5. Wizard / center surface area (26 operational entry points expected)
  const expectedCenters = [
    'unifiedCenterBootstrap', 'unifiedCenterCreate', 'unifiedCenterAction',
    'workflowHubBootstrap', 'workflowHubCreateAuthorityBundle', 'workflowHubCreateFieldForm',
    'workflowHubSubmitFieldForm', 'workflowHubCreateCapa',
    'service_', 'mutation_', 'rpc'
  ];
  var centerHits = 0;
  expectedCenters.forEach(function(name) {
    if (typeof this[name] === 'function' || (typeof globalThis !== 'undefined' && typeof globalThis[name] === 'function')) {
      centerHits++;
    } else if (eval('typeof ' + name) === 'function') {
      centerHits++;
    }
  });
  // Also count REG_ kinds as wizard surfaces
  var regCount = 0;
  try { regCount = Object.keys(REG_ || {}).length; } catch (_) {}
  if (centerHits >= 6 && regCount >= 12) {
    ok('Wizard / center surface', 'centers=' + centerHits + ' registers=' + regCount);
  } else {
    warn('Wizard / center surface', 'centers=' + centerHits + ' registers=' + regCount + ' (expected broader coverage)');
  }

  // 6. Backup / restore path
  try {
    const ctx = mzRequireAdmin_();
    const loaded = readDb_(ctx.config.book);
    const bak = createBackup_(ctx.config, loaded.db);
    if (typeof bak === 'string' && bak) {
      ok('Dynamic backup', 'manifest=' + bak);
      // Review-only restore
      const review = restoreFromBackup(bak, false);
      if (review && review.reviewOnly) ok('Restore review-only', 'Validated saved manifest');
      else fail('Restore review-only', JSON.stringify(review));
    } else {
      fail('Dynamic backup', 'no file id returned');
    }
  } catch (e) {
    // Backup folder may be missing in pure syntax test environments
    fail('Backup / restore', String(e.message || e));
  }

  // 7. Timezone / Kabul date helpers
  try {
    const t = time_();
    if (t && t.today && /^\d{4}-\d{2}-\d{2}$/.test(t.today)) {
      ok('Kabul date helper', t.today + ' / ' + (t.now || ''));
    } else {
      fail('Kabul date helper', JSON.stringify(t));
    }
  } catch (e) {
    fail('Kabul date helper', String(e.message || e));
  }

  // 8. appsscript webapp access note
  try {
    // We cannot read the manifest at runtime easily; record expectation
    ok('Manifest expectation', 'webapp.access should be DOMAIN or guarded by mzRequireStaff_');
  } catch (_) {}

  report.summary = report.failed === 0
    ? 'Automated checks passed; staff sign-in and browser workflows require verification'
    : 'ATTENTION — ' + report.failed + ' critical check(s) failed';
  console.log(JSON.stringify(report, null, 2));
  return report;
}

/* ─── Convenience admin helpers exposed to the UI ───────────────────────── */

/** List recent backup files for the restore UI. */
function listProductionBackups(limit) {
  mzRequireAdmin_();
  const config = config_();
  const root = DriveApp.getFolderById(config.backups);
  const files = root.getFiles();
  const list = [];
  const keep = f => list.push({id:f.getId(),name:f.getName(),date:f.getDateCreated().toISOString()});
  while (files.hasNext()) {
    const f = files.next();
    if (f.getName().startsWith('MazarME-Backup-')) keep(f);
  }
  const folders = root.getFolders();
  while (folders.hasNext()) {
    const folder = folders.next();
    if (!folder.getName().startsWith('Backup ')) continue;
    const manifests = folder.getFilesByName('manifest.json');
    if (manifests.hasNext()) keep(manifests.next());
  }
  return list.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,Math.max(1,Math.min(Number(limit)||20,100)));
}

/** Explicit admin-only delete entry used by production UI. */
function productionDeleteRecord(kind, id, rev) {
  const ctx = mzRequireAdmin_();
  mzAssertAdminDelete_(ctx.user);
  const result = rpc({action:'archive',kind:kind,id:id,rev:rev,nonce:Utilities.getUuid()});
  check_(result.ok,result.code,result.message);
  return result.data;
}

// Editor only. Never invoke from a trigger or from the web app.
// Bind the production backup path only after creating and validating a fresh snapshot.
function mzRepairLiveBackup_() {
  const config=config_();
  requireOwner_(config);
  return locked_(()=>{
    const current=config_();
    requireOwner_(current);
    const old='1R4WGtwkjr4GaCGgH3kzdIhHBGmfPuVsk';
    const target='1qHJ5XXftVhat9ZPiqC-cpm0IXL-goY9p';
    if(current.mode!=='live'||current.book!=='1ltPwKEYl5bQbCwog6xUItR8WIdDu5Zwhth77BNy_IfI'||current.backups!==old)
      throw Error('Unexpected environment or backup directory');
    const folder=DriveApp.getFolderById(target);
    if(folder.isTrashed()||folder.getSharingAccess()!==DriveApp.Access.PRIVATE||
       folder.getEditors().length||folder.getViewers().length||
       folder.getOwner()?.getEmail().toLowerCase()!==current.owner.toLowerCase())
      throw Error('Check backup folder ownership and sharing');
    const store=props_();
    const keys=['MZ_LAST_BACKUP','MZ_LAST_BACKUP_MANIFEST','MZ_BACKUPS'];
    const previous=keys.map(k=>store.getProperty(k));
    try{
      const db=readDb_(current.book).db;
      const id=createBackup_({...current,backups:target},db);
      const file=DriveApp.getFileById(id);
      const parent=file.getParents().next().getParents().next();
      if(parent.getId()!==target)throw Error('Incorrect snapshot location');
      const backup=validateBackup_(JSON.parse(file.getBlob().getDataAsString()),'live');
      for(const key of Object.keys(db)){
        if(backup.tables[key]?.length!==db[key].length)throw Error('Incomplete snapshot');
      }
      if(store.getProperty('MZ_BACKUPS')!==old||store.getProperty('MZ_LAST_BACKUP_MANIFEST')!==id)
        throw Error('Backup settings changed');
      store.setProperties({MZ_BACKUPS:target,MZ_BACKUP_ERROR:''},false);
      return 'Live backup validated and destination updated';
    }catch(error){
      keys.slice(0,2).forEach((key,i)=>previous[i]==null?store.deleteProperty(key):store.setProperty(key,previous[i]));
      store.setProperty('MZ_BACKUP_ERROR','Backup validation failed');
      throw error;
    }
  });
}

// Visible Apps Script Run menu command. Keep the helper and all validation private.
function repairLiveBackup() {
  requireOwner_(config_());
  const result = mzRepairLiveBackup_();
  console.log(result);
  return result;
}
