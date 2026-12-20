/**
 * Mazar M&E — audit-driven WhatsApp entry notifications (v1, 2026-11-18)
 * ADDITIVE: does not modify existing records or save handlers.
 * Reads ONLY new rows from the existing `audit` tab after explicit initialization.
 * Writes to its OWN `MZ_WA_OUTBOX` tab. Never writes to core app tables.
 * Meta template messages are accepted for delivery, NOT proven delivered.
 * All operations default OFF until explicitly enabled and configured.
 *
 * Required Script Properties:
 * MZ_BOOK                  Existing app's spreadsheet ID
 * MZ_OWNER                 Existing app's owner Google email
 * MZ_MODE                  Existing app's `demo` or `live`
 * MZWA_BOOK_ID             Must exactly equal MZ_BOOK; prevents wrong-DB writes
 * MZWA_ENABLED             yes (ONLY after testing; default no)
 * MZWA_RECIPIENT           Owner's opted-in WhatsApp, E.164 e.g. +93701234567
 * MZ_WA_TOKEN              System-user WhatsApp messaging access token (SECRET)
 * MZ_WA_PHONE_ID           WhatsApp Business sender Phone Number ID
 * MZWA_API_VERSION         e.g. v27.0, verify supported API version
 * MZWA_ENTRY_TEMPLATE      NEW approved 6-body-variable utility template (not old deadline template)
 * MZWA_ENTRY_LANGUAGE      Template language code e.g. fa or en_US
 * MZWA_DETAIL_LEVEL        minimal (default) or standard (title/location, explicit privacy choice)
 * MZWA_LOGIN_URL           Official HTTPS sign-in URL (no token in URL)
 *
 * Meta template body MUST have exactly six TEXT variables, in this order:
 * {{1}} kind, {{2}} serial, {{3}} title, {{4}} location,
 * {{5}} actor/status, {{6}} login link.
 */

var MZWA_TAB_ = 'MZ_WA_OUTBOX';
var MZWA_COLS_ = [
  'event_id', 'at', 'action', 'kind', 'record', 'payload_json',
  'status', 'attempts', 'next_attempt', 'updated_at', 'meta_message_id', 'error'
];
var MZWA_TRACK_ACTIONS_ = {
  create:1, edit:1, submit:1, approve:1, return:1, archive:1,
  followup:1, reassign:1, reopen:1, assign:1,
  dispatchConfirmed:1, fieldProgressApplied:1,
  teamProposalApproved:1, teamProposalReturned:1,
  staffIssued:1, staffDecision:1, staffCorrectiveClosed:1,
  staffDeadlineExtended:1, permitReviewed:1
};

function MZWA_checkOwner_() {
  var props = PropertiesService.getScriptProperties().getProperties();
  var owner = String(props.MZ_OWNER || '').trim().toLowerCase();
  var actor = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  var effective = String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
  if (!owner || actor !== owner || effective !== owner) {
    throw new Error('Owner-only operation. Run manually from the owner account in Apps Script editor.');
  }
  return props;
}

function MZWA_book_(props) {
  if (!props.MZ_BOOK || !props.MZWA_BOOK_ID || props.MZWA_BOOK_ID !== props.MZ_BOOK) {
    throw new Error('Database ID mismatch: MZWA_BOOK_ID must equal the existing MZ_BOOK.');
  }
  if (!['demo', 'live'].includes(props.MZ_MODE || 'demo')) {
    throw new Error('MZ_MODE is invalid.');
  }
  return SpreadsheetApp.openById(props.MZ_BOOK);
}

function MZWA_outbox_(book) {
  var sheet = book.getSheetByName(MZWA_TAB_);
  if (!sheet) throw new Error('Outbox missing. Run MZWA_initializeQueue from Apps Script editor.');
  var headers = sheet.getRange(1, 1, 1, MZWA_COLS_.length).getDisplayValues()[0];
  if (headers.join('|') !== MZWA_COLS_.join('|')) throw new Error('Outbox schema mismatch; nothing changed.');
  return sheet;
}

function MZWA_audit_(book) {
  var sheet = book.getSheetByName('audit');
  if (!sheet) throw new Error('Existing audit tab not found. This module cannot detect all saves.');
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  ['id', 'at', 'action', 'kind', 'record'].forEach(function(key) {
    if (headers.indexOf(key) < 0) throw new Error('Audit header missing: ' + key);
  });
  return {sheet:sheet, headers:headers};
}

