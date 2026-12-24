/**
 * Additive workflow hub for the private Mazar M&E test system.
 *
 * This module intentionally leaves the existing audited operational tables
 * untouched.  Its small relational tabs add only the parts that do not fit
 * naturally in the generic registers: source-aware authority records,
 * pre-print field forms, CAPA links, public-feedback tickets and editable
 * reference lists.  Every internal record still creates or links to the
 * existing letters, decisions, tasks, inspections, findings and complaints.
 */

const WORKFLOW_HUB_SHEETS_ = Object.freeze({
  Authority_Register: [
    'Authority_ID','Source_Type','Official_Number','Issue_Date','Received_Date','Issuer','Signer',
    'Subject','Details','Responsible_Unit','Owner','Letter_Record_ID','Letter_Serial','Status',
    'Created_At','Created_By','Updated_At','Updated_By'
  ],
  Authority_Instructions: [
    'Instruction_ID','Authority_ID','Clause_No','Subject','Details','Responsible_Unit','Owner',
    'Deadline','Status','Decision_Record_ID','Decision_Serial','Task_Record_ID','Reply_Reference',
    'Missing_Documents','Corrective_Action','Evidence_Note','Manager_Closure_Note',
    'Created_At','Created_By','Updated_At','Updated_By'
  ],
  Inspection_Forms_Master: [
    'Form_Serial','Form_Category','Target_Entity','Responsible_Unit','Project_Record_ID','District_Unit_ID',
    'Assigned_To','Scheduled_Date','Location','Purpose','Questions_JSON','Status','QR_Target',
    'Inspection_Record_ID','Inspection_Serial','Created_At','Created_By','Completed_At','Completed_By'
  ],
  Inspection_Answers: [
    'Answer_ID','Form_Serial','Question_ID','Question_Text','Score','Answer_Text','Evidence_Note',
    'Created_At','Created_By'
  ],
  ME_Action_Plan: [
    'Plan_ID','Period','Activity_Category','Target_Entity','Planned_Count','Completed_Count',
    'Achievement_Percent','Notes','Created_At','Created_By','Updated_At','Updated_By'
  ],
  Dept_Annual_Plans: [
    'Dept_Plan_ID','Department_Or_Nahia','Period','Program_Goal','Planned_Target','Actual_Achieved',
    'Compliance_Percent','Evaluation_Rating','Plan_Scan_Note','Created_At','Created_By','Updated_At','Updated_By'
  ],
  Corrective_Actions_CAPA: [
    'CAPA_ID','Source_Type','Source_Reference','Responsible_Unit','Shortcoming_Description',
    'Corrective_Recommendation','Correction_Deadline','FollowUp_Status','FollowUp_Date','Proof_Note',
    'Finding_Record_ID','Finding_Serial','Manager_Closure_Note','Created_At','Created_By','Updated_At','Updated_By'
  ],
  Citizen_Feedback: [
    'Feedback_ID','Timestamp','Nahia_Number','Submission_Type','Service_Area','Satisfaction_Rating',
    'Location_Landmark','Details','Citizen_Phone','Photo_File_ID','Status','Linked_CAPA_ID',
    'Created_At','Updated_At'
  ],
  Master_Lists: ['List_ID','List_Category','Item_Value','Sort_Order','Is_Active'],
  Checklist_Questions_Bank: ['Question_ID','Form_Category','Question_Order','Question_Text','Max_Score','Is_Active'],
  System_Settings: ['Setting_Key','Setting_Value','Updated_At','Updated_By'],
  System_Audit_Log: ['Audit_ID','Timestamp','Actor','Action','Record_Type','Record_ID','Details_JSON']
});

const WORKFLOW_HUB_AUTHORITY_TYPES_ = Object.freeze({
  amir: { label: 'فرمان‌های شیخ صاحب حفظه الله تعالی', prefix: 'AMR', source: 'فرمان' },
  central: { label: 'سفارشات و هدایات مرکز', prefix: 'KBL', source: 'مرکز' },
  meeting: { label: 'جلسات و فیصله‌ها', prefix: 'MTG', source: 'جلسه' }
});

const WORKFLOW_HUB_FORM_TYPES_ = Object.freeze({
  project: 'نظارت از پروژه', building: 'کنترول ساختمان', district: 'نظارت از ناحیه', employee: 'ارزیابی مسئولیت کارمند'
});

function workflowHubText_(value, limit) {
  return String(value == null ? '' : value).trim().slice(0, limit || 4000);
}

function workflowHubContext_() {
  if (typeof mzRequireStaff_ === 'function') {
    // Never retry a denied staff check under the legacy authorization path.
    const ctx = mzRequireStaff_();
    const loaded = readDb_(ctx.config.book);
    return { config: ctx.config, db: loaded.db, indexes: loaded.indexes, user: ctx.user, email: ctx.email, now: time_() };
  }
  const config = config_();
  check_(config.book, 'setup', 'بانک معلومات هنوز نصب نشده است.');
  const loaded = readDb_(config.book);
  const email = cleanEmail_(Session.getActiveUser().getEmail());
  return { config: config, db: loaded.db, indexes: loaded.indexes, user: actor_(loaded.db, email, config.domain), email: email, now: time_() };
}

function workflowHubStaff_(ctx) {
  check_(ctx.user.role !== 'leadership', 'access', 'مقام رهبری فقط دسترسی مشاهده دارد.');
}

function workflowHubManager_(ctx) {
  check_(isManager_(ctx.user), 'access', 'این اقدام به صلاحیت آمر سیستم محدود است.');
}

function workflowHubSheet_(book, name) {
  const sheet = book.getSheetByName(name);
  check_(sheet, 'setup', 'بخش تکمیلی «' + name + '» هنوز آماده نشده است.');
  return sheet;
}

function workflowHubReady_(book) {
  return Object.keys(WORKFLOW_HUB_SHEETS_).every(function(name) {
    const sheet = book.getSheetByName(name);
    if (!sheet || !sheet.getLastRow()) return false;
    const headers = WORKFLOW_HUB_SHEETS_[name];
    return JSON.stringify(sheet.getRange(1, 1, 1, headers.length).getDisplayValues()[0]) === JSON.stringify(headers);
  });
}

function workflowHubAssertReady_(book) {
  check_(workflowHubReady_(book), 'setup', 'بخش‌های تکمیلی هنوز آماده نشده‌اند. ابتدا «آماده‌سازی امن» را اجرا کنید.');
}

function workflowHubCell_(value) {
  if (value == null) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  const text = String(value);
  // SpreadsheetApp interprets a leading equals sign as a formula.
  return text.startsWith('=') ? "'" + text : text;
}

function workflowHubRows_(book, name) {
  const sheet = workflowHubSheet_(book, name);
  const headers = WORKFLOW_HUB_SHEETS_[name];
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const values = sheet.getRange(2, 1, last - 1, headers.length).getDisplayValues();
  return values.map(function(row, index) {
    const result = { _row: index + 2 };
    headers.forEach(function(header, column) { result[header] = row[column]; });
    return result;
  }).filter(row => headers.some(header => row[header] != null && row[header] !== ''));
}

function workflowHubAppend_(book, name, values) {
  const sheet = workflowHubSheet_(book, name);
  const headers = WORKFLOW_HUB_SHEETS_[name];
  const row = headers.map(function(header) { return workflowHubCell_(values[header]); });
  sheet.getRange(sheet.getLastRow() + 1, 1, 1, headers.length).setValues([row]);
  return Object.assign({ _row: sheet.getLastRow() }, values);
}

function workflowHubFind_(book, name, column, value) {
  const wanted = String(value || '');
  return workflowHubRows_(book, name).find(function(row) { return String(row[column] || '') === wanted; }) || null;
}

function workflowHubUpdate_(book, name, column, value, patch) {
  const current = workflowHubFind_(book, name, column, value);
  check_(current, 'missing', 'ثبت مورد نظر پیدا نشد.');
  const headers = WORKFLOW_HUB_SHEETS_[name];
  const next = Object.assign({}, current, patch || {});
  const values = headers.map(function(header) { return workflowHubCell_(next[header]); });
  workflowHubSheet_(book, name).getRange(current._row, 1, 1, headers.length).setValues([values]);
  return Object.assign({ _row: current._row }, next);
}

function workflowHubNextId_(book, name, column, prefix, today) {
  const solarYear = String(solar_(today || time_().today)).slice(0, 4);
  const root = prefix + '-' + solarYear + '-';
  let highest = 0;
  workflowHubRows_(book, name).forEach(function(row) {
    const value = String(row[column] || '');
    if (value.indexOf(root) !== 0) return;
    const n = Number(value.slice(root.length));
    if (Number.isFinite(n)) highest = Math.max(highest, n);
  });
  return root + String(highest + 1).padStart(4, '0');
}

function workflowHubAudit_(book, ctx, action, type, id, details) {
  if (!workflowHubReady_(book)) return;
  workflowHubAppend_(book, 'System_Audit_Log', {
    Audit_ID: uuid_('HUBAUD'), Timestamp: ctx.now.now, Actor: ctx.user.id, Action: action,
    Record_Type: type, Record_ID: id, Details_JSON: JSON.stringify(details || {})
  });
}

function workflowHubSettings_(book) {
  const values = {};
  if (!book.getSheetByName('System_Settings')) return values;
  workflowHubRows_(book, 'System_Settings').forEach(function(row) { values[row.Setting_Key] = row.Setting_Value; });
  return values;
}

function workflowHubSetSetting_(book, key, value, ctx) {
  const current = workflowHubFind_(book, 'System_Settings', 'Setting_Key', key);
  const patch = { Setting_Key: key, Setting_Value: workflowHubCell_(value), Updated_At: ctx.now.now, Updated_By: ctx.user.id };
  return current ? workflowHubUpdate_(book, 'System_Settings', 'Setting_Key', key, patch) : workflowHubAppend_(book, 'System_Settings', patch);
}

