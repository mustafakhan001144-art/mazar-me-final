/**
 * Mazar-ME-Final. Paste as OfficeOps. Do not replace Code.gs.
 * The operational spreadsheet is opened by id. Run finalizeMazarOffice once.
 */

var MAZAR_RELEASE_ = 'Mazar-ME-Final';
var MAZAR_BOOK_ID_ = '1ltPwKEYl5bQbCwog6xUItR8WIdDu5Zwhth77BNy_IfI';

function mazarBook_() {
  var config = config_();
  check_(config.mode === 'demo' ? !!config.book && config.book !== MAZAR_BOOK_ID_ : config.book === MAZAR_BOOK_ID_, 'setup', 'شناسه بانک عملیاتی با تنظیمات سیستم مطابقت ندارد.');
  return SpreadsheetApp.openById(config.book);
}

function mazarEnsureInbox_(book) {
  var sheet = book.getSheetByName('inbox');
  if (!sheet) {
    sheet = book.insertSheet('inbox');
    sheet.appendRow(['at', 'from', 'text', 'state', 'nahia', 'area', 'rating', 'phone']);
  }
  return sheet;
}

function mazarOfficeHealth() {
  mazarRequireAdmin_();
  var book = mazarBook_();
  var need = ['units', 'users', 'letters', 'tasks', 'projects', 'inspections', 'findings', 'decisions', 'complaints', 'inbox'];
  var missing = need.filter(function (name) { return !book.getSheetByName(name); });
  var staff = '';
  try { staff = ScriptApp.getService().getUrl() || ''; } catch (err) { staff = ''; }
  return {
    ok: missing.filter(function (name) { return name !== 'inbox'; }).length === 0,
    release: MAZAR_RELEASE_,
    triggers: mazarTriggerInventory_(),
    bookId: book.getId(),
    bookName: book.getName(),
    bookUrl: book.getUrl(),
    staff: staff,
    citizen: staff ? staff + '?citizen=1&nahia=1' : '',
    missing: missing
  };
}

function finalizeMazarOffice() {
  mazarRequireAdmin_();
  var book = mazarBook_();
  PropertiesService.getScriptProperties().setProperty('mazarBookId', book.getId());
  mazarEnsureInbox_(book);
  if (!book.getSheetByName('form_questions')) {
    book.insertSheet('form_questions').appendRow(['serial', 'id', 'text', 'max', 'ord']);
  }
  mazarReportPhone_();
  installMazarDailyNotices();
  return mazarOfficeHealth();
}

function mazarSaveFormQuestions(payload) {
  mazarRequireAdmin_();
  payload = payload || {};
  var serial = String(payload.serial || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (!serial) throw new Error('شماره فورم لازم است.');
  var book = mazarBook_();
  var sheet = book.getSheetByName('form_questions');
  if (!sheet) {
    sheet = book.insertSheet('form_questions');
    sheet.appendRow(['serial', 'id', 'text', 'max', 'ord']);
  }
  var values = sheet.getDataRange().getValues();
  for (var row = values.length - 1; row >= 1; row--) {
    if (String(values[row][0]) === serial) sheet.deleteRow(row + 1);
  }
  var count = 0;
  (payload.questions || []).forEach(function (question, index) {
    var text = String(question && (question.text || question) || '').trim().slice(0, 180);
    if (!text) return;
    count++;
    sheet.appendRow([serial, String((typeof question === 'object' && question.id) || ('q' + count)), text, Number((typeof question === 'object' && question.max) || 5), count]);
  });
  return {ok: true, count: count};
}

function mazarLoadFormQuestions(serial) {
  ucContext_(['users']);
  serial = String(serial || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  var sheet = mazarBook_().getSheetByName('form_questions');
  if (!sheet || !serial) return {questions: []};
  var values = sheet.getDataRange().getValues();
  var questions = [];
  for (var row = 1; row < values.length; row++) {
    if (String(values[row][0]) !== serial) continue;
    questions.push({id: String(values[row][1] || ''), text: String(values[row][2] || ''), max: Number(values[row][3] || 5)});
  }
  return {questions: questions};
}

function mazarInstallOfficeTriggers() {
  mazarRequireAdmin_();
  var done = [];
  var skipped = [];
  installMazarDailyNotices();
  done.push('mazarDailyOfficeNotices');
  mazarReportPhone_();
  [['installTeamDailyRefresh'], ['MZWA_installTrigger']].forEach(function (item) {
    var name = item[0];
    var fn = globalThis[name];
    if (typeof fn !== 'function') {
      skipped.push(name);
      return;
    }
    try {
      fn();
      done.push(name);
    } catch (err) {
      skipped.push(name);
    }
  });
  return {ok: true, phone: mazarReportPhone_(), done: done, skipped: skipped};
}

function installMazarDailyNotices() {
  mazarRequireAdmin_();
  return locked_(function(){
    var existing=ScriptApp.getProjectTriggers().filter(function(t){return t.getHandlerFunction()==='mazarDailyOfficeNotices';});
    if(existing.length>1)throw new Error('چند محرک برای اطلاع روزانه موجود است؛ محرک‌های مالک را بررسی کنید.');
    if(existing.length===1)return {ok:true,existing:true};
    ScriptApp.newTrigger('mazarDailyOfficeNotices')
      .timeBased()
      .atHour(8)
      .nearMinute(0)
      .everyDays(1)
      .inTimezone('Asia/Kabul')
      .create();
    return {ok: true, hour: 8, zone: 'Asia/Kabul'};
  });
}

function mazarTriggerInventory_(){
  var counts={};
  ScriptApp.getProjectTriggers().forEach(function(t){
    var name=t.getHandlerFunction();
    counts[name]=(counts[name]||0)+1;
  });
  var props=PropertiesService.getScriptProperties();
  return {accountScope:'current installer',counts:counts,
    duplicates:Object.keys(counts).filter(function(k){return counts[k]>1;}),
    noticeAttempt:props.getProperty('mazarNoticeAttempt')||'',
    noticeCompleted:props.getProperty('mazarNoticeDay')||''};
}

function mazarDailyOfficeNotices(event) {
  var installed = event && event.triggerUid && ScriptApp.getProjectTriggers().some(function(trigger){
    return trigger.getHandlerFunction()==='mazarDailyOfficeNotices' && String(trigger.getUniqueId())===String(event.triggerUid);
  });
  if(!installed)mazarRequireAdmin_();
  var config=config_();
  if(config.mode!=='live')return {ok:true,skipped:true};
  return locked_(mazarDeliverDailyNotices_);
}

function mazarDeliverDailyNotices_() {
  var today = Utilities.formatDate(new Date(), 'Asia/Kabul', 'yyyy-MM-dd');
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('mazarNoticeDay') === today) return {ok: true, skipped: true};
  var book = mazarBook_();
  if (!book) throw new Error('این اسکریپت به برگه عملیاتی وصل نیست.');
  var db = readDb_(book.getId(), ['users','units','tasks','letters','requests','receipts','decisions','findings','complaints']).db;
  var digest = mazarNoticeDigest_(db, today);
  // Preserve the overdue digest trigger and WhatsApp policy. Upcoming dates
  // are context in that same email, not a second notification.
  if (!digest.overdue.length) {
    props.setProperty('mazarNoticeDay', today);
    return {ok: true, sent: 0};
  }
  var admins = mazarAdminEmails_(book);
  if (!admins.length) return {ok: false, message: 'ایمیل آمر در برگه users پیدا نشد.'};
  if (props.getProperty('mazarNoticeAttempt') === today) return {ok: false, needsReview: true};
  var appUrl = '';
  try { appUrl = ScriptApp.getService().getUrl() || ''; } catch (ignored) {}
  var message = mazarNoticeMessage_(digest, today, appUrl);
  props.setProperty('mazarNoticeAttempt', today);
  MailApp.sendEmail({to: admins.join(','), subject: message.subject, body: message.body, htmlBody: message.htmlBody});
  try {
    mazarSendWhatsApp_('پیگیری معوق ' + today + '\n' + digest.overdue.slice(0, 15).map(function(item) {
      return item.due + ' · ' + mazarKindLabel_(item.kind) + ' · ' + item.title;
    }).join('\n'));
  } catch (ignored) {}
  props.setProperty('mazarNoticeDay', today);
  return {ok: true, sent: admins.length, items: digest.overdue.length};
}

function mazarNoticeDigest_(loaded, today) {
  var db = withoutTrainingRows_(loaded);
  var todayMs = Date.parse(today + 'T12:00:00Z');
  var units = new Map((db.units || []).map(function(row) { return [row.id, row.name]; }));
  var users = new Map((db.users || []).filter(function(row) {return row.active === 'yes';})
    .map(function(row) {return [row.id, row.name];}));
  var open = function(row) {
    return row && row.id && !['verified','archived','done','closed','draft','cancelled','removed'].includes(String(row.state || ''));
  };
  var letters = new Map((db.letters || []).map(function(row) {return [row.id, row];}));
  var needsLetter = function(row) {
    return open(row) && row.needsAction === 'yes' && letterProgress_(db, row, today)?.needsFollowUp === true;
  };
  var activeTasks = db.tasks.filter(function(row) {
    if (!open(row)) return false;
    var source = row.sourceKind === 'letters' ? letters.get(row.sourceId) : null;
    return !source || needsLetter(source);
  });
  var taskLinks = new Set();
  var seen = new Set();
  var result = {overdue: [], today: [], upcoming: []};
  function add(kind,row) {
    var key = kind + '/' + row.id;
    if (seen.has(key) || (kind !== 'tasks' && taskLinks.has(key))) return;
    var due = mazarIso_(row.due), ms = Date.parse(due+'T12:00:00Z');
    if (!due || !Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10) !== due) return;
    var days = Math.round((ms-todayMs)/86400000);
    if (!Number.isFinite(days) || days > 7) return;
    var text = function(value, cap) {return String(value || '').replace(/\s+/g,' ').trim().slice(0,cap);};
    var title = text(kind === 'letters' ? row.subject || row.number : row.name || row.title, 220);
    if (!title) return;
    seen.add(key);
    result[days < 0 ? 'overdue' : days === 0 ? 'today' : 'upcoming'].push({
      id:row.id, kind:kind, title:title, due:due, days:days, urgent:row.priority==='urgent',
      serial:text(ucSerial_(row),90), unit:text(units.get(row.unit),100), owner:text(users.get(row.owner),100)
    });
  }
  activeTasks.forEach(function(row) {
    add('tasks', row);
    if (seen.has('tasks/'+row.id) && row.sourceKind && row.sourceId) taskLinks.add(row.sourceKind+'/'+row.sourceId);
  });
  db.letters.filter(needsLetter).forEach(r=>add('letters',r));
  ['decisions','findings','complaints'].forEach(function(kind) {
    (db[kind] || []).filter(open).forEach(r=>add(kind,r));
  });
  Object.keys(result).forEach(function(key) {
    result[key].sort(function(a,b) {return Number(b.urgent)-Number(a.urgent) || a.days-b.days || a.serial.localeCompare(b.serial);});
  });
  return result;
}

