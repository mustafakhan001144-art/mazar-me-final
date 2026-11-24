/**
 * Mazar-ME-Final. Paste as OfficeOps. Do not replace Code.gs.
 * The operational spreadsheet is opened by id. Run finalizeMazarOffice once.
 */

var MAZAR_RELEASE_ = 'Mazar-ME-Final';
var MAZAR_BOOK_ID_ = '1ltPwKEYl5bQbCwog6xUItR8WIdDu5Zwhth77BNy_IfI';

function mazarBook_() {
  var props = PropertiesService.getScriptProperties();
  var saved = String(props.getProperty('mazarBookId') || '');
  var id = saved || MAZAR_BOOK_ID_;
  try {
    var opened = SpreadsheetApp.openById(id);
    if (opened) return opened;
  } catch (err) {}
  var active = SpreadsheetApp.getActive();
  if (active) return active;
  throw new Error('اتصال به پایگاه شاروالی برقرار نشد.');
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
  var book = mazarBook_();
  var need = ['units', 'users', 'letters', 'tasks', 'projects', 'inspections', 'findings', 'decisions', 'complaints', 'inbox'];
  var missing = need.filter(function (name) { return !book.getSheetByName(name); });
  var staff = '';
  try { staff = ScriptApp.getService().getUrl() || ''; } catch (err) { staff = ''; }
  return {
    ok: missing.filter(function (name) { return name !== 'inbox'; }).length === 0,
    release: MAZAR_RELEASE_,
    bookId: book.getId(),
    bookName: book.getName(),
    bookUrl: book.getUrl(),
    staff: staff,
    citizen: staff ? staff + '?citizen=1&nahia=1' : '',
    missing: missing
  };
}

function finalizeMazarOffice() {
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
    sheet.appendRow([serial, String(question.id || ('q' + count)), text, Number(question.max || 5), count]);
  });
  return {ok: true, count: count};
}

