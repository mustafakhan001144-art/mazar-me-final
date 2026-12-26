/** QR_Inbox is the durable private source for citizen submissions. Staff edits and
 * the legacy feedback register keep their existing append-only revision history.
 * Only aggregate counts are cached or returned to the management dashboard. */
const MU_QR_COLUMNS_ = ['Ticket','Received','District','Category','Payload','Status'];
const MU_COMPLAINT_HEALTH_KEY_ = 'MUIC_COMPLAINT_HEALTH_V2';
const MU_COMPLAINT_REVISION_COLUMNS_ = ['Register','Record_ID','Synced_At','Row_JSON'];

function muComplaintRequire_(test) {
  if (!test) throw Error('Complaint projection unavailable');
}
function muComplaintTarget_(master, config) {
  const settings = master.getSheetByName('MUIC_Config');
  if (!settings || !settings.getLastRow()) return null;
  const values = settings.getRange(1,1,settings.getLastRow(),2).getValues();
  muComplaintRequire_(values[0][0] === 'Key' && values[0][1] === 'Value');
  const targets = values.slice(1).filter(r => r[0] === 'COMPLAINTS_BOOK_ID');
  if (!targets.length) return null;
  const id = String(targets[0][1] || '').trim();
  muComplaintRequire_(targets.length === 1 && /^[a-zA-Z0-9_-]{20,120}$/.test(id) && id !== config.book);
  const file = DriveApp.getFileById(id);
  const owner = String(config.owner || '').toLowerCase();
  muComplaintRequire_(owner && !file.isTrashed() && file.getSharingAccess() === DriveApp.Access.PRIVATE &&
    file.getOwner()?.getEmail()?.toLowerCase() === owner &&
    file.getEditors().concat(file.getViewers()).every(user => user.getEmail()?.toLowerCase() === owner));
  const dest = SpreadsheetApp.openById(id);
  muComplaintRequire_(dest.getId() === id);
  return dest;
}
function muComplaintRows_(sheet, columns) {
  muComplaintRequire_(sheet && sheet.getLastRow() >= 1 && sheet.getLastColumn() === columns.length);
  const rows = sheet.getRange(1,1,sheet.getLastRow(),columns.length).getValues();
  muComplaintRequire_(JSON.stringify(rows.shift()) === JSON.stringify(columns));
  return rows.filter(r => r.some(v => v !== '' && v !== null)).map(row =>
    row.map(v => v instanceof Date ? v.toISOString() : v == null ? '' : v));
}
function muComplaintIndex_(rows) {
  const index = new Map();
  for (const row of rows) {
    const id = String(row[0] || '');
    muComplaintRequire_(id && !index.has(id));
    index.set(id,row);
  }
  return index;
}
function muComplaintAppend_(sheetId, matrix) {
  return {appendCells:{sheetId,fields:'userEnteredValue',rows:matrix.map(row => ({values:row.map(v => {
    if (v === '' || v == null) return {};
    if (typeof v === 'number') return {userEnteredValue:{numberValue:v}};
    if (typeof v === 'boolean') return {userEnteredValue:{boolValue:v}};
    // Explicitly typed strings preserve phone numbers, dates and literal '='.
    return {userEnteredValue:{stringValue:String(v)}};
  })}))}};
}
function muComplaintAggregate_(lists, at, revisions) {
  const summary = {ok:true,status:'synced',at,complaints:0,feedback:0,incoming:0,
    open:0,unassigned:0,districts:Array(12).fill(0),revisions};
  const fields = COLUMNS_.complaints;
  for (const row of lists.complaints.values()) {
    const state = row[fields.indexOf('state')];
    if (state === 'deleted') continue;
    summary.complaints++;
    if (state !== 'verified' && state !== 'archived') summary.open++;
    const district = String(row[fields.indexOf('district')] || '');
    if (/^U08-(0[1-9]|1[0-2])$/.test(district)) summary.districts[Number(district.slice(-2))-1]++;
    else summary.unassigned++;
    const payload = row[fields.indexOf('snapshot')];
    if (payload && JSON.parse(payload)?.publicComplaint?.source === 'public-qr') summary.incoming++;
  }
  summary.feedback=lists.Citizen_Feedback.size;
  return summary;
}
function muComplaintReconcile_(master, dest, at, verify) {
  const definitions = {complaints:COLUMNS_.complaints,Citizen_Feedback:WORKFLOW_HUB_SHEETS_.Citizen_Feedback};
  const source = {}, replica = {}, requests = [], changes = [];
  for (const name of Object.keys(definitions)) {
    source[name] = muComplaintIndex_(muComplaintRows_(master.getSheetByName(name),definitions[name]));
    replica[name] = muComplaintIndex_(muComplaintRows_(dest.getSheetByName(name),definitions[name]));
  }
  const history = dest.getSheetByName('Complaint_Revisions');
  const events = history ? muComplaintRows_(history,MU_COMPLAINT_REVISION_COLUMNS_) : [];
  for (const [name,id,when,data] of events) {
    muComplaintRequire_(Object.prototype.hasOwnProperty.call(definitions,name) && replica[name].has(id) && !!when);
    const row = JSON.parse(data);
    muComplaintRequire_(Array.isArray(row) && row.length === definitions[name].length && row[0] === id);
    replica[name].set(id,row);
  }
  for (const name of Object.keys(definitions)) {
    const next = [];
    for (const id of replica[name].keys()) muComplaintRequire_(source[name].has(id));
    for (const [id,row] of source[name]) {
      if (!replica[name].has(id)) next.push(row);
      else if (JSON.stringify(row) !== JSON.stringify(replica[name].get(id))) {
        const payload = JSON.stringify(row);
        muComplaintRequire_(payload.length <= 49000);
        changes.push([name,id,at,payload]);
      }
    }
    if (next.length) requests.push(muComplaintAppend_(dest.getSheetByName(name).getSheetId(),next));
  }
  if (changes.length) {
    let sheetId;
    if (history) sheetId = history.getSheetId();
    else {
      const ids = new Set(dest.getSheets().map(sh => sh.getSheetId()));
      sheetId = 143010;
      while (ids.has(sheetId)) sheetId++;
      requests.push({addSheet:{properties:{sheetId,title:'Complaint_Revisions',gridProperties:{
        frozenRowCount:1,columnCount:4,rowCount:Math.max(changes.length+1,500)}}}});
      changes.unshift(MU_COMPLAINT_REVISION_COLUMNS_);
    }
    requests.push(muComplaintAppend_(sheetId,changes));
  }
  if (requests.length) {
    muComplaintRequire_(!verify);
    Sheets.Spreadsheets.batchUpdate({requests},dest.getId());
    SpreadsheetApp.flush();
    return muComplaintReconcile_(master,SpreadsheetApp.openById(dest.getId()),at,true);
  }
  return muComplaintAggregate_(replica,at,events.length);
}
function muComplaintSyncLocked_(sourceId) {
  const at = new Date().toISOString();
  let health;
  try {
    const config = config_();
    if (config.mode !== 'live' || !config.book || (sourceId && sourceId !== config.book)) return {ok:false,status:'unconfigured',at};
    const master = SpreadsheetApp.openById(config.book);
    const dest = muComplaintTarget_(master,config);
    if (dest) muQrRelay_(config,dest);
    health = dest ? muComplaintReconcile_(master,dest,at,false) : {ok:false,status:'unconfigured',at};
  } catch (_) {
    health = {ok:false,status:'unavailable',at};
  }
  try { CacheService.getScriptCache().put(MU_COMPLAINT_HEALTH_KEY_,JSON.stringify(health),health.ok ? 900 : 60); } catch (_) {}
  return health;
}
function muComplaintsSync_() {
  try {
    if (LockService.getScriptLock().hasLock()) return muComplaintSyncLocked_();
    return locked_(() => muComplaintSyncLocked_());
  } catch (_) { return {ok:false,status:'pending',at:new Date().toISOString()}; }
}
function muComplaintsHealth_() {
  try {
    const cached = CacheService.getScriptCache().get(MU_COMPLAINT_HEALTH_KEY_);
    if (cached) return JSON.parse(cached);
  } catch (_) {}
  return muComplaintsSync_();
}
// Post-commit hooks never throw back into the citizen intake or staff transaction.
function muComplaintCommitted_(masterId) {
  try {
    SpreadsheetApp.flush();
    if (LockService.getScriptLock().hasLock()) return muComplaintSyncLocked_(masterId);
    if (masterId === config_().book) return muComplaintsSync_();
  } catch (_) {}
}