function mazarNoticeMessage_(digest, today, deployUrl) {
  var clean = function(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function(c) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  };
  var base = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(deployUrl) ? deployUrl : '';
  var dashUrl = base ? base + '?unified=1' : '';
  var itemUrl = function(row) {
    return dashUrl ? dashUrl + '&open=' + encodeURIComponent(row.kind) + '&id=' + encodeURIComponent(row.id) : '';
  };
  var local = function(iso) {try {return solar_(iso) || iso;} catch (err) {return iso;}};
  var sections = [
    {key:'overdue', label:'کارهای معوق', cap:12, color:'#982e24', bg:'#fcece8'},
    {key:'today', label:'مهلت امروز', cap:8, color:'#7b4e08', bg:'#fff1d2'},
    {key:'upcoming', label:'7 روز آینده', cap:8, color:'#1b5b54', bg:'#e8f4f0'}
  ];
  var summary = sections.map(s=>s.label+' '+digest[s.key].length).join(' · ');
  var date = local(today);
  var subject = 'خلاصۀ پیگیری شاروالی مزارشریف | ' + digest.overdue.length + ' معوق | ' + date;
  var text = ['آمریت نظارت و ارزیابی | شاروالی مزارشریف','خلاصۀ روزانۀ پیگیری','تاریخ کابل: '+date+' ('+today+')',summary];
  var html = '<!doctype html><html lang="fa-AF" dir="rtl"><meta charset="utf-8"><body style="margin:0;background:#f1f5f4;color:#163437;">'
    + '<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" dir="rtl" style="background:#f1f5f4;font-family:Tahoma,Arial,sans-serif;line-height:1.75;"><tr><td align="center" style="padding:14px 8px;">'
    + '<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width:640px;background:#fff;border:1px solid #d5e4df;border-radius:12px;overflow:hidden;">'
    + '<tr><td style="background:#143439;color:#fff;padding:22px 18px;text-align:right;">'
    + '<div style="font-size:13px;font-weight:bold;color:#f4d18e;">شاروالی مزارشریف · آمریت نظارت و ارزیابی</div>'
    + '<h1 style="font-size:25px;margin:6px 0;">خلاصۀ روزانۀ پیگیری</h1>'
    + '<div style="font-size:13px;color:#dcf0eb;">تاریخ کابل: <bdi dir="ltr">'+clean(date)+'</bdi> · <bdi dir="ltr">'+clean(today)+'</bdi></div></td></tr>'
    + '<tr><td style="padding:12px 16px 3px;"><table role="presentation" width="100%" cellspacing="4" cellpadding="7"><tr>';
  sections.forEach(function(s) {
    html += '<td width="33%" align="center" bgcolor="'+s.bg+'" style="border-radius:8px;color:'+s.color+';font-size:12px;font-weight:bold;">'
      + '<div style="font-size:22px;">'+digest[s.key].length+'</div>'+s.label+'</td>';
  });
  html += '</tr></table></td></tr>';
  sections.forEach(function(s) {
    var rows = digest[s.key];
    if (!rows.length) return;
    text.push('',s.label+' ('+rows.length+')');
    html += '<tr><td style="padding:10px 16px 2px;"><h2 style="margin:0 0 8px;font-size:17px;color:'+s.color+';">'+s.label+'</h2>';
    rows.slice(0,s.cap).forEach(function(row) {
      var dateInfo=local(row.due);
      var late=row.days<0 ? Math.abs(row.days)+' روز گذشته' : row.days===0 ? 'مهلت امروز' : row.days+' روز مانده';
      var meta=[mazarKindLabel_(row.kind),row.serial,row.unit,row.owner?'مسئول: '+row.owner:'مسئول تعیین نشده'].filter(Boolean).join(' · ');
      var link=itemUrl(row);
      text.push((row.urgent?'[عاجل] ':'')+row.title+' | '+meta+' | '+dateInfo+' | '+late+(link?'\n'+link:''));
      html += '<div style="margin-bottom:7px;padding:8px 10px;background:#f8faf9;border:1px solid #dce8e4;border-radius:7px;">'
        + '<div style="font-size:14px;font-weight:bold;">'+(row.urgent?'<span style="color:#982e24;">عاجل · </span>':'')+clean(row.title)+'</div>'
        + '<div style="font-size:12px;color:#486468;">'+clean(meta)+'</div>'
        + '<div style="font-size:12px;color:'+s.color+';">مهلت: <bdi dir="ltr">'+clean(dateInfo)+'</bdi> · '+clean(late)
        + (link?' · <a style="color:#08665c;font-weight:bold;" href="'+clean(link)+'">باز کردن دوسیه</a>':'')+'</div></div>';
    });
    if (rows.length>s.cap) {
      var more=(rows.length-s.cap)+' مورد دیگر'+(dashUrl?' در داشبورد.':'.');
      text.push(more); html+='<p style="font-size:12px;color:#486468;">'+clean(more)+'</p>';
    }
    html+='</td></tr>';
  });
  if (dashUrl) {
    text.push('','داشبورد نظارت و ارزیابی: '+dashUrl);
    html += '<tr><td style="padding:14px 16px;"><a href="'+clean(dashUrl)+'" style="background:#08665c;color:white;text-decoration:none;padding:9px 16px;border-radius:7px;display:inline-block;font-size:13px;font-weight:bold;">باز کردن داشبورد</a></td></tr>';
  }
  var footer='اطلاع خودکار آمریت نظارت و ارزیابی. دسترسی به دوسیه‌ها تابع صلاحیت حساب شما است.';
  text.push('',footer);
  html += '<tr><td style="border-top:1px solid #dce8e4;padding:10px 16px;font-size:11px;color:#486468;">'+footer+'</td></tr></table></td></tr></table></body></html>';
  return {subject:subject,body:text.join('\n'),htmlBody:html};
}

