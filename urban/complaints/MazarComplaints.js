/**
 * Private secondary complaints workbook. Existing master transactions still
 * commit complaint + audit + evidence together. First versions are appended
 * once to their original tabs. Later versions go into Complaint_Revisions.
 * No citizen data, credentials or file IDs are returned from these functions.
 */
const MU_COMPLAINT_HEALTH_KEY_ = 'MUIC_COMPLAINT_HEALTH_V1';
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
