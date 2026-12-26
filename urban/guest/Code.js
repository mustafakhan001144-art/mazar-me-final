// Separate, execute-as-owner web app. Only the four entry points below are public.
const QR_COLUMNS_ = ['Ticket','Received','District','Category','Payload','Status'];
const QR_CATEGORIES_ = ['roads','waste','drain','building','market','other'];
const QR_UNAVAILABLE_ = 'ثبت شکایت ممکن نشد. لطفاً دوباره کوشش کنید.';

function doGet() {
  return HtmlService.createHtmlOutputFromFile('AsiComplaintForm')
    .setTitle('ثبت و پیگیری شکایت شهروندان | شاروالی مزارشریف')
    .addMetaTag('viewport','width=device-width, initial-scale=1');
}

function asi136PublicBootstrap() {
  try {
    return qrLocked_('start',90,cache=>{
      qrInbox_();
      const token = Utilities.getUuid().replace(/-/g,'').toLowerCase();
      qrRequire_(/^[a-f0-9]{32}$/.test(token));
      cache.put('qr:start:'+token,'1',1800);
      return {enabled:true,token};
    });
  } catch (_) {
    return {enabled:false,token:''};
  }
}

function asi136SubmitComplaint(input) {
  try {
    qrRequire_(input && typeof input.token==='string' && /^[a-f0-9]{32}$/i.test(input.token));
    qrRequire_(!input.company);
    const token = input.token.toLowerCase();
    const payload = qrPayload_(input);
    return qrLocked_('submit',40,cache=>{
      const sheet = qrInbox_();
      // Match the durable ID across the Kabul New Year boundary and lost responses.
      const prior = qrLookup_(sheet,token);
      if (prior) return {ticket:prior.ticket};
      const key = 'qr:start:'+token;
      qrRequire_(cache.get(key)==='1');
      const now = new Date();
      const ticket = 'CMP-'+qrYear_(now)+'-'+token.toUpperCase();
      const photo = input.photo ? qrPhoto_(input.photo,ticket) : null;
      let row;
      try {
        if (photo) {
          qrPrivate_(photo);
          payload.photoId = photo.getId();
        }
        // appendRow lets the spreadsheet allocate the row across both apps.
        // Variable text is inside JSON. No cell starts with a formula or a user string.
        row = [ticket,now.toISOString(),payload.district,payload.category,JSON.stringify(payload),'pending'];
        sheet.appendRow(row);
        SpreadsheetApp.flush();
        qrRequire_(qrConfirmed_(sheet,token,row));
      } catch (_) {
        // An ambiguous commit may already own its evidence. Recheck before cleanup.
        const fresh = qrInbox_();
        if (!row || !qrConfirmed_(fresh,token,row)) {
          if (photo && !qrLookup_(fresh,token)) photo.setTrashed(true);
          throw Error(QR_UNAVAILABLE_);
        }
      }
      try { cache.remove(key); } catch (_) { /* The receipt is already durable. */ }
      return {ticket};
    });
  } catch (_) {
    throw Error(QR_UNAVAILABLE_);
  }
}

function asi136Track(ticket) {
  const missing = {found:false};
  if (typeof ticket!=='string') return missing;
  const id = ticket.trim().toUpperCase();
  if (!/^CMP-[0-9]{4}-[A-F0-9]{32}$/.test(id)) return missing;
  try {
    return qrLocked_('track',90,()=>{
      const sheet = qrInbox_();
      const record = qrLookup_(sheet,id.slice(-32));
      if (!record || record.ticket!==id) return missing;
      const status = sheet.getRange(record.row,6).getValue();
      // A free-text office note can never be a public tracking response.
      const states = ['pending','synced','submitted','open','assigned','in_progress','resolved','verified',
        'archived','closed','rejected','approved','reviewed','rework','executing','followed','finished',
        'cancelled','canceled','done','completed','returned'];
      if (!states.includes(status)) return missing;
      return {found:true,ticket:id,status};
    });
  } catch (_) {
    return missing;
  }
}

function qrRequire_(ok) {
  if (!ok) throw Error(QR_UNAVAILABLE_);
}

function qrLocked_(operation,limit,work) {
  const lock = LockService.getScriptLock();
  qrRequire_(lock.tryLock(6000));
  try {
    // Guests have no reliable account identifier. Bound per-minute work without
    // collecting identifiers or treating the effective owner as a citizen.
    const cache = CacheService.getScriptCache();
    const bucket = 'qr:minute:'+operation+':'+Math.floor(Date.now()/60000);
    const count = Number(cache.get(bucket)||0);
    qrRequire_(count<limit);
    cache.put(bucket,String(count+1),120);
    return work(cache);
  } finally {
    lock.releaseLock();
  }
}