function unifiedCenterUpdate(payload) {
  // Enforce manager authority on the server, not only in the interface.
  var ctx = mazarRequireAdmin_();
  check_(payload && payload.kind && payload.id && payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data),
    'input', 'درخواست ویرایش ناقص است.');
  var kind = String(payload.kind);
  var id = String(payload.id);
  check_(UC_KINDS_.includes(kind) && Object.prototype.hasOwnProperty.call(REG_, kind),
    'kind', 'بخش مورد نظر معتبر نیست.');
  check_(Number.isSafeInteger(Number(payload.rev)) && Number(payload.rev) > 0,
    'revision', 'نسخه ثبت مشخص نیست. دوسیه را دوباره باز کنید.');
  var nonce = String(payload.nonce || '').trim();
  check_(nonce.length > 0 && nonce.length <= 90, 'input', 'شناسه درخواست معتبر نیست.');
  // Preserve draft state while enforcing revision checks in the canonical writer.
  var currentDb = readDb_(ctx.config.book, ['users', kind]).db;
  var current = (currentDb[kind] || []).find(function(row) { return String(row.id) === id; });
  check_(current, 'missing', 'ثبت پیدا نشد.');
  var editIntent = ['draft','submit'].includes(payload.intent) ? payload.intent :
    (current.state === 'draft' ? 'draft' : 'open');
  // Use the application's canonical audited and revision-checked mutation path.
  // This preserves linked records, validation, audit trails and existing roles.
  var result = rpc({
    action: 'save', kind: kind, id: id, rev: Number(payload.rev),
    nonce: nonce, data: payload.data, files: payload.files == null ? [] : payload.files, intent: editIntent
  });
  check_(result && result.ok === true, (result && result.code) || 'edit',
    (result && result.message) || 'ویرایش موفق نبود.');
  return result.data;
}

function mazarOverdueRows_(book, kind, today) {
  var sheet = book.getSheetByName(kind);
  if (!sheet) return [];
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0].map(function (cell) { return String(cell || '').trim(); });
  var dueCol = headers.indexOf('due');
  var stateCol = headers.indexOf('state');
  var titleCol = headers.indexOf('name');
  if (titleCol < 0) titleCol = headers.indexOf('title');
  if (titleCol < 0) titleCol = headers.indexOf('subject');
  if (dueCol < 0 || titleCol < 0) return [];
  var closed = {archived: 1, verified: 1, done: 1, closed: 1};
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var due = mazarIso_(values[i][dueCol]);
    var state = stateCol >= 0 ? String(values[i][stateCol] || '').toLowerCase() : '';
    if (!due || due >= today || closed[state]) continue;
    var title = String(values[i][titleCol] || '').replace(/\s+/g, ' ').trim();
    if (!title) continue;
    rows.push({title: title, due: due});
  }
  return rows;
}

function mazarAdminEmails_(book) {
  var sheet = book.getSheetByName('users');
  if (!sheet) return [];
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0].map(function (cell) { return String(cell || '').trim(); });
  var emailCol = headers.indexOf('email');
  var roleCol = headers.indexOf('role');
  var activeCol = headers.indexOf('active');
  if (emailCol < 0 || roleCol < 0 || activeCol < 0) return [];
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var email = String(values[i][emailCol] || '').trim();
    var role = roleCol >= 0 ? String(values[i][roleCol] || '').toLowerCase() : 'admin';
    var active = activeCol >= 0 ? String(values[i][activeCol] || '').toLowerCase() : 'yes';
    if (!/^[^\s,@;<>]+@[^\s,@;<>]+\.[^\s,@;<>]+$/.test(email)) continue;
    if (!['yes','true','1'].includes(active)) continue;
    if (!['admin','manager'].includes(role)) continue;
    if (out.indexOf(email) < 0) out.push(email);
  }
  return out;
}

function mazarFoldKey_(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function mazarKindLabel_(kind) {
  var names = {tasks: 'وظیفه', letters: 'مکتوب', decisions: 'فیصله', findings: 'یافته', complaints: 'شکایت'};
  return names[kind] || kind;
}

function mazarIso_(value) {
  if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, 'Asia/Kabul', 'yyyy-MM-dd');
  }
  var text = String(value || '').trim();
  var match = text.match(/^(\d{4})[-\/](\d{2})[-\/](\d{2})/);
  return match ? match[1] + '-' + match[2] + '-' + match[3] : '';
}