/** One-time initialization; starts AFTER existing audit events (no historical message flood). */
function MZWA_initializeQueue() {
  var props = MZWA_checkOwner_();
  var book = MZWA_book_(props);
  var audit = MZWA_audit_(book);
  var store = PropertiesService.getScriptProperties();
  if (store.getProperty('MZWA_LAST_AUDIT_ROW') &&
      store.getProperty('MZWA_CURSOR_BOOK') !== props.MZ_BOOK) {
    throw new Error('Notification cursor belongs to another workbook. No changes made.');
  }
  var sheet = book.getSheetByName(MZWA_TAB_);
  if (!sheet) {
    sheet = book.insertSheet(MZWA_TAB_);
    sheet.getRange(1, 1, 1, MZWA_COLS_.length).setValues([MZWA_COLS_]);
    sheet.setFrozenRows(1);
  }
  MZWA_outbox_(book);
  if (store.getProperty('MZWA_LAST_AUDIT_ROW')) {
    if (store.getProperty('MZWA_CURSOR_BOOK') !== props.MZ_BOOK) {
      throw new Error('Cursor belongs to another workbook or predates version 1. Review before re-initializing.');
    }
    return {initialized:true, alreadyInitialized:true, cursor:Number(store.getProperty('MZWA_LAST_AUDIT_ROW'))};
  }
  var cursor = audit.sheet.getLastRow();
  store.setProperties({MZWA_LAST_AUDIT_ROW:String(cursor), MZWA_CURSOR_BOOK:props.MZ_BOOK});
  return {initialized:true, cursor:cursor, historicEntriesSkipped:true, enabled:props.MZWA_ENABLED==='yes'};
}

/** Preview only. Read-only. Requires owner. No Meta HTTP request. */
function MZWA_status() {
  var props = MZWA_checkOwner_();
  var book = MZWA_book_(props);
  var audit = MZWA_audit_(book);
  var outbox = book.getSheetByName(MZWA_TAB_);
  var counts = {};
  if (outbox && outbox.getLastRow() > 1) {
    var end = outbox.getLastRow();
    var start = Math.max(2,end - 199);
    outbox.getRange(start,7,end-start+1,1).getDisplayValues().forEach(function(row) {
      var state = row[0]; counts[state] = (counts[state]||0) + 1;
    });
  }
  return {
    enabled:props.MZWA_ENABLED === 'yes',
    mode:props.MZ_MODE || 'demo',
    initialized:!!props.MZWA_LAST_AUDIT_ROW && props.MZWA_CURSOR_BOOK===props.MZ_BOOK,
    workbookCursorMatch:props.MZWA_CURSOR_BOOK===props.MZ_BOOK,
    auditLastRow:audit.sheet.getLastRow(),
    auditCursor:Number(props.MZWA_LAST_AUDIT_ROW || 0),
    outboxRows:outbox ? Math.max(0,outbox.getLastRow()-1) : 0,
    recentStates:counts,
    deliveryWebhooksConfigured:false,
    note:'accepted means Meta accepted the request, not that WhatsApp delivered it'
  };
}

function MZWA_lock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Notification worker is already running.');
  try { return fn(); } finally { lock.releaseLock(); }
}

function MZWA_field_(obj,names) {
  for (var i=0; i<names.length; i++) {
    var v = obj[names[i]];
    if (v !== undefined && v !== null && String(v).trim()) return String(v);
  }
  return '';
}

function MZWA_safe_(value, limit) {
  var s = String(value === undefined || value === null ? '' : value)
    .replace(/[\u0000-\u001f\u007f]/g,' ')
    .replace(/\s+/g,' ').trim();
  return (s || '—').slice(0,limit);
}