// All callers run under the existing script lock. A second, isolated public
// deployment may append guest tickets but never edits a submitted payload.
function muQrInbox_(dest) {
  const sheet = dest.getSheetByName('QR_Inbox');
  const entries = new Map();
  if (!sheet) return entries;
  muComplaintRequire_(sheet.getLastColumn() === MU_QR_COLUMNS_.length && sheet.getLastRow() >= 1);
  const rows = sheet.getRange(1,1,sheet.getLastRow(),MU_QR_COLUMNS_.length).getValues();
  muComplaintRequire_(JSON.stringify(rows[0]) === JSON.stringify(MU_QR_COLUMNS_));
  for (let i=1;i<rows.length;i++) {
    const [ticket,received,district,category,payload,status] = rows[i];
    if (!ticket && rows[i].every(v=>v==='')) continue;
    const match = /^CMP-\d{4}-([A-F0-9]{32})$/.exec(String(ticket));
    muComplaintRequire_(match && !entries.has(match[1]));
    entries.set(match[1],{ticket,received,district:String(district||''),category,payload,status,rowIndex:i});
  }
  return entries;
}

function muQrPrivate_(config) {
  muComplaintRequire_(config.mode==='live' && LockService.getScriptLock().hasLock());
  const dest = muComplaintTarget_(SpreadsheetApp.openById(config.book),config);
  muComplaintRequire_(dest);
  return dest;
}

