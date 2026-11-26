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
    try {
      const ctx = mzRequireStaff_();
      const loaded = readDb_(ctx.config.book);
      return { config: ctx.config, db: loaded.db, indexes: loaded.indexes, user: ctx.user, email: ctx.email, now: time_() };
    } catch (e) { /* fall through */ }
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
  const owners = (ctx.db.users || []).filter(function(row) { return row.active === 'yes' && row.role !== 'leadership'; }).map(function(row) { return { id: row.id, name: row.name, unit: row.unit || '' }; });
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
  const forms = workflowHubRows_(book, 'Inspection_Forms_Master').filter(form => ctx.user.role === 'leadership' || workflowHubCanCompleteForm_(ctx,form)).sort(function(a, b) { return String(b.Created_At).localeCompare(String(a.Created_At)); }).slice(0, 80);
  const authorities = workflowHubRows_(book, 'Authority_Register').sort(function(a, b) { return String(b.Created_At).localeCompare(String(a.Created_At)); }).slice(0, 80);
  const feedback = isManager_(ctx.user) ? workflowHubRows_(book, 'Citizen_Feedback').sort(function(a, b) { return String(b.Timestamp).localeCompare(String(a.Timestamp)); }).slice(0, 80) : [];
  return Object.assign(base, {
    publicEnabled: publicEnabled,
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
    const parent = execute_(ctx.config, {
      action: 'save', kind: 'letters', nonce: 'HUB' + Utilities.getUuid().replace(/-/g, ''),
      data: {
        direction: 'incoming', number: officialNumber, issue: issueDate,
        date: workflowHubText_(master.receivedDate, 20) || issueDate, unit: unit,
        other: workflowHubText_(master.issuer, 180), subject: subject,
        details: workflowHubText_(master.details, 4000), owner: workflowHubText_(master.owner, 80) || ctx.user.id,
        due: workflowHubText_(master.due, 20), priority: type === 'amir' ? 'urgent' : 'high', needsAction: 'no'
      }, files: Array.isArray(master.files) ? master.files : []
    }).row;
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
      const decision = execute_(ctx.config, {
        action: 'save', kind: 'decisions', nonce: 'HBI' + index + Utilities.getUuid().replace(/-/g, ''),
        data: {
          meeting: '', name: name, unit: responsible, owner: item.owner,
          due: deadline, priority: item.priority, details: item.details, kabulRef: officialNumber,
          kabulIssuer: workflowHubText_(master.issuer, 180) || source.label, kabulDate: issueDate
        }, files: []
      }).row;
      const task = workflowHubInstructionTask_(ctx, decision.id);
      workflowHubAppend_(book, 'Authority_Instructions', {
        Instruction_ID: instructionId, Authority_ID: authorityId, Clause_No: clause, Subject: name,
        Details: item.details, Responsible_Unit: responsible, Owner: item.owner, Deadline: deadline, Status: 'در انتظار اجرا',
        Decision_Record_ID: decision.id, Decision_Serial: decision.serial || '', Task_Record_ID: task ? task.id : '',
        Reply_Reference: '', Missing_Documents: '', Corrective_Action: '', Evidence_Note: '', Manager_Closure_Note: '',
        Created_At: ctx.now.now, Created_By: ctx.user.id, Updated_At: ctx.now.now, Updated_By: ctx.user.id
      });
      created.push({ id: instructionId, clauseNo: clause, decisionId: decision.id, decisionSerial: decision.serial || '', taskId: task ? task.id : '' });
    });
    workflowHubAppend_(book, 'Authority_Register', {
      Authority_ID: authorityId, Source_Type: type, Official_Number: officialNumber, Issue_Date: issueDate,
      Received_Date: workflowHubText_(master.receivedDate, 20) || issueDate, Issuer: workflowHubText_(master.issuer, 180),
      Signer: workflowHubText_(master.signer, 180), Subject: subject, Details: workflowHubText_(master.details, 4000),
      Responsible_Unit: unit, Owner: workflowHubText_(master.owner, 80) || ctx.user.id, Letter_Record_ID: parent.id,
      Letter_Serial: parent.serial || '', Status: 'در حال پیگیری', Created_At: ctx.now.now, Created_By: ctx.user.id,
      Updated_At: ctx.now.now, Updated_By: ctx.user.id
    });
    workflowHubAudit_(book, ctx, 'createAuthorityBundle', 'Authority_Register', authorityId, { type: type, instructions: created.length, parent: parent.id });
    return { authorityId: authorityId, letter: { id: parent.id, serial: parent.serial || '' }, instructions: created };
  });
}