function workflowHubSeed_(book) {
  const now = time_();
  const noRows = function(name) { return workflowHubRows_(book, name).length === 0; };
  if (noRows('System_Settings')) {
    [
      ['Municipality_Title', 'شاروالی شهر مزارشریف'], ['Directorate_Title', 'آمریت نظارت و ارزیابی'],
      ['Deadline_Warning_Days', '2'], ['Discrepancy_Threshold_Percent', '10'],
      ['Public_Portal_Enabled', 'FALSE'], ['Public_Portal_Notice', 'سامانۀ ثبت مردمی فعلاً فعال نیست.']
    ].forEach(function(pair) { workflowHubAppend_(book, 'System_Settings', { Setting_Key: pair[0], Setting_Value: pair[1], Updated_At: now.now, Updated_By: 'SYSTEM' }); });
  }
  if (noRows('Master_Lists')) {
    for (let n = 1; n <= 12; n++) workflowHubAppend_(book, 'Master_Lists', { List_ID: 'NAHIA-' + n, List_Category: 'NAHIAS', Item_Value: 'ناحیه ' + n, Sort_Order: n, Is_Active: 'TRUE' });
    ['تنظیف و انتقال زباله','غصب پیاده‌رو و بی‌نظمی','برخورد مامورین','وضعیت سرک و جویچه‌ها','ساخت‌وساز خودسر','سایر موارد'].forEach(function(name, index) {
      workflowHubAppend_(book, 'Master_Lists', { List_ID: 'SVC-' + (index + 1), List_Category: 'SERVICE_AREAS', Item_Value: name, Sort_Order: index + 1, Is_Active: 'TRUE' });
    });
  }
  if (noRows('Checklist_Questions_Bank')) {
    Object.keys(WORKFLOW_HUB_FORM_TYPES_).forEach(function(type) {
      ['اسناد و شواهد مرتبط بررسی شد.','مطابقت اجرا با پلان، جواز یا معیار بررسی شد.','مشاهدات و نواقص به صورت روشن ثبت شد.','مسئول و مهلت اقدام بعدی مشخص شد.'].forEach(function(question, index) {
        workflowHubAppend_(book, 'Checklist_Questions_Bank', { Question_ID: 'Q-' + type + '-' + (index + 1), Form_Category: type,
          Question_Order: index + 1, Question_Text: question, Max_Score: 5, Is_Active: 'TRUE' });
      });
    });
  }
}

/** One-time, manager-only, additive schema setup. Existing core tabs and rows are never changed. */
function workflowHubSetupSchema() {
  return locked_(function() {
    const ctx = workflowHubContext_();
    workflowHubManager_(ctx);
    const book = SpreadsheetApp.openById(ctx.config.book);
    const properties = props_();
    let backupId = properties.getProperty('MZ_WORKFLOW_HUB_BACKUP') || '';
    if (!backupId) {
      check_(ctx.config.backups, 'setup', 'پوشۀ پشتیبان سیستم مشخص نیست.');
      backupId = DriveApp.getFileById(ctx.config.book).makeCopy('Mazar M&E — before workflow hub — ' + ctx.now.now,
        DriveApp.getFolderById(ctx.config.backups)).getId();
      properties.setProperty('MZ_WORKFLOW_HUB_BACKUP', backupId);
    }
    Object.keys(WORKFLOW_HUB_SHEETS_).forEach(function(name) {
      const headers = WORKFLOW_HUB_SHEETS_[name];
      const sheet = book.getSheetByName(name) || book.insertSheet(name);
      if (sheet.getLastRow()) {
        check_(JSON.stringify(sheet.getRange(1, 1, 1, headers.length).getDisplayValues()[0]) === JSON.stringify(headers),
          'setup', 'ساختار شیت «' + name + '» با نسخۀ تکمیلی یکسان نیست؛ هیچ معلوماتی تغییر نکرد.');
      } else {
        sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#dcefee');
      }
      sheet.setFrozenRows(1);
      sheet.setRightToLeft(true);
      sheet.autoResizeColumns(1, Math.min(headers.length, 12));
    });
    workflowHubSeed_(book);
    workflowHubAudit_(book, ctx, 'setupSchema', 'system', 'WORKFLOW_HUB', { backupId: backupId });
    SpreadsheetApp.flush();
    return { ok: true, backupId: backupId, sheets: Object.keys(WORKFLOW_HUB_SHEETS_) };
  });
}

/** Compatibility name for a manual Apps Script run, without changing the core database schema. */
function setupWorkflowHub() { return workflowHubSetupSchema(); }

function workflowHubActiveList_(book, category) {
  if (!book.getSheetByName('Master_Lists')) return [];
  return workflowHubRows_(book, 'Master_Lists').filter(function(row) {
    return row.List_Category === category && String(row.Is_Active).toUpperCase() !== 'FALSE';
  }).sort(function(a, b) { return Number(a.Sort_Order || 0) - Number(b.Sort_Order || 0); });
}

function workflowHubQuestions_(book) {
  if (!book.getSheetByName('Checklist_Questions_Bank')) return [];
  return workflowHubRows_(book, 'Checklist_Questions_Bank').filter(function(row) {
    return String(row.Is_Active).toUpperCase() !== 'FALSE';
  }).sort(function(a, b) {
    return String(a.Form_Category).localeCompare(String(b.Form_Category)) || Number(a.Question_Order || 0) - Number(b.Question_Order || 0);
  });
}

function workflowHubSafeInternalUrl_(suffix) {
  const base = ScriptApp.getService().getUrl();
  check_(base, 'setup', 'این پیوند فقط از نسخۀ منتشرشدۀ وب‌اپ ساخته می‌شود.');
  return base + (base.indexOf('?') >= 0 ? '&' : '?') + suffix;
}

function workflowHubInstructionTask_(ctx, decisionId) {
  const loaded = readDb_(ctx.config.book);
  const task = (loaded.db.tasks || []).find(function(row) { return row.sourceKind === 'decisions' && row.sourceId === decisionId; });
  return task || null;
}

function workflowHubBootstrap() {
  const ctx = workflowHubContext_();
  const book = SpreadsheetApp.openById(ctx.config.book);
  const ready = workflowHubReady_(book);
  const units = (ctx.db.units || []).filter(function(row) { return row.active !== 'no'; }).map(function(row) { return { id: row.id, name: row.name, type: row.type || '' }; });
  const owners = (ctx.db.users || []).filter(function(row) { return row.active === 'yes' && row.role !== 'leadership' && (isManager_(ctx.user)||row.unit===ctx.user.unit||row.id===ctx.user.id); }).map(function(row) { return { id: row.id, name: row.name, unit: row.unit || '' }; });
  const projects = (ctx.db.projects || []).filter(function(row) { return readable_(ctx.db, ctx.user, 'projects', row) && row.state !== 'draft'; })
    .slice(0, 250).map(function(row) { return { id: row.id, name: row.name, unit: row.unit || '', serial: row.snapshot?.registry?.serial || '' }; });
  const base = {
    webAppUrl: ScriptApp.getService().getUrl() || '',
    user: { id: ctx.user.id, name: ctx.user.name, role: ctx.user.role, manager: isManager_(ctx.user), readOnly: ctx.user.role === 'leadership' },
    ready: ready, backupHint: 'آماده‌سازی فقط شیت‌های تکمیلی را اضافه می‌کند و پیش از آن از دیتابیس تست یک نسخهٔ پشتیبان می‌گیرد.',
    types: WORKFLOW_HUB_AUTHORITY_TYPES_, formTypes: WORKFLOW_HUB_FORM_TYPES_, units: units, owners: owners, projects: projects
  };
  if (!ready) return base;
  const publicEnabled = String(workflowHubSettings_(book).Public_Portal_Enabled || 'FALSE').toUpperCase() === 'TRUE';
  const forms = workflowHubRows_(book, 'Inspection_Forms_Master').filter(form => ctx.user.role !== 'leadership' && workflowHubCanCompleteForm_(ctx,form)).sort(function(a, b) { return String(b.Created_At).localeCompare(String(a.Created_At)); }).slice(0, 80);
  const authorities = workflowHubRows_(book, 'Authority_Register').filter(r=>workflowHubAuthorityReadable_(ctx,r,book)).sort(function(a, b) { return String(b.Created_At).localeCompare(String(a.Created_At)); }).slice(0, 80);
  const feedback = isManager_(ctx.user) ? workflowHubRows_(book, 'Citizen_Feedback').sort(function(a, b) { return String(b.Timestamp).localeCompare(String(a.Timestamp)); }).slice(0, 80) : [];
  return Object.assign(base, {
    publicEnabled: publicEnabled, inspectionFields: WORKFLOW_HUB_INSPECTION_FIELDS_,
    lists: { nahias: workflowHubActiveList_(book, 'NAHIAS'), services: workflowHubActiveList_(book, 'SERVICE_AREAS') },
    questions: workflowHubQuestions_(book), forms: forms, authorities: authorities, feedback: feedback
  });
}