function mazarReportPhone_() {
  var props = PropertiesService.getScriptProperties();
  var saved = String(props.getProperty('mazarWhatsAppTo') || '').replace(/[^\d]/g, '');
  if (!saved) {
    saved = '93776001749';
    props.setProperty('mazarWhatsAppTo', saved);
  }
  return saved;
}

function mazarOfficeChannelStatus() {
  mazarRequireAdmin_();
  var props = PropertiesService.getScriptProperties();
  return {
    notifyPhone: mazarReportPhone_(),
    inboundPhone: props.getProperty('mazarWhatsAppIn') || '',
    hasCallKey: !!props.getProperty('mazarCallMeBotKey'),
    hasWebhook: !!props.getProperty('mazarWhatsAppWebhook'),
    hasAgentKey: !!props.getProperty('mazarOpenAiKey')
  };
}

function mazarSaveOfficeChannels(payload) {
  payload = payload || {};
  mazarRequireAdmin_();
  var props = PropertiesService.getScriptProperties();
  if (payload.notifyPhone != null) props.setProperty('mazarWhatsAppTo', String(payload.notifyPhone).replace(/[^\d]/g, ''));
  if (payload.inboundPhone != null) props.setProperty('mazarWhatsAppIn', String(payload.inboundPhone).replace(/[^\d]/g, ''));
  if (payload.webhook) props.setProperty('mazarWhatsAppWebhook', String(payload.webhook).trim());
  if (payload.callmebotKey) props.setProperty('mazarCallMeBotKey', String(payload.callmebotKey).trim());
  if (payload.openaiKey) props.setProperty('mazarOpenAiKey', String(payload.openaiKey).trim());
  return mazarOfficeChannelStatus();
}

function mazarNotifyOffice(text) {
  mazarRequireAdmin_();
  var sent = mazarSendWhatsApp_(String(text || '').slice(0, 700));
  return {ok: true, sent: sent ? 1 : 0};
}

function mazarPushDailyDigestToWhatsApp() {
  mazarRequireAdmin_();
  var book = mazarBook_();
  var today = Utilities.formatDate(new Date(), 'Asia/Kabul', 'yyyy-MM-dd');
  var lines = [];
  var seen = {};
  ['tasks', 'letters', 'decisions', 'findings', 'complaints'].forEach(function (kind) {
    mazarOverdueRows_(book, kind, today).forEach(function (row) {
      var key = mazarFoldKey_(row.title) + '|' + row.due;
      if (seen[key]) return;
      seen[key] = 1;
      lines.push(row.due + ' ' + row.title);
    });
  });
  if (!lines.length) return {sent: 0, total: 0};
  var sent = mazarSendWhatsApp_('خلاصه پیگیری ' + today + '\n' + lines.slice(0, 20).join('\n'));
  if (!sent) throw new Error('شماره گزارش یا کلید واتساپ در مدیریت سیستم ذخیره نشده است.');
  return {sent: 1, total: lines.length};
}

function mazarShareVisitPlanToWhatsApp(limit) {
  mazarRequireAdmin_();
  var book = mazarBook_();
  var sheet = book && book.getSheetByName('projects');
  if (!sheet) throw new Error('برگه پروژه‌ها پیدا نشد.');
  var values = sheet.getDataRange().getValues();
  var headers = values[0].map(function (cell) { return String(cell || '').trim(); });
  var nameCol = headers.indexOf('name');
  if (nameCol < 0) nameCol = headers.indexOf('title');
  var latCol = headers.indexOf('latitude');
  var lngCol = headers.indexOf('longitude');
  var lines = [];
  var max = Math.max(1, Math.min(12, Number(limit) || 8));
  for (var i = 1; i < values.length && lines.length < max; i++) {
    var lat = latCol >= 0 ? values[i][latCol] : '';
    var lng = lngCol >= 0 ? values[i][lngCol] : '';
    if (!lat || !lng) continue;
    lines.push(String(values[i][nameCol] || 'پروژه') + ' · ' + lat + ',' + lng);
  }
  if (!lines.length) throw new Error('پروژه‌ای با مختصات برای اشتراک پیدا نشد.');
  var sent = mazarSendWhatsApp_('برنامه بازدید\n' + lines.join('\n'));
  if (!sent) throw new Error('شماره گزارش یا کلید واتساپ در مدیریت سیستم ذخیره نشده است.');
  return {sent: 1, total: lines.length};
}

function mazarRandomBytes_(count) {
  var out = [];
  while (out.length < count) {
    Utilities.getUuid().replace(/-/g, '').match(/.{2}/g).forEach(function (hex) {
      if (out.length < count) out.push(parseInt(hex, 16));
    });
  }
  return out;
}

function mazarKeyBytes_(b64) {
  var raw = Utilities.base64Decode(b64);
  var out = [];
  for (var i = 0; i < raw.length; i++) out.push(raw[i] & 255);
  return out;
}

function mazarMasterKey_() {
  var props = PropertiesService.getScriptProperties();
  var saved = props.getProperty('mazarDataKey');
  if (!saved) {
    saved = Utilities.base64Encode(mazarRandomBytes_(64));
    props.setProperty('mazarDataKey', saved);
  }
  return mazarKeyBytes_(saved);
}

function mazarSealText_(text) {
  return MZCIPHER.seal(String(text), mazarMasterKey_(), mazarRandomBytes_(16));
}

function mazarOpenText_(token) {
  return MZCIPHER.open(token, mazarMasterKey_());
}

function mazarCitizenArm() {
  var key = Utilities.base64Encode(mazarRandomBytes_(64));
  var id = Utilities.getUuid();
  CacheService.getScriptCache().put('mzarm-' + id, key, 600);
  return {id: id, key: key};
}

function mazarReadInbox() {
  mazarRequireAdmin_();
  var book = mazarBook_();
  var sheet = book && book.getSheetByName('inbox');
  if (!sheet || sheet.getLastRow() < 2) return {rows: []};
  var values = sheet.getDataRange().getValues();
  var headers = values[0].map(function (cell) { return String(cell || '').trim(); });
  var atCol = headers.indexOf('at');
  var textCol = Math.max(headers.indexOf('text'), 2);
  var nahiaCol = headers.indexOf('nahia');
  var areaCol = headers.indexOf('area');
  var rows = [];
  for (var i = values.length - 1; i >= 1 && rows.length < 30; i--) {
    var cell = String(values[i][textCol] || '');
    var text = cell;
    var phone = '';
    if (cell.indexOf('v1.') === 0) {
      try {
        var opened = JSON.parse(mazarOpenText_(cell));
        text = opened.details || '';
        phone = opened.phone || '';
      } catch (err) {
        text = 'این ردیف باز نشد.';
      }
    }
    rows.push({
      at: atCol >= 0 ? String(values[i][atCol] || '') : '',
      nahia: nahiaCol >= 0 ? String(values[i][nahiaCol] || '') : '',
      area: areaCol >= 0 ? String(values[i][areaCol] || '') : '',
      text: text,
      phone: phone
    });
  }
  return {rows: rows};
}