function MZWA_lookupRecord_(book,kind,id) {
  // Specific ID-only lookup; never read full record histories/attachments.
  if (!/^[A-Za-z][A-Za-z0-9_]{0,55}$/.test(kind)) return {};
  if (!id || String(id).length > 150) return {};
  var sheet = book.getSheetByName(kind);
  if (!sheet || sheet.getLastRow() < 2) return {};
  var headers = sheet.getRange(1,1,1,sheet.getLastColumn()).getDisplayValues()[0];
  if (headers.indexOf('id') !== 0) return {};
  var cell = sheet.getRange(2,1,sheet.getLastRow()-1,1)
    .createTextFinder(id).matchEntireCell(true).findNext();
  if (!cell) return {};
  var row = sheet.getRange(cell.getRow(),1,1,headers.length).getDisplayValues()[0];
  var obj = {};
  headers.forEach(function(k,i) {obj[k] = row[i];});
  return obj;
}

function MZWA_payload_(book,event,props) {
  var record = MZWA_lookupRecord_(book,event.kind,event.record);
  var number = MZWA_field_(record,['shortSerial','serial','number','id']) || event.record;
  var title = MZWA_field_(record,['name','subject','title']) || event.record;
  var location = MZWA_field_(record,['district','location','unit']) || '—';
  var person = MZWA_lookupRecord_(book,'users',event.by || '');
  var actor = MZWA_field_(person,['name']) || event.by || '—';
  var state = MZWA_field_(record,['state','stage','status']) || event.action;
  if (props.MZWA_DETAIL_LEVEL !== 'standard') {
    title = 'جزئیات فقط بعد از ورود به سیستم';
    location = '—';
    actor = 'ثبت سیستم';
  }
  if (!/^https:\/\/[^\s]+$/.test(String(props.MZWA_LOGIN_URL || ''))) {
    throw new Error('Configure a safe HTTPS MZWA_LOGIN_URL before queuing new events.');
  }
  return [
    MZWA_safe_(event.kind,55), MZWA_safe_(number,90),
    MZWA_safe_(title,180), MZWA_safe_(location,140),
    MZWA_safe_(actor+' / '+state,125), MZWA_safe_(props.MZWA_LOGIN_URL,400)
  ];
}

function MZWA_capture_(book,outbox,props) {
  var audit = MZWA_audit_(book);
  var property = PropertiesService.getScriptProperties();
  var cursorRaw = property.getProperty('MZWA_LAST_AUDIT_ROW');
  if (!cursorRaw || property.getProperty('MZWA_CURSOR_BOOK') !== props.MZ_BOOK) {
    throw new Error('Queue not initialized for THIS workbook. Run/review MZWA_initializeQueue manually.');
  }
  var cursor = Number(cursorRaw);
  if (!Number.isInteger(cursor) || cursor < 1) throw new Error('Invalid audit cursor.');
  var last = audit.sheet.getLastRow();
  if (last < cursor) throw new Error('Audit row count shrank. Stop: possible history deletion; manual review required.');
  if (last === cursor) return {scanned:0,queued:0};
  var n = Math.min(40,last-cursor);
  var records = audit.sheet.getRange(cursor+1,1,n,audit.headers.length).getDisplayValues();
  var existing = new Set();
  if (outbox.getLastRow() > 1) {
    outbox.getRange(2,1,outbox.getLastRow()-1,1).getDisplayValues()
      .forEach(function(row){ if (row[0]) existing.add(row[0]); });
  }
  var now = new Date().toISOString();
  var rows = [];
  records.forEach(function(values) {
    var e = {};
    audit.headers.forEach(function(k,i){e[k]=values[i];});
    if (!e.id || !MZWA_TRACK_ACTIONS_[e.action] || existing.has(e.id)) return;
    if (!e.kind || !e.record) return;
    var payload = MZWA_payload_(book,e,props);
    rows.push([e.id,e.at || now,e.action,e.kind,e.record,JSON.stringify(payload),
      'queued',0,'',now,'','']);
    existing.add(e.id);
  });
  if (rows.length) {
    outbox.getRange(outbox.getLastRow()+1,1,rows.length,MZWA_COLS_.length).setValues(rows);
    SpreadsheetApp.flush();
  }
  // Advance ONLY after outbox writes are confirmed; dedup protects crash between append and cursor update.
  property.setProperty('MZWA_LAST_AUDIT_ROW',String(cursor+n));
  return {scanned:n,queued:rows.length,more:last>cursor+n};
}