function workflowHubCreateAuthorityBundle(input) {
  return locked_(function() {
    const ctx = workflowHubContext_();
    workflowHubManager_(ctx);
    const book = SpreadsheetApp.openById(ctx.config.book);
    workflowHubAssertReady_(book);
    const payload = input || {};
    const type = workflowHubText_(payload.type, 20);
    const source = WORKFLOW_HUB_AUTHORITY_TYPES_[type];
    check_(source, 'input', 'نوع مرجع معتبر نیست.');
    const master = payload.master || {};
    const items = Array.isArray(payload.items) ? payload.items : [];
    const officialNumber = workflowHubText_(master.officialNumber, 100);
    const issueDate = workflowHubText_(master.issueDate, 20);
    const unit = workflowHubText_(master.unit, 100);
    const subject = workflowHubText_(master.subject, 300);
    check_(officialNumber && issueDate && unit && subject, 'required', 'شماره رسمی، تاریخ، اداره مسئول و موضوع لازم است.');
    check_(items.length && items.length <= 40, 'required', 'حداقل یک و حداکثر چهل فقره را وارد کنید.');
    const preparedItems = items.map(function(item) {
      const prepared = {
        clause: workflowHubText_(item.clauseNo, 40), name: workflowHubText_(item.subject, 300),
        responsible: workflowHubText_(item.unit, 100), deadline: workflowHubText_(item.deadline, 20),
        owner: workflowHubText_(item.owner, 80) || ctx.user.id,
        priority: workflowHubText_(item.priority, 20) || (type === 'amir' ? 'urgent' : 'high'),
        details: workflowHubText_(item.details, 4000)
      };
      check_(prepared.clause && prepared.name && prepared.responsible && prepared.deadline, 'required', 'شماره فقره، موضوع، مسئول و مهلت هر فقره لازم است.');
      check_(prepared.deadline >= issueDate, 'date', 'مهلت هر فقره باید در تاریخ صدور یا پس از آن باشد.');
      return prepared;
    });
    check_(new Set(preparedItems.map(function(item) { return item.clause; })).size === preparedItems.length, 'duplicate', 'شماره فقره در یک مرجع نباید تکراری باشد.');
    const authorityId = workflowHubNextId_(book, 'Authority_Register', 'Authority_ID', source.prefix, ctx.now.today);
    const changes=[], requests=[], env=mzStaffEnvironment_(ctx,changes);
    const hash=digest_(canonical_(payload));
    const prior=workflowHubRows_(book,'Authority_Register').find(r=>r.Source_Type===type && r.Official_Number===officialNumber && r.Issue_Date===issueDate && r.Responsible_Unit===unit && r.Issuer===workflowHubText_(master.issuer,180));
    if(prior){
      const parent=getRow_(ctx.db,'letters',prior.Letter_Record_ID);
      check_(parent?.snapshot?.authorityHash===hash,'conflict','مرجع با همین مشخصات قبلاً ثبت شده است.');
      const instructions=workflowHubRows_(book,'Authority_Instructions').filter(r=>r.Authority_ID===prior.Authority_ID).map(r=>({id:r.Instruction_ID,clauseNo:r.Clause_No,decisionId:r.Decision_Record_ID,decisionSerial:r.Decision_Serial,taskId:r.Task_Record_ID}));
      return {authorityId:prior.Authority_ID,letter:{id:parent.id,serial:prior.Letter_Serial},instructions,replayed:true};
    }
    const parent = mutation_(env,ctx.db,ctx.user, {
      action: 'save', kind: 'letters', nonce: 'HUB' + Utilities.getUuid().replace(/-/g, ''),
      data: {
        direction: 'incoming', number: officialNumber, issue: issueDate,
        date: workflowHubText_(master.receivedDate, 20) || issueDate, unit: unit,
        other: workflowHubText_(master.issuer, 180), subject: subject,
        details: workflowHubText_(master.details, 4000), owner: workflowHubText_(master.owner, 80) || ctx.user.id,
        due: workflowHubText_(master.due, 20), priority: type === 'amir' ? 'urgent' : 'high', needsAction: 'no'
      }, files: Array.isArray(master.files) ? master.files : []
    }).row;
    const saved=getRow_(ctx.db,'letters',parent.id);
    saved.snapshot={...saved.snapshot,authorityHash:hash};
    const created = [];
    preparedItems.forEach(function(item, index) {
      const clause = item.clause;
      const name = item.name;
      const responsible = item.responsible;
      const deadline = item.deadline;
      const instructionId = authorityId + '-' + String(index + 1).padStart(2, '0');
      const duplicate = workflowHubRows_(book, 'Authority_Instructions').some(function(row) {
        return row.Authority_ID === authorityId && row.Clause_No === clause;
      });
      check_(!duplicate, 'duplicate', 'شماره فقره در یک مرجع نباید تکراری باشد.');
      const decision = mutation_(env,ctx.db,ctx.user, {
        action: 'save', kind: 'decisions', nonce: 'HBI' + index + Utilities.getUuid().replace(/-/g, ''),
        data: {
          meeting: '', name: name, unit: responsible, owner: item.owner,
          due: deadline, priority: item.priority, details: item.details || name, kabulRef: officialNumber,
          kabulIssuer: workflowHubText_(master.issuer, 180) || source.label, kabulDate: issueDate
        }, files: []
      }).row;
      const task = ctx.db.tasks.find(r=>r.sourceKind==='decisions' && r.sourceId===decision.id);
      workflowHubFormWrite_(book, requests, 'Authority_Instructions', [{
        Instruction_ID: instructionId, Authority_ID: authorityId, Clause_No: clause, Subject: name,
        Details: item.details, Responsible_Unit: responsible, Owner: item.owner, Deadline: deadline, Status: 'در انتظار اجرا',
        Decision_Record_ID: decision.id, Decision_Serial: decision.serial || '', Task_Record_ID: task ? task.id : '',
        Reply_Reference: '', Missing_Documents: '', Corrective_Action: '', Evidence_Note: '', Manager_Closure_Note: '',
        Created_At: ctx.now.now, Created_By: ctx.user.id, Updated_At: ctx.now.now, Updated_By: ctx.user.id
      }]);
      created.push({ id: instructionId, clauseNo: clause, decisionId: decision.id, decisionSerial: decision.serial || '', taskId: task ? task.id : '' });
    });
    workflowHubFormWrite_(book, requests, 'Authority_Register', [{
      Authority_ID: authorityId, Source_Type: type, Official_Number: officialNumber, Issue_Date: issueDate,
      Received_Date: workflowHubText_(master.receivedDate, 20) || issueDate, Issuer: workflowHubText_(master.issuer, 180),
      Signer: workflowHubText_(master.signer, 180), Subject: subject, Details: workflowHubText_(master.details, 4000),
      Responsible_Unit: unit, Owner: workflowHubText_(master.owner, 80) || ctx.user.id, Letter_Record_ID: parent.id,
      Letter_Serial: parent.serial || '', Status: 'در حال پیگیری', Created_At: ctx.now.now, Created_By: ctx.user.id,
      Updated_At: ctx.now.now, Updated_By: ctx.user.id
    }]);
    mzStaffAudit_(ctx, requests, 'createAuthorityBundle', 'Authority_Register', authorityId, { type: type, instructions: created.length, parent: parent.id });
    Sheets.Spreadsheets.batchUpdate({requests:batchRequests_(ctx.config,ctx.indexes,changes).concat(requests)},ctx.config.book);
    return { authorityId: authorityId, letter: { id: parent.id, serial: parent.serial || '' }, instructions: created };
  });
}

function workflowHubAuthorityDossier(authorityId) {
  const ctx = workflowHubContext_();
  const book = SpreadsheetApp.openById(ctx.config.book);
  workflowHubAssertReady_(book);
  const authority = workflowHubFind_(book, 'Authority_Register', 'Authority_ID', workflowHubText_(authorityId, 100));
  check_(workflowHubAuthorityReadable_(ctx,authority,book), 'missing', 'مرجع مورد نظر پیدا نشد.');
  const instructions = workflowHubRows_(book, 'Authority_Instructions').filter(function(row) { return row.Authority_ID === authority.Authority_ID && (isManager_(ctx.user) || (authority.Source_Type==='followup'&&!authority.Letter_Record_ID ? !!row.Responsible_Unit&&row.Responsible_Unit===ctx.user.unit : ctx.user.role==='expert'||row.Responsible_Unit===ctx.user.unit)); });
  return { authority: authority, instructions: instructions, canUpdate: isManager_(ctx.user), manager: isManager_(ctx.user) };
}

function workflowHubUpdateAuthorityInstruction(input) {
  return locked_(function() {
    const ctx = workflowHubContext_();
    workflowHubManager_(ctx);
    const book = SpreadsheetApp.openById(ctx.config.book);
    workflowHubAssertReady_(book);
    const data = input || {};
    const id = workflowHubText_(data.instructionId, 120);
    const row = workflowHubFind_(book, 'Authority_Instructions', 'Instruction_ID', id);
    check_(row, 'missing', 'فقره مورد نظر پیدا نشد.');
    const status = workflowHubText_(data.status, 80) || row.Status;
    check_(['نیازمند تثبیت','در انتظار اجرا','در حال پیگیری','پاسخ دریافت شد','شواهد ارسال شد','ختم تأیید شده','برگشت برای اصلاح'].includes(status), 'input', 'وضعیت معتبر نیست.');
    if (status === 'ختم تأیید شده') { workflowHubManager_(ctx); if(String(row.Instruction_ID).startsWith('MAYOR-FU-')) check_(workflowHubText_(data.managerClosureNote,2000)&&workflowHubText_(data.evidenceNote,2000),'required','شواهد و نتیجه بررسی آمر لازم است.'); }
    const preliminary=String(row.Instruction_ID).startsWith('MAYOR-FU-');
    let assignment={};
    if(preliminary&&data.unit!==undefined){const unit=workflowHubText_(data.unit,100);check_(!unit||(ctx.db.units||[]).some(u=>u.id===unit&&u.active!=='no'),'input','مرجع مسئول معتبر نیست.');assignment.Responsible_Unit=unit;assignment.Deadline=data.deadline?parseDate_(data.deadline):'';}
    const next = workflowHubUpdate_(book, 'Authority_Instructions', 'Instruction_ID', id, {
      ...assignment,
      Status: status, Reply_Reference: workflowHubText_(data.replyReference, 160),
      Missing_Documents: workflowHubText_(data.missingDocuments, 2000), Corrective_Action: workflowHubText_(data.correctiveAction, 2000),
      Evidence_Note: workflowHubText_(data.evidenceNote, 2000),
      Manager_Closure_Note: status === 'ختم تأیید شده' ? workflowHubText_(data.managerClosureNote, 2000) : row.Manager_Closure_Note,
      Updated_At: ctx.now.now, Updated_By: ctx.user.id
    });
    workflowHubAudit_(book, ctx, 'updateInstruction', 'Authority_Instructions', id, { status: status });
    return next;
  });
}

const WORKFLOW_HUB_INSPECTION_FIELDS_ = [
  ['standard', 'معیار', 1000],
  ['finding', 'یافته', 1800],
  ['evidence', 'شواهد', 1000],
  ['cause', 'علت', 600],
  ['impact', 'تأثیر', 600],
  ['response', 'توضیحات مسئول', 1000],
  ['importance', 'اهمیت', 20],
  ['recommendation', 'پیشنهاد اصلاحی', 1800],
  ['implementer', 'مسئول تطبیق', 160],
  ['due', 'مهلت', 20],
  ['status', 'وضعیت', 20],
];