function mazarLoadFormQuestions(serial) {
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
  var done = [];
  var skipped = [];
  installMazarDailyNotices();
  done.push('mazarDailyOfficeNotices');
  mazarReportPhone_();
  [['installTeamDailyRefresh'], ['MZWA_installTrigger']].forEach(function (item) {
    var name = item[0];
    var fn = this[name];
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
  var handlers = ['mazarDailyOfficeNotices'];
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (handlers.indexOf(trigger.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('mazarDailyOfficeNotices')
    .timeBased()
    .atHour(8)
    .nearMinute(0)
    .everyDays(1)
    .inTimezone('Asia/Kabul')
    .create();
  return {ok: true, hour: 8, zone: 'Asia/Kabul'};
}

function mazarDailyOfficeNotices() {
  var today = Utilities.formatDate(new Date(), 'Asia/Kabul', 'yyyy-MM-dd');
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('mazarNoticeDay') === today) return {ok: true, skipped: true};
  var book = mazarBook_();
  if (!book) throw new Error('این اسکریپت به برگه عملیاتی وصل نیست.');
  var lines = [];
  var seen = {};
  ['tasks', 'letters', 'decisions', 'findings', 'complaints'].forEach(function (kind) {
    mazarOverdueRows_(book, kind, today).forEach(function (row) {
      var key = mazarFoldKey_(row.title) + '|' + row.due;
      if (seen[key]) return;
      seen[key] = 1;
      lines.push(row.due + ' · ' + mazarKindLabel_(kind) + ' · ' + row.title);
    });
  });
  if (!lines.length) {
    props.setProperty('mazarNoticeDay', today);
    return {ok: true, sent: 0};
  }
  var admins = mazarAdminEmails_(book);
  if (!admins.length) return {ok: false, message: 'ایمیل آمر در برگه users پیدا نشد.'};
  MailApp.sendEmail({
    to: admins.join(','),
    subject: 'پیگیری‌های معوق شاروالی مزارشریف · ' + today,
    body: 'هر کار یک‌بار آمده است. وظیفه و مکتوب یا فیصله با عنوان و مهلت یکسان تکرار نشده‌اند.\n\n' + lines.slice(0, 40).join('\n')
  });
  try { mazarSendWhatsApp_('پیگیری معوق ' + today + '\n' + lines.slice(0, 15).join('\n')); } catch (ignored) {}
  props.setProperty('mazarNoticeDay', today);
  return {ok: true, sent: admins.length, items: lines.length};
}

function unifiedCenterUpdate(payload) {
  if (!payload || !payload.kind || !payload.id) throw new Error('درخواست ویرایش ناقص است.');
  var book = mazarBook_();
  var sheet = book && book.getSheetByName(String(payload.kind));
  if (!sheet) throw new Error('برگه «' + payload.kind + '» پیدا نشد.');
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) throw new Error('ثبت پیدا نشد.');
  var headers = values[0].map(function (cell) { return String(cell || '').trim(); });
  var idCol = headers.indexOf('id');
  if (idCol < 0) throw new Error('ستون شناسه در این برگه نیست.');
  var found = -1;
  for (var row = 1; row < values.length; row++) {
    if (String(values[row][idCol]) === String(payload.id)) { found = row; break; }
  }
  if (found < 0) throw new Error('ثبت پیدا نشد.');
  var revCol = headers.indexOf('rev');
  if (payload.rev != null && payload.rev !== '' && revCol >= 0 && String(values[found][revCol]) !== String(payload.rev)) {
    throw new Error('این ثبت در جای دیگر به‌روز شده. دوسیه را دوباره باز کنید.');
  }
  var data = payload.data || {};
  Object.keys(data).forEach(function (key) {
    if (data[key] == null || String(data[key]).trim() === '') return;
    var col = headers.indexOf(key);
    if (col < 0 && (key === 'title' || key === 'subject')) col = headers.indexOf('name');
    if (col < 0 || key === 'id') return;
    sheet.getRange(found + 1, col + 1).setValue(data[key]);
  });
  if (revCol >= 0) sheet.getRange(found + 1, revCol + 1).setValue(Number(values[found][revCol] || 1) + 1);
  var updatedCol = headers.indexOf('updated');
  if (updatedCol >= 0) sheet.getRange(found + 1, updatedCol + 1).setValue(new Date().toISOString());
  return {row: {id: String(payload.id)}};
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
  if (emailCol < 0) return [];
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var email = String(values[i][emailCol] || '').trim();
    var role = roleCol >= 0 ? String(values[i][roleCol] || '').toLowerCase() : 'admin';
    var active = activeCol >= 0 ? String(values[i][activeCol] || '').toLowerCase() : 'yes';
    if (!email || email.indexOf('@') < 0) continue;
    if (active && active !== 'yes' && active !== 'true' && active !== '1') continue;
    if (role && role !== 'admin' && role !== 'manager') continue;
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
  var sent = mazarSendWhatsApp_(String(text || '').slice(0, 700));
  return {ok: true, sent: sent ? 1 : 0};
}

function mazarPushDailyDigestToWhatsApp() {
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
  var text = body.text || body.Body || body.message || '';
  if (!text) {
    return ContentService.createTextOutput(JSON.stringify({ok: false})).setMimeType(ContentService.MimeType.JSON);
  }
  mazarRecordIncoming(text);
  return ContentService.createTextOutput(JSON.stringify({ok: true})).setMimeType(ContentService.MimeType.JSON);
}

function mazarSendWhatsApp_(text) {
  text = String(text || '').trim();
  if (!text) return false;
  var props = PropertiesService.getScriptProperties();
  var phone = mazarReportPhone_();
  var key = props.getProperty('mazarCallMeBotKey') || '';
  var hook = props.getProperty('mazarWhatsAppWebhook') || '';
  var sent = false;
  if (hook) {
    UrlFetchApp.fetch(hook, {
      method: 'post',
      contentType: 'application/json',
      muteHttpExceptions: true,
      payload: JSON.stringify({phone: phone, text: text})
    });
    sent = true;
  }
  if (phone && key) {
    var url = 'https://api.callmebot.com/whatsapp.php?phone=' + encodeURIComponent(phone) + '&text=' + encodeURIComponent(text) + '&apikey=' + encodeURIComponent(key);
    UrlFetchApp.fetch(url, {muteHttpExceptions: true});
    sent = true;
  }
  return sent;
}

function mazarRequireAdmin_() {
  var email = '';
  try { email = String(Session.getActiveUser().getEmail() || '').toLowerCase(); } catch (err) { email = ''; }
  if (!email) return;
  var book = mazarBook_();
  var sheet = book && book.getSheetByName('users');
  if (!sheet) return;
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) throw new Error('فقط آمر سیستم می‌تواند کانال را ذخیره کند.');
  var headers = values[0].map(function (cell) { return String(cell || '').trim(); });
  var emailCol = headers.indexOf('email');
  var roleCol = headers.indexOf('role');
  var activeCol = headers.indexOf('active');
  if (emailCol < 0) return;
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][emailCol] || '').toLowerCase() !== email) continue;
    var role = roleCol >= 0 ? String(values[i][roleCol] || '').toLowerCase() : '';
    var active = activeCol >= 0 ? String(values[i][activeCol] || '').toLowerCase() : 'yes';
    if (active && active !== 'yes' && active !== 'true' && active !== '1') break;
    if (role === 'admin' || role === 'manager') return;
    break;
  }
  throw new Error('فقط آمر سیستم می‌تواند کانال را ذخیره کند.');
}