function MZWA_metaConfig_(props) {
  var token = String(props.MZ_WA_TOKEN || '').trim();
  var id = String(props.MZ_WA_PHONE_ID || '').trim();
  var version = String(props.MZWA_API_VERSION || '').trim();
  var name = String(props.MZWA_ENTRY_TEMPLATE || '').trim();
  var lang = String(props.MZWA_ENTRY_LANGUAGE || '').trim();
  var phone = String(props.MZWA_RECIPIENT || '').trim();
  var login = String(props.MZWA_LOGIN_URL || '').trim();
  if (!token || !/^\d+$/.test(id) || !/^v\d{1,3}\.\d$/.test(version) ||
      !/^[a-z0-9_]+$/.test(name) || !/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(lang) ||
      !/^\+[1-9]\d{7,14}$/.test(phone) || !/^https:\/\/[^\s]+$/.test(login)) {
    throw new Error('Incomplete WhatsApp configuration. Check properties; never paste secrets into logs.');
  }
  return {token:token,id:id,version:version,name:name,lang:lang,phone:phone};
}

function MZWA_send_(props, payload) {
  var cfg = MZWA_metaConfig_(props);
  var data = {
    messaging_product:'whatsapp',to:cfg.phone.slice(1),type:'template',
    template:{name:cfg.name,language:{code:cfg.lang},components:[{
      type:'body',parameters:payload.map(function(s){return {type:'text',text:String(s)};})
    }]}
  };
  try {
    var resp = UrlFetchApp.fetch('https://graph.facebook.com/'+cfg.version+'/'+cfg.id+'/messages',{
      method:'post',contentType:'application/json',muteHttpExceptions:true,
      followRedirects:false,headers:{Authorization:'Bearer '+cfg.token},
      payload:JSON.stringify(data)
    });
    var status = resp.getResponseCode();
    if (status >= 200 && status < 300) {
      var parsed = {};
      try { parsed=JSON.parse(resp.getContentText()); } catch (_) {}
      var mid = parsed.messages && parsed.messages[0] && parsed.messages[0].id;
      return mid ? {state:'accepted',metaId:String(mid).slice(0,250),error:''} :
        {state:'unknown',metaId:'',error:'Meta 2xx response missing message id; check Meta logs'};
    }
    if (status===429) return {state:'retry',error:'Temporary Meta HTTP 429'};
    if (status===408) return {state:'unknown',error:'Meta HTTP 408; request outcome uncertain'};
    if (status>=500) return {state:'unknown',error:'Meta HTTP '+status+'; check whether delivered before retry'};
    return {state:'failed',error:'Meta HTTP '+status+'; check approved template/permissions'};
  } catch (_) {
    return {state:'unknown',error:'Network outcome uncertain; check Meta before manually retrying'};
  }
}

function MZWA_sendQueue_(outbox,props) {
  if (props.MZWA_ENABLED !== 'yes') return {sent:0,disabled:true};
  // The production template is mandatory. Never attempt unrestricted free-form outbound texts.
  MZWA_metaConfig_(props);
  var end=outbox.getLastRow();
  if (end<2) return {sent:0};
  var now=Date.now();
  var data=outbox.getRange(2,1,end-1,MZWA_COLS_.length).getValues();
  var sent=0;
  var max=Math.min(4,Math.max(1,Number(props.MZWA_MAX_PER_RUN)||2));
  data.forEach(function(row,i){
    var sheetRow=i+2;
    var state=String(row[6]);
    var updated=Date.parse(String(row[9]||''));
    if (state==='sending' && (!isFinite(updated) || now-updated>15*60*1000)) {
      row[6]='unknown';row[11]='Interrupted send; verify in Meta before resend';row[9]=new Date().toISOString();
      outbox.getRange(sheetRow,1,1,MZWA_COLS_.length).setValues([row]);
      return;
    }
    if (sent>=max || (state!=='queued' && state!=='retry')) return;
    if (state==='retry' && row[8] && Date.parse(String(row[8]))>now) return;
    var payload;
    try { payload=JSON.parse(String(row[5])); } catch (_) {
      row[6]='failed';row[11]='Invalid payload JSON';row[9]=new Date().toISOString();
      outbox.getRange(sheetRow,1,1,MZWA_COLS_.length).setValues([row]);return;
    }
    if (!Array.isArray(payload) || payload.length!==6) {
      row[6]='failed';row[11]='Template payload must contain 6 fields';row[9]=new Date().toISOString();
      outbox.getRange(sheetRow,1,1,MZWA_COLS_.length).setValues([row]);return;
    }
    row[6]='sending';row[7]=Number(row[7]||0)+1;row[9]=new Date().toISOString();row[11]='';
    outbox.getRange(sheetRow,1,1,MZWA_COLS_.length).setValues([row]);
    SpreadsheetApp.flush();
    var result=MZWA_send_(props,payload);
    row[6]=result.state;row[10]=result.metaId||'';row[11]=result.error||'';row[9]=new Date().toISOString();
    if (result.state==='retry') {
      if (row[7] >= 5) {row[6]='failed';row[11]='Retries exhausted (5)';}
      else row[8]=new Date(Date.now()+Math.pow(2,row[7])*60*1000).toISOString();
    }
    outbox.getRange(sheetRow,1,1,MZWA_COLS_.length).setValues([row]);
    sent++;
  });
  return {sent:sent};
}