function workflowHubAuthorityDossier(authorityId) {
  const ctx = workflowHubContext_();
  const book = SpreadsheetApp.openById(ctx.config.book);
  workflowHubAssertReady_(book);
  const authority = workflowHubFind_(book, 'Authority_Register', 'Authority_ID', workflowHubText_(authorityId, 100));
  check_(authority, 'missing', 'مرجع مورد نظر پیدا نشد.');
  const instructions = workflowHubRows_(book, 'Authority_Instructions').filter(function(row) { return row.Authority_ID === authority.Authority_ID; });
  return { authority: authority, instructions: instructions, canUpdate: ctx.user.role !== 'leadership', manager: isManager_(ctx.user) };
}

function workflowHubUpdateAuthorityInstruction(input) {
  return locked_(function() {
    const ctx = workflowHubContext_();
    workflowHubStaff_(ctx);
    const book = SpreadsheetApp.openById(ctx.config.book);
    workflowHubAssertReady_(book);
    const data = input || {};
    const id = workflowHubText_(data.instructionId, 120);
    const row = workflowHubFind_(book, 'Authority_Instructions', 'Instruction_ID', id);
    check_(row, 'missing', 'فقره مورد نظر پیدا نشد.');
    const status = workflowHubText_(data.status, 80) || row.Status;
    check_(['در انتظار اجرا','در حال پیگیری','پاسخ دریافت شد','شواهد ارسال شد','ختم تأیید شده','برگشت برای اصلاح'].includes(status), 'input', 'وضعیت معتبر نیست.');
    if (status === 'ختم تأیید شده') workflowHubManager_(ctx);
    const next = workflowHubUpdate_(book, 'Authority_Instructions', 'Instruction_ID', id, {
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

function workflowHubCanCompleteForm_(ctx, form) {
  if (isManager_(ctx.user)) return true;
  if (String(form.Assigned_To || '') === ctx.user.id) return true;
  return !!ctx.user.unit && String(form.Responsible_Unit || '') === String(ctx.user.unit);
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
    const scheduled = workflowHubText_(data.scheduledDate, 20);
    const location = workflowHubText_(data.location, 300);
    const purpose = workflowHubText_(data.purpose, 1000);
    check_(target && unit && scheduled && location && purpose, 'required', 'هدف، اداره مسئول، تاریخ، محل و هدف بازدید لازم است.');
    const questions = workflowHubQuestions_(book).filter(function(row) { return row.Form_Category === category; }).map(function(row) {
      return { id: row.Question_ID, text: row.Question_Text, max: Math.max(1, Number(row.Max_Score) || 5) };
    });
    check_(questions.length, 'setup', 'برای این نوع فورم سوال فعال وجود ندارد.');
    const serial = workflowHubNextId_(book, 'Inspection_Forms_Master', 'Form_Serial', 'FRM', ctx.now.today);
    const targetUrl = workflowHubSafeInternalUrl_('workflow=1&checklist=' + encodeURIComponent(serial));
    workflowHubAppend_(book, 'Inspection_Forms_Master', {
      Form_Serial: serial, Form_Category: category, Target_Entity: target, Responsible_Unit: unit,
      Project_Record_ID: workflowHubText_(data.projectId, 100), District_Unit_ID: workflowHubText_(data.districtId, 100),
      Assigned_To: workflowHubText_(data.assignedTo, 100) || ctx.user.id, Scheduled_Date: scheduled, Location: location,
      Purpose: purpose, Questions_JSON: JSON.stringify(questions), Status: 'چاپ شده', QR_Target: targetUrl,
      Inspection_Record_ID: '', Inspection_Serial: '', Created_At: ctx.now.now, Created_By: ctx.user.id, Completed_At: '', Completed_By: ''
    });
    workflowHubAudit_(book, ctx, 'createPrintableForm', 'Inspection_Forms_Master', serial, { category: category, target: target });
    return { serial: serial, targetUrl: targetUrl, qr: fieldFormQr_(targetUrl), questions: questions };
  });
}

function workflowHubChecklistDossier(serial) {
  const ctx = workflowHubContext_();
  const book = SpreadsheetApp.openById(ctx.config.book);
  workflowHubAssertReady_(book);
  const form = workflowHubFind_(book, 'Inspection_Forms_Master', 'Form_Serial', workflowHubText_(serial, 100));
  check_(form, 'missing', 'فورم ساحوی با این شماره پیدا نشد.');
  check_(workflowHubCanCompleteForm_(ctx, form) || ctx.user.role === 'leadership', 'access', 'این فورم در حوزۀ کاری شما نیست.');
  let questions = [];
  try { questions = JSON.parse(form.Questions_JSON || '[]'); } catch (_) { fail_('setup', 'سوالات فورم قابل خواندن نیست.'); }
  const answers = workflowHubRows_(book, 'Inspection_Answers').filter(function(row) { return row.Form_Serial === form.Form_Serial; });
  return { form: form, questions: questions, answers: answers, qr: fieldFormQr_(form.QR_Target),
    canComplete: ctx.user.role !== 'leadership' && workflowHubCanCompleteForm_(ctx, form) && form.Status === 'چاپ شده' };
}

function workflowHubSubmitFieldForm(input) {
  return locked_(function() {
    const ctx = workflowHubContext_();
    workflowHubStaff_(ctx);
    const book = SpreadsheetApp.openById(ctx.config.book);
    workflowHubAssertReady_(book);
    const data = input || {};
    const serial = workflowHubText_(data.serial, 100);
    const form = workflowHubFind_(book, 'Inspection_Forms_Master', 'Form_Serial', serial);
    check_(form, 'missing', 'فورم ساحوی پیدا نشد.');
    check_(form.Status === 'چاپ شده', 'state', 'این فورم قبلاً تکمیل یا لغو شده است.');
    check_(workflowHubCanCompleteForm_(ctx, form), 'access', 'این فورم در حوزۀ کاری شما نیست.');
    let questions = [];
    try { questions = JSON.parse(form.Questions_JSON || '[]'); } catch (_) { fail_('setup', 'سوالات فورم قابل خواندن نیست.'); }
    const submitted = Array.isArray(data.answers) ? data.answers : [];
    check_(submitted.length === questions.length, 'required', 'برای تمام سوالات فورم پاسخ ثبت کنید.');
    const byId = Object.fromEntries(submitted.map(function(answer) { return [String(answer.questionId || ''), answer]; }));
    const answers = questions.map(function(question) {
      const answer = byId[question.id];
      check_(answer, 'required', 'پاسخ یکی از سوالات فورم موجود نیست.');
      const score = Number(answer.score);
      check_(Number.isFinite(score) && score >= 0 && score <= Number(question.max || 5), 'input', 'نمرۀ سوال معتبر نیست.');
      return { question: question, score: score, text: workflowHubText_(answer.text, 2000), evidence: workflowHubText_(answer.evidence, 1200) };
    });
    const observations = workflowHubText_(data.observations, 4000);
    check_(observations, 'required', 'خلاصۀ مشاهدات ساحوی لازم است.');
    const scoreSummary = answers.map(function(answer) { return answer.question.text + ': ' + answer.score + '/' + answer.question.max; }).join('\n');
    const inspection = execute_(ctx.config, {
      action: 'save', kind: 'inspections', nonce: 'HBF' + Utilities.getUuid().replace(/-/g, ''), intent: 'submit',
      data: {
        name: form.Target_Entity, unit: form.Responsible_Unit, project: form.Project_Record_ID,
        district: form.District_Unit_ID, owner: ctx.user.id, purpose: form.Purpose,
        date: ctx.now.today, location: form.Location, checklist: scoreSummary, observations: observations
      }, files: Array.isArray(data.files) ? data.files : []
    }).row;
    answers.forEach(function(answer) {
      workflowHubAppend_(book, 'Inspection_Answers', {
        Answer_ID: uuid_('ANS'), Form_Serial: serial, Question_ID: answer.question.id, Question_Text: answer.question.text,
        Score: answer.score, Answer_Text: answer.text, Evidence_Note: answer.evidence, Created_At: ctx.now.now, Created_By: ctx.user.id
      });
    });
    workflowHubUpdate_(book, 'Inspection_Forms_Master', 'Form_Serial', serial, {
      Status: 'ثبت برای بررسی آمر', Inspection_Record_ID: inspection.id, Inspection_Serial: inspection.serial || '',
      Completed_At: ctx.now.now, Completed_By: ctx.user.id
    });
    workflowHubAudit_(book, ctx, 'submitFieldForm', 'Inspection_Forms_Master', serial, { inspection: inspection.id, scoreCount: answers.length });
    return { serial: serial, inspection: { id: inspection.id, serial: inspection.serial || '' }, state: inspection.state || 'review' };
  });
}

function workflowHubCancelPreparedFieldForm(serial) {
  return locked_(function() {
    const ctx = workflowHubContext_();
    workflowHubStaff_(ctx);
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
    workflowHubStaff_(ctx);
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