function qrPrivate_(file) {
  const owner = Session.getEffectiveUser().getEmail().toLowerCase();
  qrRequire_(owner && !file.isTrashed() && file.getSharingAccess()===DriveApp.Access.PRIVATE &&
    file.getOwner()?.getEmail()?.toLowerCase()===owner &&
    file.getEditors().concat(file.getViewers()).every(u=>u.getEmail()?.toLowerCase()===owner));
}

function qrInbox_() {
  const id = PropertiesService.getScriptProperties().getProperty('COMPLAINTS_BOOK_ID');
  qrRequire_(id && /^[A-Za-z0-9_-]{20,160}$/.test(id));
  qrPrivate_(DriveApp.getFileById(id));
  const sheet = SpreadsheetApp.openById(id).getSheetByName('QR_Inbox');
  qrRequire_(sheet && sheet.getLastColumn()===QR_COLUMNS_.length);
  const header = sheet.getRange(1,1,1,QR_COLUMNS_.length).getValues()[0];
  qrRequire_(header.every((key,i)=>key===QR_COLUMNS_[i]));
  return sheet;
}

function qrLookup_(sheet,token) {
  const count = sheet.getLastRow()-1;
  if (count<=0) return null;
  const result = sheet.getRange(2,1,count,1)
    .createTextFinder('^CMP-[0-9]{4}-'+token.toUpperCase()+'$')
    .useRegularExpression(true).matchCase(true).matchEntireCell(true).findAll();
  qrRequire_(result.length<=1);
  return result.length ? {ticket:result[0].getValue(),row:result[0].getRow()} : null;
}

function qrConfirmed_(sheet,token,expected) {
  const record = qrLookup_(sheet,token);
  if (!record) return false;
  // The synchronization worker may already have advanced the status.
  const values = sheet.getRange(record.row,1,1,5).getValues()[0];
  return values.every((value,i)=>String(value)===expected[i]);
}

function qrYear_(date) {
  const fmt = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{year:'numeric',timeZone:'Asia/Kabul'});
  const year = fmt.formatToParts(date).find(part=>part.type==='year')?.value;
  qrRequire_(fmt.resolvedOptions().calendar==='persian' && /^[0-9]{4}$/.test(year));
  return year;
}

function qrPayload_(input) {
  const field = (value,max)=>{
    if (value==null) return '';
    qrRequire_(typeof value==='string' && value.length<=max);
    return value.trim();
  };
  const district = String(input.district??'').trim();
  const details = field(input.details,5000);
  const language = field(input.language,10)||'fa';
  qrRequire_(details && (!district||/^(?:[1-9]|1[0-2])$/.test(district)) &&
    QR_CATEGORIES_.includes(input.category) && /^(?:fa|ps|en)(?:-[a-z]{2})?$/i.test(language));
  const payload = {district,category:input.category,details,language,
    address:field(input.address,600),phone:field(input.phone,80)};
  if (input.gps) {
    const {lat,lng,accuracy} = input.gps;
    qrRequire_(Number.isFinite(lat)&&Math.abs(lat)<=90 && Number.isFinite(lng)&&Math.abs(lng)<=180 &&
      (accuracy==null || (Number.isFinite(accuracy)&&accuracy>=0)));
    payload.gps = {lat,lng,accuracy:accuracy??null};
  }
  return payload;
}

function qrPhoto_(photo,ticket) {
  const {mime,base64} = photo;
  const limit = 3*1024*1024;
  qrRequire_(['image/png','image/jpeg'].includes(mime) && typeof base64==='string' &&
    base64.length<=4*limit/3 && base64.length%4===0 && /^[A-Za-z0-9+/]+={0,2}$/.test(base64));
  const bytes = Utilities.base64Decode(base64);
  const png = mime==='image/png';
  const starts = png ? [137,80,78,71,13,10,26,10] : [255,216,255];
  const ends = png ? [73,69,78,68,174,66,96,130] : [255,217];
  qrRequire_(bytes.length<limit && bytes.length>starts.length+ends.length &&
    starts.every((b,i)=>(bytes[i]&255)===b) &&
    ends.every((b,i)=>(bytes[bytes.length-ends.length+i]&255)===b));
  const blob = Utilities.newBlob(bytes,mime,ticket+(png?'.png':'.jpg'));
  return DriveApp.createFile(blob);
}