function mazarRecordIncoming(text) {
  mazarRequireAdmin_();
  return mazarRecordIncoming_(text);
}

function mazarRecordIncoming_(text) {
  var message = String(text || '').trim();
  if (message.length < 4) throw new Error('متن پیام رسیده را بنویسید.');
  var book = mazarBook_();
  if (!book) throw new Error('برگه عملیاتی پیدا نشد.');
  var sheet = book.getSheetByName('inbox');
  if (!sheet) {
    sheet = book.insertSheet('inbox');
    sheet.appendRow(['at', 'from', 'text', 'state', 'nahia', 'area', 'rating', 'phone']);
  }
  var from = PropertiesService.getScriptProperties().getProperty('mazarWhatsAppIn') || '';
  sheet.appendRow([new Date().toISOString(), from, mazarSealText_(JSON.stringify({details: message.slice(0, 2000), phone: ''})), 'enc', '', '', '', '']);
  try { mazarSendWhatsApp_('پیام جدید در صندوق رمزشده ثبت شد.'); } catch (ignored) {}
  return {ok: true};
}

function mazarAskOfficeAgent(question) {
  mazarRequireAdmin_();
  var q = String(question || '').trim();
  if (q.length < 4) throw new Error('سوال را کمی واضح‌تر بنویسید.');
  var key = PropertiesService.getScriptProperties().getProperty('mazarOpenAiKey');
  if (!key) throw new Error('کلید OpenAI در مدیریت سیستم ذخیره نشده است.');
  var response = UrlFetchApp.fetch('https://api.openai.com/v1/chat/completions', {
    method: 'post',
    contentType: 'application/json',
    headers: {Authorization: 'Bearer ' + key},
    muteHttpExceptions: true,
    payload: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature: 0.2,
      max_tokens: 700,
      messages: [
        {role: 'system', content: 'You assist the Monitoring and Evaluation office of Mazar-i-Sharif municipality. Reply in Dari Persian, short and practical. Help draft a follow-up, summarize a note, or name the next staff step. Never claim a record was approved or closed. Never invent an official letter number.'},
        {role: 'user', content: q.slice(0, 4000)}
      ]
    })
  });
  var code = response.getResponseCode();
  var json = {};
  try { json = JSON.parse(response.getContentText() || '{}'); } catch (err) { json = {}; }
  if (code < 200 || code >= 300) throw new Error('رابط هوشمند پاسخ نداد. کلید یا اتصال را بررسی کنید.');
  var answer = json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content;
  if (!answer) throw new Error('پاسخ خالی بود.');
  return {answer: String(answer).slice(0, 4000)};
}

function mazarStaffLink() {
  var url = '';
  try { url = ScriptApp.getService().getUrl() || ''; } catch (err) { url = ''; }
  return {staff: url, citizen: url ? url + '?citizen=1&nahia=1' : ''};
}

function mazarCitizenSubmit(payload) {
  payload = payload || {};
  var details = '';
  var phone = '';
  if (payload.seal && payload.id) {
    var armed = CacheService.getScriptCache().get('mzarm-' + payload.id);
    if (!armed) throw new Error('مهلت فورم تمام شد. صفحه را تازه کنید.');
    CacheService.getScriptCache().remove('mzarm-' + payload.id);
    var packed = JSON.parse(MZCIPHER.open(String(payload.seal), mazarKeyBytes_(armed)));
    details = String(packed.details || '');
    phone = String(packed.phone || '');
  } else {
    details = String(payload.details || '');
    phone = String(payload.phone || '');
  }
  details = details.replace(/\s+/g, ' ').trim();
  if (details.length < 8 || details.length > 800) throw new Error('شرح پیام را بین ۸ و ۸۰۰ حرف بنویسید.');
  var nahia = String(payload.nahia || '').replace(/[^\d]/g, '').slice(0, 2);
  var area = String(payload.area || '').replace(/[<>]/g, '').trim().slice(0, 40);
  var rating = String(payload.rating || '').replace(/[^\d]/g, '').slice(0, 1);
  phone = phone.replace(/[^\d+]/g, '').slice(0, 15);
  var book = mazarBook_();
  if (!book) throw new Error('ثبت پیام فعلاً ممکن نیست.');
  var sheet = book.getSheetByName('inbox');
  if (!sheet) {
    sheet = book.insertSheet('inbox');
    sheet.appendRow(['at', 'from', 'text', 'state', 'nahia', 'area', 'rating', 'phone']);
  }
  sheet.appendRow([new Date().toISOString(), 'citizen', mazarSealText_(JSON.stringify({details: details, phone: phone})), 'enc', nahia, area, rating, '']);
  try { mazarSendWhatsApp_('پیام جدید شهروند ناحیه ' + (nahia || '—') + ' در صندوق رمزشده ثبت شد.'); } catch (ignored) {}
  return {ok: true};
}

function mazarReceiveWhatsAppPost_(e) {
  var body = {};
  try { body = JSON.parse(e && e.postData && e.postData.contents || '{}'); } catch (err) { body = {}; }
  var expected = PropertiesService.getScriptProperties().getProperty('mazarWebhookToken');
  var token = (e && e.parameter && e.parameter.token) || (body && body.token);
  if (!expected || typeof token !== 'string' || token !== expected) {
    return ContentService.createTextOutput(JSON.stringify({ok: false, error: 'unauthorized'})).setMimeType(ContentService.MimeType.JSON);
  }
  var text = body.text || body.Body || body.message || '';
  if (!text) {
    return ContentService.createTextOutput(JSON.stringify({ok: false})).setMimeType(ContentService.MimeType.JSON);
  }
  mazarRecordIncoming_(text);
  return ContentService.createTextOutput(JSON.stringify({ok: true})).setMimeType(ContentService.MimeType.JSON);
}

function mazarSendWhatsApp_(text) {
  if(config_().mode!=='live')return false;
  text = String(text || '').trim();
  if (!text) return false;
  var props = PropertiesService.getScriptProperties();
  var phone = mazarReportPhone_();
  var key = props.getProperty('mazarCallMeBotKey') || '';
  var hook = props.getProperty('mazarWhatsAppWebhook') || '';
  var sent = false;
  if (hook) {
    var res = UrlFetchApp.fetch(hook, {
      method: 'post',
      contentType: 'application/json',
      muteHttpExceptions: true,
      payload: JSON.stringify({phone: phone, text: text})
    });
    if (res.getResponseCode() >= 200 && res.getResponseCode() < 300) sent = true;
  }
  if (phone && key) {
    var url = 'https://api.callmebot.com/whatsapp.php?phone=' + encodeURIComponent(phone) + '&text=' + encodeURIComponent(text) + '&apikey=' + encodeURIComponent(key);
    var res = UrlFetchApp.fetch(url, {muteHttpExceptions: true});
    if (res.getResponseCode() >= 200 && res.getResponseCode() < 300) sent = true;
  }
  return sent;
}