function workflowHubFormTemplate_(form) {
  try {
    const saved = JSON.parse(form.Questions_JSON || '[]');
    if (Array.isArray(saved)) return { questions: saved };
    if (saved.version === 1 && Array.isArray(saved.questions)) return saved;
  } catch (_) {}
  fail_('setup', 'قالب ثبت‌شدۀ فورم قابل خواندن نیست.');
}

function workflowHubFormSerial_(value) {
  return ascii_(String(value || '')).trim().toUpperCase();
}

function workflowHubCanCompleteForm_(ctx, form) {
  if (isManager_(ctx.user)) return true;
  if (String(form.Assigned_To || '') === ctx.user.id) return true;
  return !!ctx.user.unit && String(form.Responsible_Unit || '') === String(ctx.user.unit);
}

// The form register, audit and canonical records share the same Sheets transaction.
function workflowHubFormWrite_(book, requests, name, rows, start) {
  if (!rows.length) return;
  workflowHubSheetWrite_(requests,workflowHubSheet_(book,name),WORKFLOW_HUB_SHEETS_[name],rows,start);
}

function workflowHubSheetWrite_(requests, sheet, headers, rows, start) {
  if (!rows.length) return;
  const sheetId = sheet.getSheetId();
  const contents = rows.map(row => ({ values: headers.map(key => {
    const value = row[key];
    if (value == null || value === '') return {};
    return { userEnteredValue: typeof value === 'number' ? { numberValue: value } : { stringValue: String(value) } };
  }) }));
  if (start == null) requests.push({ appendCells: { sheetId, rows: contents, fields: 'userEnteredValue' } });
  else requests.push({ updateCells: { start: { sheetId, rowIndex: start, columnIndex: 0 }, rows: contents, fields: 'userEnteredValue' } });
}

function workflowHubCreateFieldForm(input) {
  return locked_(function() {
    const ctx = workflowHubContext_();
    workflowHubStaff_(ctx);
    const book = SpreadsheetApp.openById(ctx.config.book);
    workflowHubAssertReady_(book);
    const data = input || {};
    const category = workflowHubText_(data.category, 40);
    check_(WORKFLOW_HUB_FORM_TYPES_[category], 'input', 'نوع فورم ساحوی معتبر نیست.');
    const target = workflowHubText_(data.target, 300);
    const unit = workflowHubText_(data.unit, 100);
    const scheduled = data.scheduledDate ? parseDate_(data.scheduledDate) : '';
    const reference = workflowHubText_(data.reference, 250);
    const location = workflowHubText_(data.location, 300);
    const purpose = workflowHubText_(data.purpose, 1000);
    check_(target && unit && scheduled && location && purpose, 'required', 'موضوع، ادارۀ مسئول، تاریخ، محل و هدف بازدید لازم است.');
    check_(target.length <= 220 && location.length <= 220 && purpose.length <= 220,
      'size', 'موضوع، محل و هدف هرکدام حداکثر 220 حرف باشند.');
    const projectId = workflowHubText_(data.projectId, 100);
    const districtId = workflowHubText_(data.districtId, 100);
    const assignedTo = workflowHubText_(data.assignedTo, 100) || ctx.user.id;
    check_(writable_(ctx.db, ctx.user, 'inspections', null) && getRow_(ctx.db, 'units', unit),
      'access', 'ادارۀ مسئول یا صلاحیت ثبت بازدید معتبر نیست.');
    check_(!districtId || getRow_(ctx.db, 'units', districtId)?.type === 'district',
      'input', 'ناحیۀ مرتبط معتبر نیست.');
    const project = projectId && getRow_(ctx.db, 'projects', projectId);
    check_(!projectId || (readable_(ctx.db, ctx.user, 'projects', project) && project.state !== 'draft' &&
      project.unit === unit && (!districtId || !projectDistrictIds_(project).length || projectDistrictIds_(project).includes(districtId))),
      'input', 'پروژه، اداره و ناحیۀ مرتبط باید همخوان باشند.');
    const assignee = getRow_(ctx.db, 'users', assignedTo);
    check_(assignee?.active === 'yes' && (isManager_(ctx.user) || assignedTo === ctx.user.id),
      'access', 'مسئول بازدید معتبر نیست.');
    const requestId = workflowHubText_(data.requestId, 90);
    check_(!requestId || /^[A-Za-z0-9_-]{16,90}$/.test(requestId), 'input', 'شناسه درخواست معتبر نیست.');
    const ids = data.questionIds;
    check_(ids === undefined || (Array.isArray(ids) && ids.every(id => typeof id === 'string') &&
      new Set(ids).size === ids.length), 'input', 'انتخاب سوالات معتبر نیست.');
    const requestHash = requestId ? digest_(JSON.stringify(
      [category, target, unit, scheduled, reference, location, purpose, projectId, districtId, assignedTo].concat(ids === undefined ? [] : [ids]))) : '';
    if (requestId) {
      const previous = workflowHubRows_(book, 'Inspection_Forms_Master').find(row =>
        row.Created_By === ctx.user.id && row.Questions_JSON.includes(requestId) &&
        workflowHubFormTemplate_(row).requestId === requestId);
      if (previous) {
        const saved = workflowHubFormTemplate_(previous);
        check_(saved.requestHash === requestHash, 'conflict', 'درخواست ثبت‌شده تغییر کرده است. فورم را از فهرست باز کنید.');
        return { serial: previous.Form_Serial, targetUrl: previous.QR_Target, qr: fieldFormQr_(previous.QR_Target),
          questions: saved.questions, form: previous, inspectionFields: WORKFLOW_HUB_INSPECTION_FIELDS_, reference: saved.reference };
      }
    }
    const questions = workflowHubQuestions_(book).filter(function(row) { return row.Form_Category === category && (ids === undefined || ids.includes(row.Question_ID)); }).map(function(row) {
      return { id: row.Question_ID, text: row.Question_Text, max: Math.max(1, Number(row.Max_Score) || 5) };
    });
    check_(ids === undefined ? questions.length : questions.length === ids.length, 'input', 'سوال انتخاب‌شده برای این نوع بازدید فعال نیست.');
    const serial = workflowHubNextId_(book, 'Inspection_Forms_Master', 'Form_Serial', 'FRM', ctx.now.today);
    const targetUrl = workflowHubSafeInternalUrl_('workflow=1&checklist=' + encodeURIComponent(serial));
    const form = {
      Form_Serial: serial, Form_Category: category, Target_Entity: target, Responsible_Unit: unit,
      Project_Record_ID: projectId, District_Unit_ID: districtId,
      Assigned_To: assignedTo, Scheduled_Date: scheduled, Location: location,
      Purpose: purpose, Questions_JSON: JSON.stringify({ version: 1, reference, questions, requestId, requestHash }), Status: 'چاپ شده', QR_Target: targetUrl,
      Inspection_Record_ID: '', Inspection_Serial: '', Created_At: ctx.now.now, Created_By: ctx.user.id, Completed_At: '', Completed_By: ''
    };
    const qr = fieldFormQr_(targetUrl);
    const requests = [];
    workflowHubFormWrite_(book, requests, 'Inspection_Forms_Master', [form]);
    workflowHubFormWrite_(book, requests, 'System_Audit_Log', [{
      Audit_ID: uuid_('HUBAUD'), Timestamp: ctx.now.now, Actor: ctx.user.id,
      Action: 'createPrintableForm', Record_Type: 'Inspection_Forms_Master', Record_ID: serial,
      Details_JSON: JSON.stringify({ category, target })
    }]);
    Sheets.Spreadsheets.batchUpdate({ requests }, ctx.config.book);
    return { serial: serial, targetUrl: targetUrl, qr: qr, questions: questions,
      form: form, inspectionFields: WORKFLOW_HUB_INSPECTION_FIELDS_, reference: reference };
  });
}

function workflowHubChecklistDossier(serial) {
  const ctx = workflowHubContext_();
  const book = SpreadsheetApp.openById(ctx.config.book);
  workflowHubAssertReady_(book);
  const form = workflowHubFind_(book, 'Inspection_Forms_Master', 'Form_Serial', workflowHubFormSerial_(serial));
  check_(form, 'missing', 'فورم ساحوی با این شماره پیدا نشد.');
  check_(ctx.user.role !== 'leadership' && workflowHubCanCompleteForm_(ctx, form), 'access', 'این فورم در حوزۀ کاری شما نیست.');
  const template = workflowHubFormTemplate_(form);
  const answers = workflowHubRows_(book, 'Inspection_Answers').filter(row => row.Form_Serial === form.Form_Serial);
  const inspectionFields = template.version ? WORKFLOW_HUB_INSPECTION_FIELDS_ : [];
  const details = Object.fromEntries(answers.filter(row => row.Question_ID.startsWith('inspection:'))
    .map(row => [row.Question_ID.slice('inspection:'.length), row.Answer_Text]));
  return { form: form, questions: template.questions, answers: answers.filter(row => !row.Question_ID.startsWith('inspection:')),
    qr: fieldFormQr_(form.QR_Target), inspectionFields: inspectionFields, reference: template.reference || '', details: details,
    canComplete: ctx.user.role !== 'leadership' && workflowHubCanCompleteForm_(ctx, form) && form.Status === 'چاپ شده' };
}

function workflowHubInspectionDetails_(data) {
  const details = Object.fromEntries(WORKFLOW_HUB_INSPECTION_FIELDS_.map(([key, , limit]) =>
    [key, workflowHubText_(data.details?.[key], limit)]));
  check_(details.standard && details.finding, 'required', 'معیار و یافتۀ بازدید را بنویسید.');
  details.importance = details.importance || 'متوسط';
  check_(['پایین','متوسط','بلند','عاجل'].includes(details.importance), 'input', 'درجۀ اهمیت معتبر نیست.');
  details.status = 'باز';
  details.date = data.visitDate ? parseDate_(data.visitDate) : '';
  check_(details.date, 'required', 'تاریخ واقعی بازدید لازم است.');
  if (details.due) details.due = parseDate_(details.due);
  if (details.recommendation || details.implementer || details.due) {
    check_(details.recommendation && details.implementer && details.due,
      'required', 'پیشنهاد اصلاحی، مسئول تطبیق و مهلت را با هم درج کنید.');
    check_(details.due >= details.date, 'date', 'مهلت پیش از تاریخ بازدید تعیین شده است.');
  }
  return details;
}