function muQrPhoto_(bytes, ticket, config) {
  const mime = evidenceType_(bytes).mime;
  muComplaintRequire_(bytes.length > 0 && bytes.length <= 3*1024*1024 && ['image/jpeg','image/png'].includes(mime));
  const name = ticket+(mime==='image/png'?'.png':'.jpg');
  const root = DriveApp.getRootFolder();
  const existing = root.getFilesByName(name);
  const file = existing.hasNext() ? existing.next() : root.createFile(Utilities.newBlob(bytes,mime,name));
  muComplaintRequire_(file.getSharingAccess()===DriveApp.Access.PRIVATE && !file.isTrashed() &&
    file.getOwner()?.getEmail()?.toLowerCase()===String(config.owner).toLowerCase() &&
    !file.getEditors().length && !file.getViewers().length);
  return file.getId();
}

function muQrSave_(dest, ticket, received, district, category, payload) {
  const json = JSON.stringify(payload);
  const token = ticket.split('-').pop();
  muComplaintRequire_(/^CMP-\d{4}-[A-F0-9]{32}$/.test(ticket) && json.length<=49000);
  const existing = dest.getSheetByName('QR_Inbox');
  let sheetId = existing?.getSheetId();
  const requests = [], matrix = [];
  if (!existing) {
    sheetId = 147010;
    const occupied = new Set(dest.getSheets().map(sh=>sh.getSheetId()));
    while (occupied.has(sheetId)) sheetId++;
    requests.push({addSheet:{properties:{sheetId,title:'QR_Inbox',
      gridProperties:{frozenRowCount:1,columnCount:MU_QR_COLUMNS_.length,rowCount:500}}}});
    matrix.push(MU_QR_COLUMNS_);
  }
  matrix.push([ticket,received,district,category,json,'pending']);
  requests.push(muComplaintAppend_(sheetId,matrix));
  try {
    Sheets.Spreadsheets.batchUpdate({requests},dest.getId());
  } catch (_) {
    // Recover a lost acknowledgement only if our exact private submission exists.
    const saved = muQrInbox_(SpreadsheetApp.openById(dest.getId())).get(token);
    muComplaintRequire_(saved?.ticket===ticket && saved.payload===json);
  }
}