function mazarRequireAdmin_() {
  // Fail closed on missing identity, inactive account, or non-manager roles.
  var ctx = ucContext_(['users']);
  check_(ctx && ctx.user && isManager_(ctx.user), 'access', 'این عملیات فقط برای آمر سیستم مجاز است.');
  return ctx;
}


function mazarPick_(row, keys) {
  for (var i = 0; i < keys.length; i++) {
    if (row[keys[i]] != null && String(row[keys[i]]).trim() !== '') return row[keys[i]];
  }
  return '';
}

function mazarTable_(book, name) {
  var sheet = book.getSheetByName(name);
  if (!sheet) return [];
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0].map(function (cell) { return String(cell || '').trim(); });
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = {};
    var blank = true;
    for (var c = 0; c < headers.length; c++) {
      if (!headers[c]) continue;
      var value = values[r][c];
      if (Object.prototype.toString.call(value) === '[object Date]') value = Utilities.formatDate(value, 'Asia/Kabul', 'yyyy-MM-dd');
      row[headers[c]] = value;
      if (String(value || '').trim()) blank = false;
    }
    if (!blank) rows.push(row);
  }
  return rows;
}

function mazarCommandBoard() {
  var ctx = ucContext_(['users']);
  check_(ctx && ctx.user, 'access', 'Sign-in is required.');
  var book = mazarBook_();
  var names = {};
  mazarTable_(book, 'users').forEach(function (row) {
    names[String(mazarPick_(row, ['id', 'ID']))] = String(mazarPick_(row, ['name', 'Name']) || '');
  });
  var tasks = mazarTable_(book, 'tasks').map(function (row) {
    var owner = String(mazarPick_(row, ['owner', 'Owner', 'assigned']));
    return {
      id: String(mazarPick_(row, ['id', 'ID'])),
      rev: Number(mazarPick_(row, ['rev', 'revision']) || 1),
      name: String(mazarPick_(row, ['name', 'title', 'subject']) || ''),
      ownerId: owner,
      ownerName: names[owner] || owner || 'Unassigned',
      due: mazarIso_(mazarPick_(row, ['due', 'deadline'])),
      state: String(mazarPick_(row, ['state', 'status']) || ''),
      unit: String(mazarPick_(row, ['unit', 'unitName']) || '')
    };
  }).filter(function (row) { return row.id && row.name; });
  var projects = mazarTable_(book, 'projects').map(function (row) {
    return {
      id: String(mazarPick_(row, ['id', 'ID'])),
      rev: Number(mazarPick_(row, ['rev', 'revision']) || 1),
      serial: String(mazarPick_(row, ['serial', 'code']) || ''),
      name: String(mazarPick_(row, ['name', 'title']) || ''),
      state: String(mazarPick_(row, ['state', 'status']) || ''),
      unit: String(mazarPick_(row, ['unit', 'unitName']) || ''),
      district: String(mazarPick_(row, ['district', 'nahia']) || ''),
      budget: String(mazarPick_(row, ['budget', 'amount']) || ''),
      planned: String(mazarPick_(row, ['progress', 'planned']) || ''),
      reported: String(mazarPick_(row, ['reported']) || ''),
      verified: String(mazarPick_(row, ['verified']) || ''),
      updated: mazarIso_(mazarPick_(row, ['updated', 'updatedAt', 'date']))
    };
  }).filter(function (row) { return row.id && row.name; });
  var audit = mazarTable_(book, 'MZ_Activity_Log').slice(-20).map(function (row) {
    return {at: String(mazarPick_(row, ['at']) || ''), actor: String(mazarPick_(row, ['actor']) || ''), action: String(mazarPick_(row, ['action']) || ''), note: String(mazarPick_(row, ['note']) || ''), id: String(mazarPick_(row, ['id']) || '')};
  });
  var people = mazarTable_(book, 'users').map(function (row) {
    var id = String(mazarPick_(row, ['id', 'ID']) || '');
    var name = String(mazarPick_(row, ['name', 'Name']) || '');
    return id && name ? {id: id, name: name} : null;
  }).filter(Boolean);
  return {preview: false, people: people, tasks: tasks, projects: projects, audit: audit, kpis: {waste: null, located: null, openFindings: 0, closedFindings: 0, withCause: 0}};
}

function mazarAdminRemoveRecord() {
  mazarRequireAdmin_();
  // The previous shortcut treated archive as a normal edit and could overwrite
  // unrelated fields after writing a false removal log. Use canonical archive.
  check_(false, 'state', 'حذف مستقیم در دسترس نیست. از آرشیف دوسیۀ تأییدشده استفاده کنید.');
}

/** Evaluation requests use the canonical letter register; no separate database. */
function mazarEvalConfig_(input) {
  check_(input && typeof input === 'object' && !Array.isArray(input), 'input', 'تنظیمات نامعتبر است.');
  var result = {};
  ['periods', 'dueDays', 'docTypes'].forEach(function(key) {
    var list = input[key];
    check_(Array.isArray(list) && list.length >= 1 && list.length <= 30, 'input', 'هر فهرست باید 1 تا 30 گزینه داشته باشد.');
    var seen = new Set();
    result[key] = list.map(function(row) {
      var id = row && typeof row.id === 'string' ? row.id.trim() : '';
      var name = row && typeof row.name === 'string' ? ascii_(row.name.trim()) : '';
      check_(/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(id) && name && name.length <= 80 &&
        !/[\r\n]/.test(name) && !seen.has(id.toLowerCase()), 'input', 'شناسه و نام یکتا برای هر گزینه لازم است.');
      if (key === 'dueDays') check_(id === 'custom' || (/^[1-9]\d{0,2}$/.test(id) && Number(id) <= 365),
        'date', 'مهلت باید 1 تا 365 روز یا تاریخ مشخص باشد.');
      seen.add(id.toLowerCase());
      return {id: id, name: name};
    });
  });
  return result;
}

function mazarEvalReadConfig_() {
  var raw = PropertiesService.getScriptProperties().getProperty('mazarEvalSettings');
  if (!raw) return mazarEvalConfig_({
    periods: ['اول','دوم','سوم','چهارم'].map(function(label, i) {
      return {id: '1405-Q' + (i + 1), name: 'ربع ' + label + ' 1405'};
    }),
    dueDays: ['2','3','5','7','custom'].map(function(id) {
      return {id: id, name: id === 'custom' ? 'تاریخ مشخص' : id + ' روز'};
    }),
    docTypes: [{id:'maktob',name:'مکتوب رسمی'},{id:'excel',name:'نسخۀ نرم اکسل'},
      {id:'pdf',name:'نسخۀ امضاشده'},{id:'photo',name:'عکس با تاریخ و موقعیت'},{id:'drawing',name:'نقشه'}]
  });
  var parsed;
  try { parsed = JSON.parse(raw); }
  catch (err) { check_(false, 'settings', 'تنظیمات ارزیابی قابل خواندن نیست. به آمر اطلاع دهید.'); }
  return mazarEvalConfig_(parsed);
}

