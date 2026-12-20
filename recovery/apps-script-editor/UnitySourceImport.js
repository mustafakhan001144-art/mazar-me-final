/** Department submissions enter the canonical receipts register as unverified source copies.
 * All writes use mutation_ and one atomic Sheets batch. Source sheets are read-only.
 */
function uiImportContext_() {
 const ctx=unContext_();mazarOrgManager_(ctx);
 return ctx;
}
// Bind an explicit admin decision to this exact source file and version.
// The signed event remains separate from the public QR and master registers.
function unityReviewSource(input) {
 return locked_(()=>{
  const ctx=uiImportContext_();
  const {code,unit,revision,request}=input||{};
  check_(/^U[0-9]{2}$/.test(code)&&typeof unit==='string'&&typeof revision==='string'&&
    typeof request==='string'&&/^[A-Za-z0-9_-]{20,90}$/.test(request),'input','درخواست نامعتبر است.');
  const source=unitySourceManifest_(ctx).find(s=>s.code===code&&s.sheetId);
  check_(source&&source.reviewable,'access','این مرجع از فهرست رسمی تعیین می‌شود.');
  const key=unSha_(ctx.user.id+'|'+request),fingerprint=unSha_(JSON.stringify({code,unit,revision}));
  const previous=ctx.requests.get(key);
  if(previous){
   check_(previous.by===ctx.user.id&&previous.op==='sourceUnit'&&previous.fingerprint===fingerprint,'conflict','درخواست تکراری است.');
   unMirror_(ctx,previous,ctx.head);
   return {committed:true,replayed:true};
  }
  check_(source.revision===revision,'conflict','منبع تغییر کرده است. فهرست را تازه کنید.');
  check_(unit!==source.unit&&(!unit||ctx.db.units.some(u=>u.id===unit&&u.active!=='no'&&!['draft','archived','deleted'].includes(u.state))),
    'unit','ادارۀ فعال دیگری را انتخاب کنید.');
  check_(!ctx.db.receipts.some(r=>r.snapshot?.departmentSource?.sheetId===source.sheetId),
    'conflict','این منبع سوابق دریافت دارد. تطبیق قبلی باید حفظ شود.');
  return unCommit_(ctx,{op:'sourceUnit',kind:'source',record:code,request:key,fingerprint,
   sourceHash:unSha_(source.sheetId),before:source.unit,unit},[]);
 });
}
function uiImportMapping_(ctx,input) {
 const d=input||{},code=String(d.code||''),tab=String(d.tab||''),unit=String(d.unit||'');
 const source=unitySourceManifest_(ctx).find(s=>s.code===code&&s.sheetId);
 check_(source,'source','منبع مجاز را انتخاب کنید.');
 check_(ctx.db.units.some(u=>u.id===unit&&u.active!=='no'&&u.state!=='deleted'),'unit','ادارۀ مسئول معتبر را انتخاب کنید.');
 check_(!source.unit||source.unit===unit,'unit','اداره با فهرست رسمی منبع مطابقت ندارد.');
 const header=Number(d.header||1),keyColumn=Number(d.keyColumn||0);
 check_(Number.isInteger(header)&&header>=1&&header<=20&&Number.isInteger(keyColumn)&&keyColumn>=1&&keyColumn<=64,'input','سطر عنوان یا ستون شناسه نامعتبر است.');
 check_(tab&&tab.length<=100,'input','ورق معلومات را انتخاب کنید.');
 return {code,tab,unit,header,keyColumn,linked:!!source.unit,sheetId:source.sheetId,name:source.name};
}
function uiImportPage_(ctx,input) {
 const mapping=uiImportMapping_(ctx,input),offset=Number(input.offset||0);
 check_(Number.isSafeInteger(offset)&&offset>=0,'input','صفحۀ معلومات نامعتبر است.');
 const sh=SpreadsheetApp.openById(mapping.sheetId).getSheetByName(mapping.tab);
 check_(sh,'source','ورق منبع موجود نیست.');
 const width=sh.getLastColumn(),last=sh.getLastRow();
 check_(width>0&&width<=64&&mapping.keyColumn<=width,'size','منبع خالی است یا بیش از ۶۴ ستون دارد.');
 const headers=sh.getRange(mapping.header,1,1,width).getDisplayValues()[0];
 check_(headers.some(Boolean),'schema','سطر عنوان خالی است.');
 const start=mapping.header+1+offset,count=Math.max(0,Math.min(25,last-start+1));
 const values=count?sh.getRange(start,1,count,width).getDisplayValues():[];
 check_(last>mapping.header&&last<=50001,'size','تعداد ردیف‌های منبع معتبر نیست.');
 const keys=sh.getRange(mapping.header+1,mapping.keyColumn,last-mapping.header,1).getDisplayValues().map(r=>String(r[0]).trim()).filter(Boolean);
 check_(keys.length===new Set(keys).size,'conflict','شناسه در صفحه دیگر تکرار شده است.');
 const priorRows=new Map();
 for(const r of ctx.db.receipts){
   const s=r.snapshot?.departmentSource;
   if(!s||s.sheetId!==mapping.sheetId||s.tab!==mapping.tab)continue;
   check_(s.unit===mapping.unit&&s.header===mapping.header&&s.keyColumn===mapping.keyColumn&&r.unit===s.unit,
     'conflict','ساختار ورق یا ادارۀ منبع تغییر کرده است.');
   check_(!priorRows.has(s.key),'conflict','شناسه در بانک تکراری است.');
   priorRows.set(s.key,r);
 }
 const present=new Set(keys);
 const missing=[...priorRows.keys()].filter(k=>!present.has(k)).length;
 const seen=new Set();
 const rows=values.flatMap((cells,i)=>{
  if(!cells.some(v=>String(v).trim()))return [];
  const row=start+i,key=mapping.keyColumn?String(cells[mapping.keyColumn-1]||'').trim():String(row);
  check_(key&&key.length<=200&&!seen.has(key),'schema','شناسه منبع خالی یا تکراری است.');seen.add(key);
  check_(JSON.stringify(cells).length<=32000,'size','حجم یک ردیف منبع بیش از حد است.');
  const hash=digest_(canonical_({headers,cells}));
  const prior=priorRows.has(key)?[priorRows.get(key)]:[];
  const match=prior[0]?.snapshot.departmentSource;
  const conflict=!!match&&(prior.length!==1||match.unit!==mapping.unit||match.hash!==hash||prior[0].state==='deleted');
  return [{row,key,cells,hash,conflict,existing:prior[0]?.id||''}];
 });
 const token=digest_(canonical_({mapping,offset,headers,rows:rows.map(({row,key,cells,hash})=>({row,key,cells,hash}))}));
 return {mapping,offset,headers,rows,token,missing,total:last-mapping.header,next:start+count<=last?offset+count:null,
   notice:'این معلومات گزارش اداره است؛ تأیید عملکرد پس از راستی‌آزمایی انجام می‌شود.'};
}
function unityImportPreview(input) {
 const ctx=uiImportContext_(),p=uiImportPage_(ctx,input||{});
 const {sheetId,...mapping}=p.mapping;
 return {...p,mapping,canCommit:!p.missing&&uiCanCommit_(ctx,mapping)&&!p.rows.some(x=>x.conflict)};
}
function uiCanCommit_(ctx,mapping){
 const props=PropertiesService.getScriptProperties();
 const live=ctx.config.book==='1ltPwKEYl5bQbCwog6xUItR8WIdDu5Zwhth77BNy_IfI';
 return !!mapping.linked&&props.getProperty('UNITY_IMPORT_ENABLED')==='yes'&&
   (ctx.config.mode==='demo'&&!live&&props.getProperty('UNITY_STAGE_BOOK')===ctx.config.book||
    ctx.config.mode==='live'&&live&&props.getProperty('UNITY_ACCEPTED_IMPORT_BOOK')===ctx.config.book);
}
function unityImportCommit(input) {
 return locked_(()=>{
  const ctx=uiImportContext_(),p=uiImportPage_(ctx,input||{});
  return unityImportPageCommit_(ctx,p,{token:input.token});
 });
}
function unityImportPageCommit_(ctx,p,input) {
  check_(uiCanCommit_(ctx,p.mapping),'access','ثبت منبع در این بانک فعال نیست.');
  check_(!p.missing,'conflict','ردیف‌هایی از منبع حذف شده است.');
  check_(!p.rows.some(x=>x.conflict),'conflict','منبع با سابقه قبلی تفاوت دارد؛ بررسی مدیر ضروری است.');
  check_(input.token===p.token,'conflict','معلومات منبع تغییر کرده است؛ پیش‌نمایش را تازه کنید.');
  const changes=[],created=[],skipped=[];
  for(const item of p.rows){
   if(item.existing){skipped.push(item.existing);continue;}
   const proof={version:1,code:p.mapping.code,sheetId:p.mapping.sheetId,tab:p.mapping.tab,unit:p.mapping.unit,
    header:p.mapping.header,keyColumn:p.mapping.keyColumn,row:item.row,key:item.key,headers:p.headers,cells:item.cells,hash:item.hash,capturedAt:ctx.now.now,verified:false};
   const identity=digest_(canonical_({sheetId:proof.sheetId,tab:proof.tab,key:proof.key,unit:proof.unit,hash:proof.hash}));
   const env={...ctx.now,domain:ctx.config.domain,mode:ctx.config.mode,id:uuid_,digest:digest_,
    commit:batch=>{batch.forEach(c=>{if(c.kind==='receipts')c.row.snapshot={...c.row.snapshot,departmentSource:proof};changes.push(c);});}};
   const result=mutation_(env,ctx.db,ctx.user,{action:'save',kind:'receipts',intent:'open',nonce:'SRC_'+identity,
    data:{unit:p.mapping.unit,name:(p.mapping.name+' · '+p.mapping.tab).slice(0,220),number:('SRC-'+p.mapping.code+'-'+identity.slice(0,20)),
     date:ctx.now.today,complete:'partial',details:'معلومات دریافت‌شده از گوگل‌شیت؛ ورق «'+p.mapping.tab+'»، ردیف '+item.row+'. نیازمند تطبیق، اسناد مؤید و راستی‌آزمایی.'},files:[]});
   created.push(result.row.id);
  }
  // Explicit atomic path: no sequential SpreadsheetApp fallback for imported batches.
  const result={created,skipped,next:p.next,receivedAt:ctx.now.now};
  if(changes.length||input.job){
    const requests=batchRequests_(ctx.config,ctx.indexes,changes);
    unityLog_(ctx,'sync','syncPage',input.job||unityJobId_(p.mapping),
      {created:created.length,skipped:skipped.length,next:p.next,total:p.total,offset:p.offset,automatic:!!input.job},requests);
  }
  return result;
}