function muQrProjection_(entry, token, db) {
  const {ticket,category,district} = entry;
  const payload = JSON.parse(entry.payload);
  const id = payload.id || 'CMP-'+token;
  muComplaintRequire_(/^CMP-(?:[A-F0-9]{32}|[A-F0-9]{8}-(?:[A-F0-9]{4}-){3}[A-F0-9]{12})$/.test(id) &&
    id.slice(4).replace(/-/g,'')===token);
  muComplaintRequire_(Object.prototype.hasOwnProperty.call(ASI136_CATEGORIES_,category) &&
    /^(?:[1-9]|1[0-2])?$/.test(district) && typeof payload.details==='string' && payload.details.trim());
  const received = new Date(entry.received);
  muComplaintRequire_(Number.isFinite(received.getTime()));
  const at = received.toISOString(), date = Utilities.formatDate(received,'Asia/Kabul','yyyy-MM-dd');
  const admin = db.users.find(u=>u.role==='admin' && u.active==='yes');
  const available = key=>db.units.find(u=>u.id===key && u.active!=='no' && u.state!=='deleted');
  const zone = district ? available('U08-'+district.padStart(2,'0')) : null;
  const unit = zone || available(props_().getProperty('ASI_INTAKE_UNIT')) || available(admin?.unit);
  muComplaintRequire_(admin && unit);
  const name = ASI136_CATEGORIES_[category];
  // Build an explicit operational record. Never copy the citizen object,
  // contact details, location, narrative or evidence reference into the master.
  return {id,name,number:ticket,date,unit:unit.id,district:zone?.id||'',owner:admin.id,category:name,
    details:'پیگیری شکایت ثبت‌شده در دفتر محرم',state:'open',priority:'normal',rev:1,
    created:at,createdBy:admin.id,updated:at,updatedBy:admin.id,
    snapshot:{publicComplaint:{source:'public-qr',unverified:true}}};
}

function muQrRelay_(config,dest) {
  const inbox = muQrInbox_(dest);
  if (!inbox.size) return;
  const sheetId = dest.getSheetByName('QR_Inbox').getSheetId();
  const {db,indexes} = readDb_(config.book,['complaints','units','users','audit']);
  const byTicket = new Map(db.complaints.map(row=>[row.number,row]));
  const known = new Set(db.complaints.map(row=>row.id));
  for (const event of db.audit) if (event.kind==='complaints') known.add(event.record);
  const changes = [], updates = [];
  let invalid = false;
  for (const [token,entry] of inbox) {
    let status;
    const old = byTicket.get(entry.ticket);
    if (old) {
      muComplaintRequire_(old.id.slice(4).replace(/-/g,'')===token && old.snapshot?.publicComplaint?.source==='public-qr');
      status = old.state;
    } else if (entry.status==='pending') {
      let row;
      try { row = muQrProjection_(entry,token,db); }
      catch (_) { invalid = true; continue; }
      if (known.has(row.id)) {
        // A prior commit or removal is authoritative, even after interrupted acknowledgement.
        invalid = true;
        continue;
      }
      changes.push({kind:'complaints',row},{kind:'audit',row:{id:uuid_('AUD'),at:row.created,by:'PUBLIC-QR',
        action:'publicComplaint',kind:'complaints',record:row.id,detail:{source:'public-qr',unverified:true}}});
      status = 'open';
    }
    if (status && entry.status!==status) {
      updates.push({updateCells:{start:{sheetId,rowIndex:entry.rowIndex,columnIndex:5},fields:'userEnteredValue',
        rows:[{values:[{userEnteredValue:{stringValue:status}}]}]}});
    }
  }
  // An interrupted batch leaves all tickets pending. If the server accepted
  // it, the next attempt acknowledges their existing IDs without re-appending.
  if (changes.length) {
    Sheets.Spreadsheets.batchUpdate({requests:batchRequests_(config,indexes,changes)},config.book);
    SpreadsheetApp.flush();
  }
  if (updates.length) Sheets.Spreadsheets.batchUpdate({requests:updates},dest.getId());
  muComplaintRequire_(!invalid);
}