function mazarEvalSources_(ctx) {
  var rows = (ctx.db.units || []).filter(function(row) {
    return row && row.id && row.name && !['draft','archived'].includes(row.state) &&
      (ctx.user.role !== 'department' || row.id === ctx.user.unit);
  });
  if (['admin','expert'].includes(ctx.user.role) && rows.some(function(row) {return row.type === 'district';})) {
    rows = rows.concat(DISTRICT_GROUP_);
  }
  return rows.map(function(row) {return {id:row.id, name:ascii_(row.name)};});
}

function mazarEvalSettings() {
  var ctx = ucContext_(['users','units']);
  return Object.assign(mazarEvalReadConfig_(), {
    sources: mazarEvalSources_(ctx), today: ctx.now.today
  });
}

function mazarEvalSaveSettings(input) {
  mazarRequireAdmin_();
  var raw = JSON.stringify(mazarEvalConfig_(input));
  check_(Utilities.newBlob(raw).getBytes().length <= 8500, 'size', 'حجم تنظیمات زیاد است؛ نام گزینه‌ها را کوتاه کنید.');
  PropertiesService.getScriptProperties().setProperty('mazarEvalSettings', raw);
  return {ok:true};
}

function mazarEvalCreateRequest(input) {
  var ctx = ucContext_(['users','units']);
  check_(ctx.user && writable_(ctx.db, ctx.user, 'letters', null),
    'access', 'این حساب مجاز به ثبت مکتوب نیست.');
  var body = input || {};
  var settings = mazarEvalReadConfig_();
  var source = mazarEvalSources_(ctx).find(function(row) {return row.id === body.source;});
  var period = settings.periods.find(function(row) {return row.id === body.period;});
  var term = settings.dueDays.find(function(row) {return row.id === body.due;});
  check_(source && period && term, 'required', 'مرجع، دوره و مهلت معتبر را انتخاب کنید.');
  check_(typeof body.nonce === 'string' && /^[A-Za-z0-9_-]{16,90}$/.test(body.nonce), 'input', 'شناسۀ ثبت نامعتبر است.');
  var base = mazarEvalIsoDate_(body.today);
  check_(base <= ctx.now.today, 'date', 'تاریخ مبنای درخواست نامعتبر است.');
  var exact = term.id === 'custom';
  var deadline = exact ? mazarEvalIsoDate_(body.exactDue) : dayOffset_(base, Number(term.id));
  check_(deadline >= base, 'date', 'مهلت نباید پیش از تاریخ مبنا باشد.');
  check_(typeof body.items === 'string' && body.items.length <= 4400, 'input', 'فهرست اسناد نامعتبر است.');
  var items = body.items.split(/\r?\n/).map(function(x) { return ascii_(x.trim()); }).filter(Boolean);
  check_(items.length > 0 && items.length <= 20 && items.every(function(x) {return x.length <= 220;}),
    'required', '1 تا 20 سند را بنویسید، هر سند در یک سطر و حداکثر 220 حرف.');
  var formats = body.formats || [];
  check_(Array.isArray(formats) && formats.length <= settings.docTypes.length &&
    new Set(formats).size === formats.length && formats.every(function(id) {
      return settings.docTypes.some(function(row) { return row.id === id; });
    }), 'input', 'قالب سند نامعتبر است.');
  var labels = settings.docTypes.filter(function(row) {return formats.indexOf(row.id) >= 0;})
    .map(function(row) {return row.name;});
  var note = body.note == null ? '' : body.note;
  check_(typeof note === 'string' && note.length <= 1000, 'size', 'یادداشت باید حداکثر 1000 حرف باشد.');
  var details = ['دورۀ ارزیابی: ' + period.name,
    'درخواست از طریق مکتوب رسمی و دریافت نسخۀ نرم.'].concat(labels.length ? ['قالب ضمیمه: ' + labels.join('، ')] : [])
    .concat(note.trim() ? [note.trim()] : []).join('\n');
  check_(details.length <= 2400, 'size', 'متن مکتوب بیش از حد طولانی است.');
  var reply = rpc({
    action: 'save', kind: 'letters', intent: 'draft', nonce: body.nonce,
    data: {direction:'outgoing', unit:source.id, other:source.name, subject:'درخواست اسناد / ' + period.name,
      needsAction:'yes', due:deadline, details:details},
    workflow: {type:'dispatch',items:items.map(function(name) {return {name:name};})},
    files: []
  });
  check_(reply && reply.ok && reply.data && reply.data.row, (reply && reply.code) || 'save',
    (reply && reply.message) || 'ثبت مکتوب تأیید نشد.');
  var row = reply.data.row;
  return {id:row.id, serial:row.serial || row.id, due:deadline, replayed:!!reply.data.replayed};
}

function mazarEvalIsoDate_(value) {
  check_(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value), 'date', 'تاریخ معتبر را انتخاب کنید.');
  return parseDate_(value, 'gregorian');
}