function workflowHubSubmitFieldForm(input) {
  return locked_(function() {
    const ctx = workflowHubContext_();
    workflowHubStaff_(ctx);
    const book = SpreadsheetApp.openById(ctx.config.book);
    workflowHubAssertReady_(book);
    const data = input || {};
    const serial = workflowHubFormSerial_(data.serial);
    const form = workflowHubFind_(book, 'Inspection_Forms_Master', 'Form_Serial', serial);
    check_(form, 'missing', 'فورم ساحوی پیدا نشد.');
    check_(workflowHubCanCompleteForm_(ctx, form), 'access', 'این فورم در حوزۀ کاری شما نیست.');
    if (form.Inspection_Record_ID) {
      return { serial: serial, inspection: { id: form.Inspection_Record_ID, serial: form.Inspection_Serial }, replayed: true };
    }
    check_(form.Status === 'چاپ شده', 'state', 'این فورم قبلاً تکمیل یا لغو شده است.');
    const template = workflowHubFormTemplate_(form);
    check_(!template.staff,'input','این فورم را از بخش ثبت معلومات باز کنید.');
    const details = template.version ? workflowHubInspectionDetails_(data) : null;
    check_(!details?.recommendation || writable_(ctx.db, ctx.user, 'findings', null),
      'access', 'صلاحیت ثبت یافتۀ مرتبط را ندارید.');
    const submitted = Array.isArray(data.answers) ? data.answers : [];
    const byId = new Map(submitted.map(answer => [String(answer.questionId || ''), answer]));
    check_(byId.size === submitted.length && submitted.every(answer => template.questions.some(q => q.id === answer.questionId)),
      'input', 'پاسخ سوال نامعتبر یا تکراری است.');
    const answers = template.questions.flatMap(function(question) {
      const answer = byId.get(question.id);
      if (details && !answer) return [];
      check_(answer && answer.score != null && String(answer.score).trim() !== '', 'required', 'نمرۀ یکی از سوالات فورم موجود نیست.');
      const score = Number(ascii_(answer.score));
      check_(Number.isFinite(score) && score >= 0 && score <= Number(question.max || 5), 'input', 'نمرۀ سوال معتبر نیست.');
      return [{ question: question, score: score, text: workflowHubText_(answer.text, 2000), evidence: workflowHubText_(answer.evidence, 1200) }];
    });
    const observations = details
      ? WORKFLOW_HUB_INSPECTION_FIELDS_.filter(([key]) => details[key]).map(([key, label]) => label + ' — ' + details[key]).join('\n')
      : workflowHubText_(data.observations, 4000);
    check_(observations, 'required', 'خلاصۀ مشاهدات ساحوی لازم است.');
    const scoreSummary = answers.map(answer => answer.question.text + ' — ' + answer.score + '/' + answer.question.max).join('\n');
    check_(typeof Sheets !== 'undefined', 'setup', 'خدمت Google Sheets برای ثبت یک‌جای فورم فعال نیست.');
    const changes = [];
    const inspectionKey = digest_(ctx.config.book + '/' + serial).slice(0, 32).toUpperCase();
    const inspectionId = 'INSP-' + inspectionKey.replace(/^(........)(....)(....)(....)/, '$1-$2-$3-$4-');
    const env = {
      ...ctx.now, mode: ctx.config.mode, domain: ctx.config.domain, digest: digest_,
      id: tag => tag === 'INSP' ? inspectionId : uuid_(tag),
      commit: rows => changes.push(...rows),
      upload: (kind, id, file) => fileUpload_(ctx.config, ctx.db, kind, id, file, true),
    };
    const inspection = mutation_(env, ctx.db, ctx.user, {
      action: 'save', kind: 'inspections', nonce: 'HBF-' + serial, intent: 'submit',
      data: {
        name: form.Target_Entity, unit: form.Responsible_Unit, project: form.Project_Record_ID,
        district: form.District_Unit_ID, owner: ctx.user.id, purpose: form.Purpose,
        date: details?.date || ctx.now.today, location: form.Location, checklist: (scoreSummary || template.reference || serial).slice(0, 2400),
        observations: observations.slice(0, 2400)
      }, files: Array.isArray(data.files) ? data.files : []
    }).row;
    if (details?.recommendation) {
      const priority = { 'پایین': 'normal', 'متوسط': 'normal', 'بلند': 'high', 'عاجل': 'urgent' }[details.importance];
      mutation_(env, ctx.db, ctx.user, {
        action: 'save', kind: 'findings', nonce: 'HBF-FINDING-' + serial, intent: 'submit',
        data: { inspection: inspection.id, project: form.Project_Record_ID, unit: form.Responsible_Unit,
          owner: ctx.user.id, name: form.Target_Entity.slice(0, 100), priority: priority, standard: details.standard,
          observation: details.finding, recommendation: details.recommendation,
          action: details.recommendation + '\nمسئول تطبیق — ' + details.implementer, due: details.due }
      });
    }
    const answerRows = answers.map(answer => ({
      Question_ID: answer.question.id, Question_Text: answer.question.text, Score: answer.score,
      Answer_Text: answer.text, Evidence_Note: answer.evidence
    }));
    if (details) {
      answerRows.push({ Question_ID: 'inspection:date', Question_Text: 'تاریخ', Answer_Text: details.date });
      for (const [key, label] of WORKFLOW_HUB_INSPECTION_FIELDS_) {
        answerRows.push({ Question_ID: 'inspection:' + key, Question_Text: label, Answer_Text: details[key] });
      }
    }
    const requests = batchRequests_(ctx.config, ctx.indexes, changes);
    workflowHubFormWrite_(book, requests, 'Inspection_Answers', answerRows.map(row => ({ ...row,
      Answer_ID: uuid_('ANS'), Form_Serial: serial, Created_At: ctx.now.now, Created_By: ctx.user.id
    })));
    workflowHubFormWrite_(book, requests, 'Inspection_Forms_Master', [{ ...form, Status: 'نتیجه ثبت شد', Inspection_Record_ID: inspection.id,
      Inspection_Serial: inspection.serial || '', Completed_At: ctx.now.now, Completed_By: ctx.user.id }], form._row - 1);
    workflowHubFormWrite_(book, requests, 'System_Audit_Log', [{ Audit_ID: uuid_('HUBAUD'), Timestamp: ctx.now.now, Actor: ctx.user.id,
      Action: 'submitFieldForm', Record_Type: 'Inspection_Forms_Master', Record_ID: serial,
      Details_JSON: JSON.stringify({ inspection: inspection.id, scoreCount: answers.length }) }]);
    Sheets.Spreadsheets.batchUpdate({ requests: requests }, ctx.config.book);
    return { serial: serial, inspection: { id: inspection.id, serial: inspection.serial || '' }, state: inspection.state };
  });
}

function workflowHubCancelPreparedFieldForm(serial) {
  return locked_(function() {
    const ctx = workflowHubContext_();
    workflowHubManager_(ctx);
    const book = SpreadsheetApp.openById(ctx.config.book);
    workflowHubAssertReady_(book);
    const form = workflowHubFind_(book, 'Inspection_Forms_Master', 'Form_Serial', workflowHubText_(serial, 100));
    check_(form, 'missing', 'فورم ساحوی پیدا نشد.');
    check_(form.Status === 'چاپ شده', 'state', 'فقط فورم چاپ‌شده و تکمیل‌نشده قابل لغو است.');
    check_(isManager_(ctx.user) || form.Created_By === ctx.user.id, 'access', 'فقط ایجادکننده یا آمر می‌تواند فورم را لغو کند.');
    const next = workflowHubUpdate_(book, 'Inspection_Forms_Master', 'Form_Serial', form.Form_Serial, { Status: 'لغو شده' });
    workflowHubAudit_(book, ctx, 'cancelPreparedForm', 'Inspection_Forms_Master', form.Form_Serial, {});
    return next;
  });
}

function workflowHubCreateCapa(input) {
  return locked_(function() {
    const ctx = workflowHubContext_();
    workflowHubManager_(ctx);
    const book = SpreadsheetApp.openById(ctx.config.book);
    workflowHubAssertReady_(book);
    const data = input || {};
    const unit = workflowHubText_(data.unit, 100);
    const description = workflowHubText_(data.description, 4000);
    const recommendation = workflowHubText_(data.recommendation, 4000);
    const deadline = workflowHubText_(data.deadline, 20);
    check_(unit && description && recommendation && deadline, 'required', 'اداره مسئول، شرح نقص، توصیه و مهلت لازم است.');
    const capaId = workflowHubNextId_(book, 'Corrective_Actions_CAPA', 'CAPA_ID', 'CAPA', ctx.now.today);
    const finding = execute_(ctx.config, {
      action: 'save', kind: 'findings', nonce: 'HBC' + Utilities.getUuid().replace(/-/g, ''), intent: 'submit',
      data: {
        project: workflowHubText_(data.projectId, 100), inspection: workflowHubText_(data.inspectionId, 100),
        name: workflowHubText_(data.name, 300) || ('توصیۀ اصلاحی ' + capaId), unit: unit,
        owner: workflowHubText_(data.owner, 100) || ctx.user.id, priority: workflowHubText_(data.priority, 20) || 'high',
        standard: workflowHubText_(data.standard, 1000) || 'معیار یا الزام ثبت‌شده در نظارت', observation: description,
        recommendation: recommendation, action: workflowHubText_(data.action, 4000) || recommendation, due: deadline, outcome: ''
      }, files: Array.isArray(data.files) ? data.files : []
    }).row;
    workflowHubAppend_(book, 'Corrective_Actions_CAPA', {
      CAPA_ID: capaId, Source_Type: workflowHubText_(data.sourceType, 60) || 'ثبت داخلی', Source_Reference: workflowHubText_(data.sourceReference, 120),
      Responsible_Unit: unit, Shortcoming_Description: description, Corrective_Recommendation: recommendation,
      Correction_Deadline: deadline, FollowUp_Status: 'در انتظار اصلاح', FollowUp_Date: '', Proof_Note: '',
      Finding_Record_ID: finding.id, Finding_Serial: finding.serial || '', Manager_Closure_Note: '',
      Created_At: ctx.now.now, Created_By: ctx.user.id, Updated_At: ctx.now.now, Updated_By: ctx.user.id
    });
    const feedbackId = workflowHubText_(data.feedbackId, 100);
    if (feedbackId) workflowHubUpdate_(book, 'Citizen_Feedback', 'Feedback_ID', feedbackId, { Status: 'تبدیل به توصیه اصلاحی', Linked_CAPA_ID: capaId, Updated_At: ctx.now.now });
    workflowHubAudit_(book, ctx, 'createCAPA', 'Corrective_Actions_CAPA', capaId, { finding: finding.id, feedback: feedbackId });
    return { capaId: capaId, finding: { id: finding.id, serial: finding.serial || '' } };
  });
}