function MZWA_process_() {
  return MZWA_lock_(function(){
    var props=PropertiesService.getScriptProperties().getProperties();
    var book=MZWA_book_(props);
    var outbox=MZWA_outbox_(book);
    var cap=MZWA_capture_(book,outbox,props);
    var send=MZWA_sendQueue_(outbox,props);
    return {capture:cap,send:send};
  });
}

/** Manual owner-only single run; safe while sending is disabled. */
function MZWA_runOnce() {
  MZWA_checkOwner_();
  return MZWA_process_();
}

/** Time-based trigger entry point. Validates actual installed trigger UID. */
function MZWA_worker(event) {
  var uid=event && event.triggerUid;
  var valid=uid && ScriptApp.getProjectTriggers().some(function(t){
    return t.getHandlerFunction()==='MZWA_worker' && String(t.getUniqueId())===String(uid);
  });
  if (!valid) throw new Error('Only the installed MZWA_worker trigger may call this handler.');
  return MZWA_process_();
}

/** Install exactly ONE trigger. Run as owner after staging verification. */
function MZWA_installTrigger() {
  var props=MZWA_checkOwner_();
  MZWA_book_(props); MZWA_outbox_(SpreadsheetApp.openById(props.MZ_BOOK));
  var triggers=ScriptApp.getProjectTriggers().filter(function(t){return t.getHandlerFunction()==='MZWA_worker';});
  if (triggers.length>1) throw new Error('Multiple worker triggers found. Inspect them manually.');
  if (triggers.length===0) ScriptApp.newTrigger('MZWA_worker').timeBased().everyMinutes(1).create();
  return {installed:true,existing:triggers.length===1,enabled:props.MZWA_ENABLED==='yes'};
}

/** Remove only this module's trigger. Never touches app's other triggers. */
function MZWA_pauseTrigger() {
  MZWA_checkOwner_();
  var count=0;
  ScriptApp.getProjectTriggers().forEach(function(t){
    if (t.getHandlerFunction()==='MZWA_worker'){ScriptApp.deleteTrigger(t);count++;}
  });
  return {paused:true,deletedTriggers:count};
}

/** Explicit owner-initiated real test; SENDS one WhatsApp message. */
function MZWA_sendTest() {
  var props=MZWA_checkOwner_();
  MZWA_book_(props);
  return MZWA_send_(props,[
    'آزمایش','MZWA-TEST','پیام آزمایشی سیستم نظارت و ارزیابی',
    'مرکز تست','مالک سیستم / آزمایش',MZWA_safe_(props.MZWA_LOGIN_URL,400)
  ]);
}

/** Pure self-test; does not read DB, change records, or call Meta. */
function MZWA_selfTest() {
  var fake={name:'بازدید ساحوی',number:'VIS-1405-0042',district:'ناحیه چهارم',state:'review'};
  var a=MZWA_field_(fake,['name','subject'])==='بازدید ساحوی';
  var b=MZWA_safe_(' a\n b ',30)==='a b';
  var c=Object.keys(MZWA_TRACK_ACTIONS_).indexOf('create')>=0;
  if (!(a&&b&&c)) throw new Error('Self test failed');
  return {ok:true,tests:3,externalCalls:0};
}