/* MAZAR collection workbook bridge: manager-only, read-only, no operational writes. */
const MZ_COLLECTION_BOOK_ID_ = '1-wKC_j54K9QajCRpHxvK69jNSo8FmCuQnqBxU4yZ5Js';
const MZ_COLLECTION_REGISTER_ = ['کود مرجع','مرجع','شناسه فایل','لینک اختصاصی','حساب مجاز','وضعیت','نمبر مکتوب','مهلت تسلیمی','آخرین انتقال','تعداد رکورد','تاریخ قطع دسترسی','شناسه آرشیف','ملاحظات','شناسه آخرین انتقال','عملیات آمر'];
const MZ_COLLECTION_RAW_ = ['کود مرجع','نام مرجع','کود مجموعه','نام ورق','شماره ردیف منبع','شناسه انتقال','زمان انتقال','محتوا JSON','شناسه فایل منبع','وضعیت بررسی'];
const MZ_COLLECTION_DICT_ = ['کود مجموعه','نام ورق','شماره ستون','نام فیلد'];
function mzCollectionReadBook_() {
  mazarRequireAdmin_(); // Existing V2 server-side role and session check, never effective-user fallback.
  return SpreadsheetApp.openById(MZ_COLLECTION_BOOK_ID_);
}
function mzCollectionSheet_(book,name,headers) {
  const sh=book.getSheetByName(name);
  if(!sh || JSON.stringify(sh.getRange(1,1,1,headers.length).getDisplayValues()[0])!==JSON.stringify(headers)) throw new Error('ساختار بانک جمع‌آوری معلومات مطابقت ندارد: '+name);
  return sh;
}
function mzCollectionRegister_(book) {
  const sh=mzCollectionSheet_(book,'درخواست‌ها',MZ_COLLECTION_REGISTER_);
  if(sh.getLastRow()!==31) throw new Error('فهرست مراجع باید دارای 30 رکورد باشد.');
  const seen=new Set(), files=new Set();
  const sources=sh.getRange(2,1,30,15).getDisplayValues().map((r,i)=>{
    const code=r[0],file=r[2],rawCount=r[9],count=rawCount===''?null:Number(rawCount.replace(/,/g,''));
    if(!/^(U(0[1-9]|1[0-8])|N(0[1-9]|1[0-2]))$/.test(code)||seen.has(code)||!file||files.has(file)||!r[1]||(count!==null&&(!Number.isSafeInteger(count)||count<0))) throw new Error('ثبت نامعتبر مرجع: '+(i+2));
    seen.add(code); files.add(file);
    if((count!==null&&count>0&&!r[13])||(r[13]&&count===null)) throw new Error('شناسه انتقال و تعداد رکورد مطابقت ندارد: '+code);
    return {code,name:r[1],file,status:r[5],letter:r[6],deadline:r[7],lastSync:r[8],count,revoked:r[10],snapshot:r[13],hasAccount:!!r[4],phase:code[0]==='U'?1:2};
  });
  return sources;
}
function mzCollectionSchema_(book,code) {
  const sh=mzCollectionSheet_(book,'فرهنگ فیلدها',MZ_COLLECTION_DICT_),n=sh.getLastRow()-1;
  if(n<1||n>5000) throw new Error('فرهنگ فیلدها نامعتبر است.');
  const group=code[0]==='N'?'U19':code;
  const sets=new Map();
  sh.getRange(2,1,n,4).getDisplayValues().forEach(r=>{
    if(!r[0].startsWith(group+'T')) return;
    if(!/^U\d{2}T\d{2}$/.test(r[0])||!r[1]||!r[3]||!/^\d+$/.test(r[2])) throw new Error('فیلد نامعتبر: '+r[0]);
    if(!sets.has(r[0]))sets.set(r[0],{id:r[0],name:r[1],fields:[]});
    const t=sets.get(r[0]);const pos=Number(r[2]);
    if(t.name!==r[1]||pos<1||pos>100||t.fields.some(f=>f.pos===pos))throw new Error('ترتیب فیلد نامعتبر: '+r[0]);
    t.fields.push({pos,name:r[3]});
  });
  if(!sets.size) throw new Error('جدول مربوط به این مرجع یافت نشد.');
  return Array.from(sets.values()).map(t=>{
    t.fields.sort((a,b)=>a.pos-b.pos);
    if(t.fields.some((f,i)=>f.pos!==i+1))throw new Error('ستون ناقص: '+t.id);
    const all=t.fields.map(f=>f.name),unique=Array.from(new Set(all));
    return {id:t.id,name:t.name,fields:unique,duplicateLabels:all.length!==unique.length};
  });
}
function mzCollectionPublicSource_(s) {
  // Explicit projection: no account address, spreadsheet ID, archive ID or snapshot token in summary.
  return {code:s.code,name:s.name,status:s.status,letter:s.letter,deadline:s.deadline,lastSync:s.lastSync,count:s.count,hasAccount:s.hasAccount,phase:s.phase,received:!!s.snapshot,revoked:s.revoked};
}
function mazarCollectionOverview() {
  const book=mzCollectionReadBook_(),sources=mzCollectionRegister_(book);
  const phase=sources.filter(s=>s.phase===1),districts=sources.filter(s=>s.phase===2);
  return {sources:sources.map(mzCollectionPublicSource_),summary:{departments:phase.length,districts:districts.length,access:phase.filter(s=>s.status==='دسترسی داده شد').length,received:phase.filter(s=>s.snapshot).length,archived:phase.filter(s=>s.status==='مسدود و آرشیف شد').length,records:phase.reduce((a,s)=>a+(s.snapshot&&s.count!==null?s.count:0),0)},readAt:Utilities.formatDate(new Date(),'Asia/Kabul','yyyy-MM-dd HH:mm:ss')};
}
function mazarCollectionDatasets(code) {
  const book=mzCollectionReadBook_(),s=mzCollectionRegister_(book).find(x=>x.code===String(code));
  if(!s)throw new Error('مرجع نامعتبر است.');
  return {source:mzCollectionPublicSource_(s),datasets:mzCollectionSchema_(book,s.code)};
}
function mazarCollectionRecords(input) {
  const book=mzCollectionReadBook_(),arg=input||{};
  const s=mzCollectionRegister_(book).find(x=>x.code===String(arg.code));
  if(!s)throw new Error('مرجع نامعتبر است.');
  const t=mzCollectionSchema_(book,s.code).find(x=>x.id===String(arg.dataset));
  if(!t)throw new Error('جدول متعلق به این مرجع نیست.');
  const offset=Number(arg.offset||0);
  if(!Number.isSafeInteger(offset)||offset<0||offset>50000)throw new Error('شماره صفحه نامعتبر است.');
  const limit=20,result={source:mzCollectionPublicSource_(s),dataset:t,rows:[],total:0,offset,limit};
  if(!s.snapshot||s.count===0)return result;
  if(s.count>50000)throw new Error('حجم انتقال بیش از حد بررسی مستقیم است؛ از بانک مرکزی استفاده کنید.');
  const sh=mzCollectionSheet_(book,'بانک معلومات',MZ_COLLECTION_RAW_),n=sh.getLastRow()-1;
  if(n<1)throw new Error('انتقال ثبت شده اما معلومات یافت نشد.');
  // Snapshot writes are contiguous, and old snapshots remain in the private history.
  const hits=sh.getRange(2,6,n,1).createTextFinder(s.snapshot).matchEntireCell(true).matchCase(true).useRegularExpression(false).findAll();
  if(hits.length!==s.count)throw new Error('تعداد معلومات انتقال‌شده با فهرست مطابقت ندارد؛ دوباره انتقال دهید.');
  const locations=hits.map(r=>r.getRow()).sort((a,b)=>a-b);
  if(locations.some((v,i)=>v!==locations[0]+i))throw new Error('ردیف‌های انتقال پیوسته نیستند.');
  const keys=sh.getRange(locations[0],1,locations.length,3).getDisplayValues(),matches=[];
  keys.forEach((v,i)=>{if(v[0]!==s.code||v[1]!==s.name)throw new Error('مرجع انتقال مطابقت ندارد.');if(v[2]===t.id)matches.push(locations[i]);});
  result.total=matches.length;
  for(const row of matches.slice(offset,offset+limit)){
    const r=sh.getRange(row,1,1,10).getDisplayValues()[0];
    if(r[0]!==s.code||r[2]!==t.id||r[3]!==t.name||r[5]!==s.snapshot||r[8]!==s.file)throw new Error('هویت رکورد با منبع مطابقت ندارد.');
    let payload;
    try{payload=JSON.parse(r[7]);}catch(err){throw new Error('محتوای رکورد نامعتبر: '+r[4]);}
    if(!payload||typeof payload!=='object'||Array.isArray(payload))throw new Error('محتوای رکورد نامعتبر.');
    const values=t.fields.map(h=>Object.prototype.hasOwnProperty.call(payload,h)?String(payload[h]==null?'':payload[h]).slice(0,2000):'');
    result.rows.push({sourceRow:r[4],synced:r[6],values});
  }
  // Reject a race with the collector publishing a newer snapshot.
  const current=mzCollectionRegister_(book).find(x=>x.code===s.code);
  if(!current||current.snapshot!==s.snapshot)throw new Error('انتقال جدید رسیده است؛ صفحه را تازه‌سازی نمایید.');
  return result;
}