function workflowHubUpdateCapa(input) {
  return locked_(function() {
    const ctx = workflowHubContext_();
    workflowHubManager_(ctx);
    const book = SpreadsheetApp.openById(ctx.config.book);
    workflowHubAssertReady_(book);
    const data = input || {};
    const id = workflowHubText_(data.capaId, 100);
    const current = workflowHubFind_(book, 'Corrective_Actions_CAPA', 'CAPA_ID', id);
    check_(current, 'missing', 'توصیۀ اصلاحی پیدا نشد.');
    const status = workflowHubText_(data.status, 100) || current.FollowUp_Status;
    check_(['در انتظار اصلاح','در حال بررسی','اصلاح شده و در انتظار تأیید','اصلاح شده و تایید شد','عدم تمکین / ارجاع به مقام'].includes(status), 'input', 'وضعیت توصیه اصلاحی معتبر نیست.');
    if (['اصلاح شده و تایید شد','عدم تمکین / ارجاع به مقام'].includes(status)) workflowHubManager_(ctx);
    const next = workflowHubUpdate_(book, 'Corrective_Actions_CAPA', 'CAPA_ID', id, {
      FollowUp_Status: status, FollowUp_Date: workflowHubText_(data.followUpDate, 20), Proof_Note: workflowHubText_(data.proofNote, 2000),
      Manager_Closure_Note: ['اصلاح شده و تایید شد','عدم تمکین / ارجاع به مقام'].includes(status) ? workflowHubText_(data.closureNote, 2000) : current.Manager_Closure_Note,
      Updated_At: ctx.now.now, Updated_By: ctx.user.id
    });
    workflowHubAudit_(book, ctx, 'updateCAPA', 'Corrective_Actions_CAPA', id, { status: status });
    return next;
  });
}

function workflowHubPublicBook_() {
  const bookId = props_().getProperty('MZ_BOOK');
  check_(bookId, 'setup', 'سامانۀ ثبت مردمی هنوز به دیتابیس وصل نشده است.');
  const book = SpreadsheetApp.openById(bookId);
  workflowHubAssertReady_(book);
  return book;
}

function workflowHubPublicEnabled_(book) {
  return String(workflowHubSettings_(book).Public_Portal_Enabled || 'FALSE').toUpperCase() === 'TRUE';
}

function workflowHubPublicActorKey_() {
  const temporary = typeof Session.getTemporaryActiveUserKey === 'function' ? Session.getTemporaryActiveUserKey() : '';
  return digest_(String(temporary || 'anonymous')).slice(0, 32);
}

