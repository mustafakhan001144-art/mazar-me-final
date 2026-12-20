/** Additive internal read-only integration with the existing district response ledger.
 * The historical 824 extract is corroborating source material, not a second register.
 * No writes, no permission changes or implicit linking.
 */
const UNITY_DISTRICT_FIELDS_ = [
 ['Shops','دکاکین'],['Licenses_Q1_Q2_1405','جواز ربع اول و دوم ۱۴۰۵'],
 ['Homes','خانه‌های مسکونی'],['Sanitation_Registered','قید صفایی'],
 ['High_Rises','بلندمنزل‌ها'],['Taxed_And_Visa','تکس و ویزه'],['Reported_Violations','تخلفات گزارش‌شده']
];
function unityDistrictNumber_(value) {
 if(value==null || value==='')return null;
 const s=String(value).trim().replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
 return /^\d+$/.test(s)&&Number.isSafeInteger(Number(s))?Number(s):null;
}
function unityDistrictLatest_(rows) {
 const map=new Map(), seen=new Set();
 rows.forEach(r=>{
  const key=String(r.District_Key||'').padStart(2,'0'),ver=Number(r.Version);
  if(!/^(0[1-9]|1[0-2])$/.test(key)||!Number.isSafeInteger(ver)||ver<1)return;
  const versionKey=key+':'+ver;
  if(seen.has(versionKey))throw Error('نسخه تکراری در دفتر جواب نواحی: '+key);
  seen.add(versionKey);
  const old=map.get(key);
  if(!old || Number(old.Version)<ver)map.set(key,r);
 });
 return map;
}
function unityDistrictStatistics_(rows) {
 return UNITY_DISTRICT_FIELDS_.map(([field,label])=>{
  const known=rows.map(r=>unityDistrictNumber_(r[field])).filter(x=>x!==null);
  return {field,label,total:known.length?known.reduce((a,b)=>a+b,0):null,coverage:known.length};
 });
}
function unityDistrictContext_() {
 const ctx=ucContext_();
 check_(internal_(ctx.user),'access','فقط دفتر نظارت و ارزیابی به این بخش دسترسی دارد.');
 return ctx;
}
function unityDistrictMatches_(ctx,key,kind,row) {
 if(!row || ['draft','deleted'].includes(row.state)||!readable_(ctx.db,ctx.user,kind,row))return false;
 const target='U08-'+key;
 if(row.unit===target||row.district===target)return true;
 if(kind==='projects')return projectDistrictIds_(row).includes(target);
 // A finding may be owned by Engineering but relate to a district inspection.
 if(kind==='findings'&&row.inspection){
  const inspection=(ctx.db.inspections||[]).find(r=>r.id===row.inspection);
  return unityDistrictMatches_(ctx,key,'inspections',inspection);
 }
 return false;
}
function unityDistrictBoard() {
 return unityDistrictData_(unityDistrictContext_());
}
function unityDistrictData_(ctx,records){
 const book=SpreadsheetApp.openById(ctx.config.book),sheet=mzDistrictIntakeSheet_(book);

 const latest=unityDistrictLatest_(mzDistrictIntakeRows_(sheet));
 const rows=Array.from({length:12},(_,i)=>{
  const key=String(i+1).padStart(2,'0'),r=latest.get(key)||{},unit=(ctx.db.units||[]).find(u=>u.id==='U08-'+key&&u.type==='district'&&u.active!=='no');
  const stated=String(r.Response_Status||'');
  const values=Object.fromEntries(UNITY_DISTRICT_FIELDS_.map(([k])=>[k,unityDistrictNumber_(r[k])]));
  const historical=UNITY824_SOURCE_.districts[key]||null;
  const verified=!!(r.Response_ID&&r.Evidence_ID&&r.Inspection_ID&&ctx.db.inspections.some(v=>v.id===r.Inspection_ID&&v.state==='verified'&&v.unit===unit?.id&&readable_(ctx.db,ctx.user,'inspections',v))&&ctx.db.files.some(f=>f.id===r.Evidence_ID&&f.kind==='inspections'&&f.record===r.Inspection_ID));
  const quality=!Object.values(values).some(x=>x!=null)?'ناموجود':
    Object.values(values).includes(null)||stated!=='جواب ثبت شده'?'ناقص':verified?'تأیید شده':'گزارش شده';
  const counts={};
  ['projects','inspections','findings','violations','letters','tasks'].forEach(kind=>counts[kind]=records?[...records.values()].filter(({out})=>out.k===kind&&out.districts.includes('N'+key)).length:(ctx.db[kind]||[]).filter(row=>unityDistrictMatches_(ctx,key,kind,row)).length);
  const change=Object.fromEntries(UNITY_DISTRICT_FIELDS_.map(([field],j)=>[field,unityDelta_(values[field],unityDistrictNumber_(historical?.raw[j]))]));
  return {key,quality,change,name:unit?.name||'ناحیه '+(i+1),mapped:!!unit,source:r.Source||'',responseId:r.Response_ID||'',version:r.Version||'',status:stated||'وضعیت تثبیت نشده',issue:r.Issue_Date||'',received:r.Received_Date||'',remarks:r.Remarks||'',values,historical,counts,evidence:!!r.Evidence_ID};
 });
 return {ready:!!sheet,rows,statistics:unityDistrictStatistics_(rows.map(r=>r.values)),reported:rows.filter(r=>r.status==='جواب ثبت شده').length,source:UNITY824_SOURCE_.source};
}
function unityDistrictRecords(key,kind) {
 const ctx=unityDistrictContext_();
 check_(/^(0[1-9]|1[0-2])$/.test(String(key))&&['projects','inspections','findings','violations','letters','tasks'].includes(kind),'input','ناحیه یا نوع ثبت نامعتبر است.');
 const rows=(ctx.db[kind]||[]).filter(r=>unityDistrictMatches_(ctx,key,kind,r));
 return {total:rows.length,rows:rows.slice(0,100).map(r=>({id:r.id,title:ucTitle_(kind,r),state:r.state||''}))};
}
/** Read only, manager-selected and manifest-scoped. No arbitrary spreadsheet IDs accepted. */
function unitySourceManifest_(ctx) {
 mazarOrgManager_(ctx);
 const sh=SpreadsheetApp.openById(ctx.config.book).getSheetByName('MZ_QR_Correspondence_Manifest');
 check_(sh,'setup','فهرست منابع موجود نیست.');
 const all=sh.getDataRange().getDisplayValues(),head=all.shift()||[];
 const required=['کد ضمیمه','مرجع','نشانی اصلی ورق','شناسه اداره در بانک','وضعیت تسلیمی','شناسه پاسخ'];
 const ix=required.map(k=>head.indexOf(k));
 check_(ix.every(i=>i>=0),'schema','ساختار فهرست منابع نامعتبر است.');
 const seen=new Set();
 const manifest=all.filter(r=>r[ix[0]]).map(r=>{
  const [code,name,url,unit,status,response]=ix.map(i=>String(r[i]||'').trim());
  check_(!seen.has(code),'schema','کد تکراری در فهرست منابع.');seen.add(code);
  const m=/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)(?:\/|$)/.exec(url);
  return {code,name,unit,status,response:!!response,sheetId:m?m[1]:null,type:m?'sheet':/^https:\/\/script\.google\.com\//.test(url)?'intake':'other'};
 });
 // Keep Dxx intake links separate from the Nxx workbooks.
 const master=SpreadsheetApp.openById('1-wKC_j54K9QajCRpHxvK69jNSo8FmCuQnqBxU4yZ5Js').getSheetByName('درخواست‌ها');
 check_(master,'setup','فهرست مرکزی در دسترس نیست.');
 const [labels,...rows]=master.getRange(1,1,master.getLastRow(),3).getDisplayValues();
 check_(labels.join('|')==='کود مرجع|مرجع|شناسه فایل','schema','ساختار فهرست مرکزی تغییر کرده است.');
 const ids=new Set(),codes=new Set();
 const reviewed=JSON.parse(PropertiesService.getScriptProperties().getProperty('UNITY_SOURCE_UNITS_V1')||'{}');
 for(const [code,name,sheetId] of rows){
   if(!code&&!sheetId)continue;
   check_(/^[UN][0-9]{2}$/.test(code)&&/^[a-zA-Z0-9_-]{20,}$/.test(sheetId)&&!ids.has(sheetId)&&!codes.has(code)&&sheetId!==ctx.config.book,'conflict','شناسه منبع تکراری یا نامعتبر است.');
   ids.add(sheetId);codes.add(code);
   const original=manifest.find(x=>x.code===code),district=/^N(0[1-9]|1[0-2])$/.test(code);
   const intake=district&&manifest.find(x=>x.code==='D'+code.slice(1)&&x.type==='intake');
   check_(district?intake&&intake.unit==='U08-'+code.slice(1)&&!original:original?.sheetId===sheetId,'conflict','منابع مرکزی با فهرست مکاتیب مطابقت ندارند.');
   const decision=ctx.byRecord?.get(unKey_('source',code))?.slice(-1)[0];
   const fixed=district?intake.unit:original.unit||reviewed[code]||'';
   const sourceHash=unSha_(sheetId);
   check_(!decision||decision.op==='sourceUnit'&&decision.sourceHash===sourceHash&&
     (!fixed||!decision.unit||decision.unit===fixed),'conflict','تطبیق منبع با فهرست فعلی سازگار نیست.');
   const unit=fixed||decision?.unit||'';
   if(unit)check_(ctx.db.units.some(u=>u.id===unit&&u.active!=='no'&&u.state!=='deleted')&&(!reviewed[code]||reviewed[code]===unit),'conflict','شناسه اداره مطابقت ندارد.');
   if(original)Object.assign(original,{unit,reviewable:!fixed,revision:unSha_(JSON.stringify([code,name,sourceHash,unit,decision?.id||'']))});
   else manifest.push({code,name,sheetId,unit,type:'sheet',status:'منبع مرکزی',response:false});
 }
 check_(manifest.every(x=>!x.sheetId||codes.has(x.code)),'conflict','منبع در بانک مرکزی ثبت نیست.');
 unitySupplementalSources_(ctx,manifest,ids,codes);
 const book1=ctx.props.getProperty('UNITY_BOOK1');
 if(book1){
   const {sheetId,unit}=JSON.parse(book1);
   check_(/^[\w-]{20,}$/.test(sheetId)&&!ids.has(sheetId)&&sheetId!==ctx.config.book&&
     ctx.db.units.some(u=>u.id===unit&&u.active!=='no'&&u.state!=='deleted'),'conflict','تنظیم Book1 معتبر نیست.');
   manifest.push({code:'BOOK1',name:'Book1',sheetId,unit,type:'sheet',status:'Book1',response:false});
 }
 return manifest;
}
// Supplemental annexes are owner-attested, read-only sources outside the two original registries.
// No unit is inferred from a title. A signed manager mapping is required before import.
function unitySupplementalSources_(ctx,manifest,ids,codes) {
 const list=JSON.parse(ctx.props.getProperty('UNITY_SUPPLEMENTAL_SOURCES_V1')||'[]');
 check_(Array.isArray(list)&&list.length<=20,'schema','فهرست ضمایم تکمیلی نامعتبر است.');
 for(const item of list){
  const {code,name,sheetId,verifiedOn}=item||{};
  check_(typeof code==='string'&&/^A[0-9]{2}$/.test(code)&&typeof name==='string'&&name.trim()===name&&name.length>0&&name.length<=220&&
    typeof sheetId==='string'&&/^[a-zA-Z0-9_-]{20,}$/.test(sheetId)&&!ids.has(sheetId)&&!codes.has(code)&&
    !manifest.some(x=>x.code===code||x.sheetId===sheetId)&&
    ![ctx.config.book,'1ltPwKEYl5bQbCwog6xUItR8WIdDu5Zwhth77BNy_IfI','1-wKC_j54K9QajCRpHxvK69jNSo8FmCuQnqBxU4yZ5Js'].includes(sheetId)&&
    unDate_(verifiedOn)&&verifiedOn<=ctx.today,'conflict','ضمیمه تکمیلی تکراری یا نامعتبر است.');
  const sourceHash=unSha_(sheetId);
  const decision=ctx.byRecord?.get(unKey_('source',code))?.slice(-1)[0];
  check_(!decision||decision.op==='sourceUnit'&&decision.sourceHash===sourceHash,'conflict','شناسه ضمیمه تکمیلی تغییر کرده است.');
  const unit=decision?.unit||'';
  if(unit)check_(ctx.db.units.some(u=>u.id===unit&&u.active!=='no'&&!['draft','archived','deleted'].includes(u.state)),'conflict','اداره ضمیمه تکمیلی فعال نیست.');
  ids.add(sheetId);codes.add(code);
  manifest.push({code,name,sheetId,unit,type:'sheet',status:'منبع تکمیلی',response:false,reviewable:true,verifiedOn,
    revision:unSha_(JSON.stringify([code,name,sourceHash,verifiedOn,unit,decision?.id||'']))});
 }
}
function unitySourceList() {
 const ctx=uiImportContext_(),rows=unitySourceManifest_(ctx);
 return {total:rows.length,sheets:rows.filter(r=>r.sheetId).length,intake:rows.filter(r=>r.type==='intake').length,
   unlinked:rows.filter(r=>r.sheetId&&!r.unit).length,rows:rows.map(({sheetId,...r})=>r)};
}
function unitySourceRead(code,tab) {
 const ctx=uiImportContext_();
 const row=unitySourceManifest_(ctx).find(r=>r.code===String(code)&&r.sheetId);
 check_(row,'input','منبع گوگل‌شیت معتبر نیست.');
 const book=SpreadsheetApp.openById(row.sheetId);
 const tabs=book.getSheets().map(sh=>({name:sh.getName(),rows:sh.getLastRow(),columns:sh.getLastColumn()}));
 if(tab==null||tab==='')return {code:row.code,tabs};
 const sh=book.getSheetByName(String(tab));check_(sh,'input','ورق انتخاب‌شده موجود نیست.');
 const r=Math.min(51,sh.getLastRow()),c=Math.min(24,sh.getLastColumn());
 return {code:row.code,tabs,tab:String(tab),values:r&&c?sh.getRange(1,1,r,c).getDisplayValues():[],limited:sh.getLastRow()>r||sh.getLastColumn()>c};
}