function workflowHubPublicPhoto_(ticket, photo) {
  if (!photo || !photo.base64) return '';
  const base64 = String(photo.base64 || '');
  check_(base64.length <= 4.2 * 1024 * 1024, 'file', 'حجم عکس بیش از حد مجاز است.');
  const mime = String(photo.mime || '').toLowerCase();
  check_(['image/jpeg','image/png','image/webp'].includes(mime), 'file', 'فقط عکس JPG، PNG یا WEBP قابل دریافت است.');
  const bytes = Utilities.base64Decode(base64);
  check_(bytes.length <= 3 * 1024 * 1024, 'file', 'حجم عکس نباید از ۳ مگابایت بیشتر باشد.');
  const config = config_();
  check_(config.evidence, 'setup', 'پوشۀ محافظت‌شدۀ شواهد مشخص نیست.');
  const folder = childFolder_(DriveApp.getFolderById(config.evidence), 'Citizen Uploads');
  const name = String(photo.name || 'photo.jpg').replace(/[\\/:*?"<>|]/g, '_').slice(0, 100);
  const file = folder.createFile(Utilities.newBlob(bytes, mime, ticket + '-' + time_().now.replace(/[:.]/g, '-') + '-' + name));
  return file.getId();
}

/** Safe, data-minimised bootstrap for the separate citizen QR page. */
function workflowHubPublicBootstrap(nahia) {
  try {
    const book = workflowHubPublicBook_();
    const enabled = workflowHubPublicEnabled_(book);
    const settings = workflowHubSettings_(book);
    const nahias = workflowHubActiveList_(book, 'NAHIAS').map(function(row) { return { value: row.Item_Value, number: String(row.Item_Value).replace(/\D/g, '') }; });
    const requested = String(nahia || '').replace(/\D/g, '');
    const valid = nahias.some(function(row) { return row.number === requested; });
    const token = Utilities.getUuid();
    if (enabled) CacheService.getScriptCache().put('hub-public-token-' + token, '1', 600);
    return {
      ready: true, enabled: enabled, notice: settings.Public_Portal_Notice || 'سامانۀ ثبت مردمی فعلاً فعال نیست.',
      nahia: valid ? requested : '', nahias: nahias, services: workflowHubActiveList_(book, 'SERVICE_AREAS').map(function(row) { return row.Item_Value; }),
      token: enabled ? token : ''
    };
  } catch (error) {
    return { ready: false, enabled: false, notice: 'سامانۀ ثبت مردمی فعلاً آماده نیست.', nahia: '', nahias: [], services: [], token: '' };
  }
}

/** Public entry point: it can only append a sanitised citizen ticket; it never reads internal data. */
function workflowHubPublicSubmit(input) {
  return locked_(function() {
    const book = workflowHubPublicBook_();
    check_(workflowHubPublicEnabled_(book), 'access', 'سامانۀ ثبت مردمی فعلاً فعال نیست.');
    const data = input || {};
    const token = workflowHubText_(data.token, 100);
    const cache = CacheService.getScriptCache();
    check_(token && cache.get('hub-public-token-' + token) === '1', 'access', 'نشست فورم منقضی شده است؛ صفحه را تازه کنید.');
    check_(!workflowHubText_(data.company, 200), 'input', 'ثبت فورم معتبر نیست.');
    const actorKey = workflowHubPublicActorKey_();
    check_(!cache.get('hub-public-rate-' + actorKey), 'rate', 'لطفاً چند دقیقه بعد دوباره کوشش کنید.');
    const nahia = workflowHubText_(data.nahia, 12).replace(/\D/g, '');
    check_(/^(?:[1-9]|1[0-2])$/.test(nahia), 'input', 'ناحیۀ معتبر را انتخاب کنید.');
    const type = workflowHubText_(data.type, 40);
    check_(['complaint','survey','suggestion'].includes(type), 'input', 'نوع پیام معتبر نیست.');
    const service = workflowHubText_(data.service, 120);
    const allowedServices = workflowHubActiveList_(book, 'SERVICE_AREAS').map(function(row) { return row.Item_Value; });
    check_(allowedServices.includes(service), 'input', 'بخش خدماتی معتبر نیست.');
    const rating = Number(data.rating);
    check_(Number.isInteger(rating) && rating >= 1 && rating <= 5, 'input', 'امتیاز رضایت باید از ۱ تا ۵ باشد.');
    const details = workflowHubText_(data.details, 4000);
    check_(details.length >= 6, 'required', 'شرح پیام را کمی کامل‌تر بنویسید.');
    const now = time_();
    const ticket = workflowHubNextId_(book, 'Citizen_Feedback', 'Feedback_ID', 'CF', now.today);
    const photoId = workflowHubPublicPhoto_(ticket, data.photo);
    workflowHubAppend_(book, 'Citizen_Feedback', {
      Feedback_ID: ticket, Timestamp: now.now, Nahia_Number: nahia,
      Submission_Type: type === 'complaint' ? 'شکایت شهری' : type === 'survey' ? 'ارزیابی خدمات' : 'پیشنهاد',
      Service_Area: service, Satisfaction_Rating: rating, Location_Landmark: workflowHubText_(data.location, 300),
      Details: details, Citizen_Phone: workflowHubText_(data.phone, 40), Photo_File_ID: photoId,
      Status: 'جدید / بررسی نشده', Linked_CAPA_ID: '', Created_At: now.now, Updated_At: now.now
    });
    cache.remove('hub-public-token-' + token);
    cache.put('hub-public-rate-' + actorKey, '1', 120);
    return { ticket: ticket, status: 'ثبت شد' };
  });
}

/** Public tracking deliberately returns only non-sensitive status information. */
function workflowHubPublicTrack(ticket) {
  const book = workflowHubPublicBook_();
  check_(workflowHubPublicEnabled_(book), 'access', 'سامانۀ ثبت مردمی فعلاً فعال نیست.');
  const row = workflowHubFind_(book, 'Citizen_Feedback', 'Feedback_ID', workflowHubText_(ticket, 100).toUpperCase());
  if (!row) return { found: false };
  return { found: true, ticket: row.Feedback_ID, status: row.Status, receivedAt: row.Timestamp, nahia: row.Nahia_Number };
}

function workflowHubSetPublicPortalEnabled(enabled) {
  return locked_(function() {
    const ctx = workflowHubContext_();
    workflowHubManager_(ctx);
    const book = SpreadsheetApp.openById(ctx.config.book);
    workflowHubAssertReady_(book);
    workflowHubSetSetting_(book, 'Public_Portal_Enabled', enabled === true || String(enabled).toUpperCase() === 'TRUE' ? 'TRUE' : 'FALSE', ctx);
    workflowHubAudit_(book, ctx, 'setPublicPortal', 'System_Settings', 'Public_Portal_Enabled', { enabled: enabled === true || String(enabled).toUpperCase() === 'TRUE' });
    return { enabled: workflowHubPublicEnabled_(book), note: 'تنظیم داخلی تغییر کرد؛ دسترسی انتشار وب‌اپ تغییر داده نشد.' };
  });
}

function workflowHubPublicPoster(nahia) {
  const ctx = workflowHubContext_();
  workflowHubStaff_(ctx);
  const book = SpreadsheetApp.openById(ctx.config.book);
  workflowHubAssertReady_(book);
  const number = workflowHubText_(nahia, 12).replace(/\D/g, '');
  check_(/^(?:[1-9]|1[0-2])$/.test(number), 'input', 'ناحیۀ معتبر را انتخاب کنید.');
  const url = workflowHubSafeInternalUrl_('mode=public&nahia=' + encodeURIComponent(number));
  return { nahia: number, url: url, qr: fieldFormQr_(url), enabled: workflowHubPublicEnabled_(book) };
}

function workflowHubCitizenFeedbackFile(feedbackId) {
  const ctx = workflowHubContext_();
  workflowHubManager_(ctx);
  const book = SpreadsheetApp.openById(ctx.config.book);
  workflowHubAssertReady_(book);
  const row = workflowHubFind_(book, 'Citizen_Feedback', 'Feedback_ID', workflowHubText_(feedbackId, 100));
  check_(row && row.Photo_File_ID, 'missing', 'برای این پیام عکس محافظت‌شده موجود نیست.');
  const file = DriveApp.getFileById(row.Photo_File_ID);
  const blob = file.getBlob();
  return { name: file.getName(), mime: blob.getContentType(), base64: Utilities.base64Encode(blob.getBytes()) };
}

/** Read-only health gate for the private release. */
function workflowHubSelfCheck() {
  const ctx = workflowHubContext_();
  const book = SpreadsheetApp.openById(ctx.config.book);
  const ready = workflowHubReady_(book);
  const counts = {};
  if (ready) Object.keys(WORKFLOW_HUB_SHEETS_).forEach(function(name) { counts[name] = workflowHubRows_(book, name).length; });
  return { ok: ready, ready: ready, user: { id: ctx.user.id, role: ctx.user.role }, counts: counts };
}

// Resolve project history using the register's stored relationships.
function mazarProjectHistory(projectId) {
  const {db, user} = workflowHubContext_();
  const project = user && getRow_(db, 'projects', projectId);
  check_(project && readable_(db, user, 'projects', project), 'missing', 'دوسیهٔ پروژه پیدا نشد.');
  return mzProjectHistoryRows_(db, user, project.id);
}

function mzProjectHistoryRows_(db, user, projectId) {
  const canRead = (kind, row) => readable_(db, user, kind, row);
  const visits = (db.inspections || []).filter(row => row.project === projectId && canRead('inspections', row));
  const visitIds = new Set(visits.map(row => row.id));
  const findings = (db.findings || []).filter(row =>
    (row.snapshot?.entry?.project || row.project) === projectId ||
    (!(row.snapshot?.entry?.project || row.project) && visitIds.has(row.inspection))
  ).filter(row => canRead('findings', row));
  const findingIds = new Set(findings.map(row => row.id));
  const tasks = (db.tasks || []).filter(row => (
    (row.sourceKind === 'projects' && row.sourceId === projectId) ||
    (row.sourceKind === 'inspections' && visitIds.has(row.sourceId)) ||
    (row.sourceKind === 'findings' && findingIds.has(row.sourceId))
  ) && canRead('tasks', row));
  const summarize = (kind, rows) => rows.map(row => ({
    kind, id: row.id, title: row.name || row.title || row.subject || '',
    serial: row.snapshot?.registry?.serial || '', state: row.state || '',
    date: String(row.date || ''), due: String(row.due || ''),
    observation: kind === 'inspections' ? row.observations || '' : kind === 'findings' ? row.observation || '' : '',
    recommendation: kind === 'findings' ? row.recommendation || '' : '',
    remarks: kind === 'inspections' ? row.snapshot?.entry?.remarks || '' : ''
  }));
  return [
    ...summarize('inspections', visits), ...summarize('findings', findings), ...summarize('tasks', tasks)
  ].sort((a, b) => (b.date || b.due).localeCompare(a.date || a.due) || a.id.localeCompare(b.id));
}


// Manager-only preliminary import. The staging payload is supplied privately;
// no municipal records or personal data belong in the public Git repository.
function workflowHubImportPreliminary(input) {
  return locked_(function() {
    const ctx = workflowHubContext_();
    workflowHubManager_(ctx);
    const book = SpreadsheetApp.openById(ctx.config.book);
    workflowHubAssertReady_(book);
    const payload = input || {};
    const parents = payload.parents, items = payload.items;
    check_(Array.isArray(parents) && parents.length === 16 && Array.isArray(items) && items.length === 83, 'input', 'مجموع مورد انتظار: ۱۶ مکتوب و ۸۳ مورد.');
    const text = (v, max) => {
      const s=String(v == null?'':v).trim();
      check_(s.length<=max,'input','طول معلومات بیش از حد مجاز است.');
      return s;
    };
    const ids = new Set(), parentMap = new Map();
    const claim = (id,regex) => {
      check_(regex.test(id)&&!ids.has(id),'duplicate','شناسه نامعتبر یا تکراری است.');
      ids.add(id); return id;
    };
    const unitId = value => {
      const id=text(value,100);
      if(id) check_((ctx.db.units||[]).some(u=>u.id===id&&u.active!=='no'),'input','مرجع مسئول معتبر نیست.');
      return id;
    };
    const stamp = {Created_At:ctx.now.now,Created_By:ctx.user.id,Updated_At:ctx.now.now,Updated_By:ctx.user.id};
    const draft = 'نیازمند تثبیت';
    const newParents = parents.map(p=>{
      const id=claim(text(p.id,100),/^MAYOR-FU-1405-20261222-P\d{2}$/);
      const subject=text(p.subject,4000), rawUnit=text(p.unitName,300);
      check_(subject&&rawUnit,'required','موضوع و نام مرجع در منبع لازم است.');
      const row={...stamp,Authority_ID:id,Source_Type:'followup',Official_Number:text(p.officialNumber,200),Subject:subject,
        Details:'تاریخ قمری منبع: '+text(p.hijriDate,80)+'\nمرجع مطابق منبع: '+rawUnit+'\n'+text(p.notes,2500),
        Responsible_Unit:unitId(p.unitId),Status:draft};
      parentMap.set(id,row);return row;
    });
    const newItems = items.map(i=>{
      const id=claim(text(i.id,100),/^MAYOR-FU-1405-20261222-I\d{3}$/);
      const parent=parentMap.get(text(i.parentId,100));
      const subject=text(i.subject,4000), clause=text(i.clause,40), rawUnit=text(i.unitName,300);
      check_(parent&&subject&&clause&&rawUnit,'required','مکتوب مرتبط، شماره ردیف، موضوع و مرجع لازم است.');
      return {...stamp,Instruction_ID:id,Authority_ID:parent.Authority_ID,Clause_No:clause,Subject:subject,
        Details:'اصل مکتوب (مطابق منبع؛ نیازمند تطبیق): '+text(i.originalReference,300)+'\nمرجع مطابق منبع: '+rawUnit+'\n'+text(i.notes,2500),
        Responsible_Unit:unitId(i.unitId),Status:draft,Reply_Reference:text(i.replyReference,160)};
    });
    const oldParents=workflowHubRows_(book,'Authority_Register'),oldItems=workflowHubRows_(book,'Authority_Instructions');
    const validate = (rows,old,key,fields) => rows.filter(row=>{
      const matches=old.filter(r=>r[key]===row[key]);
      check_(matches.length<=1,'duplicate','شناسه تکراری در دیتابیس.');
      if(!matches.length)return true;
      check_(fields.every(k=>String(matches[0][k]||'')===String(row[k]||'')),'conflict','ثبت قبلی با معلومات منبع متفاوت است؛ هیچ تغییر صورت نگرفت.');
      return false;
    });
    const p=validate(newParents,oldParents,'Authority_ID',['Official_Number','Subject']);
    const i=validate(newItems,oldItems,'Instruction_ID',['Authority_ID','Clause_No','Subject']);
    if(!p.length&&!i.length)return {parents:0,items:0,replayed:true};
    if(payload.preview===true)return {parents:p.length,items:i.length,preview:true};
    check_(payload.confirm===true,'input','تأیید آمر برای ثبت لازم است.');
    check_(ctx.config.backups,'setup','پوشه پشتیبان مشخص نیست.');
    const backup=DriveApp.getFileById(ctx.config.book).makeCopy('Mazar M&E — before preliminary authority import — '+ctx.now.now,DriveApp.getFolderById(ctx.config.backups)).getId();
    const requests=[];
    workflowHubFormWrite_(book,requests,'Authority_Register',p);
    workflowHubFormWrite_(book,requests,'Authority_Instructions',i);
    workflowHubFormWrite_(book,requests,'System_Audit_Log',[{Audit_ID:uuid_('HUBAUD'),Timestamp:ctx.now.now,Actor:ctx.user.id,Action:'importPreliminaryAuthority',Record_Type:'Authority_Register',Record_ID:'MAYOR-FU-1405-20261222',Details_JSON:JSON.stringify({parents:p.length,items:i.length,backup})}]);
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {parents:p.length,items:i.length,backup};
  });
}

function workflowHubAuthorityReadable_(ctx,row,book) {
  if(!row)return false;
  // Preliminary records have no canonical letter yet. Restrict access to the
  // manager, or an explicitly mapped internal expert in the responsible unit.
  if(row.Source_Type==='followup'&&!row.Letter_Record_ID)
    return isManager_(ctx.user)||(ctx.user.role==='expert'&&!!ctx.user.unit&&(row.Responsible_Unit===ctx.user.unit||(!!book&&workflowHubRows_(book,'Authority_Instructions').some(i=>i.Authority_ID===row.Authority_ID&&i.Responsible_Unit===ctx.user.unit))));
  return readable_(ctx.db,ctx.user,'letters',getRow_(ctx.db,'letters',row.Letter_Record_ID));
}

// The due date is the follow-up reminder, not the provisional lab appointment.
function workflowHubRegisterConcreteFollowup() {
  return locked_(function(){
    const ctx=workflowHubContext_();workflowHubManager_(ctx);
    const visit=(ctx.db.inspections||[]).filter(r=>r.serial==='INS-1405-0003'||r.id==='INS-1405-0003'||r.snapshot?.registry?.serial==='INS-1405-0003');
    check_(visit.length===1,'missing','بازدید INS-1405-0003 به صورت یکتا پیدا نشد.');
    const inspection=visit[0], key='CONCRETE-INS-1405-0003-LAB28';
    const existing=(ctx.db.tasks||[]).find(r=>r.snapshot?.concreteFollowupKey===key);
    if(existing)return {id:existing.id,replayed:true};
    check_(inspection.unit&&readable_(ctx.db,ctx.user,'inspections',inspection),'access','بازدید یا مرجع مسئول معتبر نیست.');
    const changes=[],env=mzStaffEnvironment_(ctx,changes);
    const details='پروژه: سرک ۵ کیلومتری امیر علی شیر نوایی\nتاریخ نمونه: ۱۷ قوس ۱۴۰۵\nموعد تقریبی آزمایش: ۱۵ جدی ۱۴۰۵ (2027-01-05)، تأیید نشده\nیادآوری: ۱۲ جدی ۱۴۰۵ (2027-01-02)، ساعت 08:00 کابل\nتماس: انجینر وحیدالله\n۱. مطالبه شماره سلندر\n۲. تثبیت محل نمونه‌گیری\n۳. تثبیت نام لابراتوار\n۴. تثبیت تاریخ و ساعت دقیق آزمایش\n۵. تعیین نماینده آمریت\n۶. دریافت نتیجه رسمی\n۷. بررسی نتیجه و تأیید آمر';
    const saved=mutation_(env,ctx.db,ctx.user,{action:'save',kind:'tasks',nonce:key,intent:'open',data:{name:'پیگیری و حضور در آزمایش ۲۸ روزه کانکریت',unit:inspection.unit,owner:ctx.user.id,due:'2027-01-02',priority:'high',details,sourceKind:'inspections',sourceId:inspection.id}}).row;
    const row=getRow_(ctx.db,'tasks',saved.id);
    check_(row&&row.sourceKind==='inspections'&&row.sourceId===inspection.id,'link','ارتباط وظیفه با بازدید برقرار نشد.');
    row.snapshot={...(row.snapshot||{}),concreteFollowupKey:key,labDateProvisional:'2027-01-05',reminderAt:'2027-01-02T08:00:00+04:30'};
    batch_(ctx.config,ctx.indexes,changes);
    return {id:row.id};
  });
}

// A staff action is append-only. Managers retain control over the instruction
// status, assignment and closure. Reuse the existing audit table for history.
function workflowHubPreliminaryAction(input) {
  return locked_(function(){
    const ctx=workflowHubContext_();workflowHubStaff_(ctx);
    const book=SpreadsheetApp.openById(ctx.config.book);workflowHubAssertReady_(book);
    const data=input||{},id=workflowHubText_(data.instructionId,120);
    const item=workflowHubFind_(book,'Authority_Instructions','Instruction_ID',id);
    const parent=item&&workflowHubFind_(book,'Authority_Register','Authority_ID',item.Authority_ID);
    check_(parent&&parent.Source_Type==='followup'&&workflowHubAuthorityReadable_(ctx,parent,book)&&(isManager_(ctx.user)||item.Responsible_Unit===ctx.user.unit),'access','دسترسی به مورد مجاز نیست.');
    check_(item.Status!=='ختم تأیید شده','state','مورد قبلاً ختم شده است.');
    const key=workflowHubText_(data.requestId,90);
    check_(/^[A-Za-z0-9_-]{8,90}$/.test(key),'input','شناسه درخواست معتبر نیست.');
    const auditId='AUTH-FU-'+key;
    const prior=workflowHubFind_(book,'System_Audit_Log','Audit_ID',auditId);
    const type=workflowHubText_(data.type,80),ref=workflowHubText_(data.replyReference,160),note=workflowHubText_(data.note,3000),evidence=workflowHubText_(data.evidence,2000);
    check_(['پاسخ دریافت شد','در حال پیگیری','برگشت برای اصلاح','شواهد ارسال شد'].includes(type)&&note,'required','نوع و شرح اجراآت لازم است.');
    check_(type!=='پاسخ دریافت شد'||ref,'required','شماره جوابیه لازم است.');
    const replyDate=data.replyDate?parseDate_(data.replyDate):'',nextDate=data.nextDate?parseDate_(data.nextDate):'';
    const detail={type,ref,note,evidence,replyDate,nextDate,previousStatus:item.Status};
    if(prior){
      const old=JSON.parse(prior.Details_JSON);check_(prior.Actor===ctx.user.id&&prior.Record_ID===id&&['type','ref','note','evidence','replyDate','nextDate'].every(k=>old[k]===detail[k]),'conflict','شناسه درخواست قبلاً استفاده شده است.');
      return {replayed:true};
    }
    const requests=[];
    workflowHubFormWrite_(book,requests,'System_Audit_Log',[{Audit_ID:auditId,Timestamp:ctx.now.now,Actor:ctx.user.id,Action:'preliminaryFollowup',Record_Type:'Authority_Instructions',Record_ID:id,Details_JSON:JSON.stringify(detail)}]);
    if(isManager_(ctx.user)){
      const next={...item,Status:type,Reply_Reference:ref||item.Reply_Reference,Evidence_Note:evidence||item.Evidence_Note,Updated_At:ctx.now.now,Updated_By:ctx.user.id};
      workflowHubFormWrite_(book,requests,'Authority_Instructions',[next],item._row-1);
    }
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {ok:true};
  });
}

function workflowHubPreliminaryHistory(instructionId) {
  const ctx=workflowHubContext_(),book=SpreadsheetApp.openById(ctx.config.book);
  workflowHubAssertReady_(book);
  const item=workflowHubFind_(book,'Authority_Instructions','Instruction_ID',workflowHubText_(instructionId,120));
  const parent=item&&workflowHubFind_(book,'Authority_Register','Authority_ID',item.Authority_ID);
  check_(parent&&parent.Source_Type==='followup'&&workflowHubAuthorityReadable_(ctx,parent,book)&&(isManager_(ctx.user)||item.Responsible_Unit===ctx.user.unit),'access','دسترسی مجاز نیست.');
  return workflowHubRows_(book,'System_Audit_Log').filter(r=>r.Action==='preliminaryFollowup'&&r.Record_ID===item.Instruction_ID).map(r=>({at:r.Timestamp,actor:r.Actor,details:JSON.parse(r.Details_JSON)}));
}

function workflowHubDeadlineAlert_(deadline,today) {
  const day = value => {
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')))return NaN;
    const ms=Date.parse(value+'T00:00:00Z');
    return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value?ms:NaN;
  };
  const d=day(deadline),t=day(today);
  if(!Number.isFinite(d)||!Number.isFinite(t))return 'verify';
  const delta=(d-t)/86400000;
  return delta<0?'overdue':delta===0?'today':delta===1?'one':delta<=3?'three':'later';
}

function workflowHubPreliminaryOverview() {
  const ctx=workflowHubContext_(),book=SpreadsheetApp.openById(ctx.config.book);
  workflowHubAssertReady_(book);
  const parents=workflowHubRows_(book,'Authority_Register').filter(p=>p.Source_Type==='followup'&&workflowHubAuthorityReadable_(ctx,p,book));
  const ids=new Set(parents.map(p=>p.Authority_ID));
  const rows=workflowHubRows_(book,'Authority_Instructions').filter(i=>ids.has(i.Authority_ID)&&(isManager_(ctx.user)||(!!i.Responsible_Unit&&i.Responsible_Unit===ctx.user.unit)));
  const groups=Object.create(null),alerts=[],items=[];
  for(const i of rows){
    const raw=(String(i.Details||'').match(/مرجع مطابق منبع: ([^\n]+)/)||[])[1]||'نامشخص';
    const label=(ctx.db.units||[]).find(u=>u.id===i.Responsible_Unit)?.name||raw;
    const g=groups[label]||(groups[label]={unit:label,total:0,closed:0,verify:0,overdue:0,replies:0});
    g.total++;if(i.Reply_Reference)g.replies++;
    items.push({id:i.Instruction_ID,parent:i.Authority_ID,subject:i.Subject,unit:label,due:i.Deadline||'',status:i.Status,reference:i.Reply_Reference||''});
    if(i.Status==='ختم تأیید شده'){g.closed++;continue;}
    const level=workflowHubDeadlineAlert_(i.Deadline,ctx.now.today);
    if(level==='verify')g.verify++;
    if(level==='overdue')g.overdue++;
    if(level!=='later'&&level!=='verify')alerts.push({id:i.Instruction_ID,parent:i.Authority_ID,subject:i.Subject,unit:label,due:i.Deadline,level,key:i.Instruction_ID+'|'+i.Deadline+'|'+level});
  }
  const seen=new Set(workflowHubRows_(book,'System_Audit_Log').filter(x=>x.Actor===ctx.user.id&&x.Action==='preliminaryAlertRead').map(x=>x.Record_ID));
  return {parents:parents.length,total:rows.length,groups:Object.values(groups),items,alerts:alerts.map(a=>({...a,read:seen.has(a.key)}))};
}
function workflowHubPreliminaryMarkRead(key) {
  return locked_(function(){
    const ctx=workflowHubContext_();workflowHubStaff_(ctx);
    const alert=workflowHubPreliminaryOverview().alerts.find(a=>a.key===String(key));
    check_(alert,'missing','هشدار در دسترس نیست.');
    if(alert.read)return {replayed:true};
    workflowHubAudit_(SpreadsheetApp.openById(ctx.config.book),ctx,'preliminaryAlertRead','Authority_Instructions',alert.key,{});
    return {ok:true};
  });
}
