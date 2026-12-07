/**
 * Mazar M&E — Municipal Organization & Evaluation Register
 * Additive module. Does not alter canonical M&E registers or historical rows.
 */
const MZ_ORG_TABLES_ = Object.freeze({
  MZ_Org_Units: ['Org_ID','Parent_ID','Unit_Type','Name_Dari','Name_English','Official_Title','Mandate','Responsibilities_JSON','Legal_Basis','Location','Nahia_ID','Establishment_Status','Verification_Status','Relationship_Status','Sort_Order','Active','Revision','Created_At','Created_By','Updated_At','Updated_By','History_JSON'],
  MZ_Org_Positions: ['Position_ID','Org_ID','Title_Dari','Title_English','Grade','Approved_Count','Filled_Count','Reports_To_Position_ID','Responsibilities','Status','Verification_Status','Revision','Created_At','Created_By','Updated_At','Updated_By'],
  MZ_Org_Employees: ['Employee_ID','Position_ID','Org_ID','Full_Name','Title_Dari','Phone','Email','Appointment_Number','Appointment_Date','Grade','Employment_Status','Job_Description','Notes','Revision','Created_At','Created_By','Updated_At','Updated_By'],
  MZ_Org_Indicators: ['Indicator_ID','Target_Type','Name_Dari','Name_English','Description','Weight_Pct','Sort_Order','Active','Approval_Status','Updated_At','Updated_By'],
  MZ_Org_Evaluations: ['Evaluation_ID','Org_ID','Evaluation_Type','Period_From','Period_To','Title','Status','Total_Score','Classification','Evaluator_ID','Created_At','Created_By','Updated_At','Updated_By','Approved_At','Approved_By'],
  MZ_Org_Evaluation_Scores: ['Score_ID','Evaluation_ID','Indicator_ID','Indicator_Name','Weight_Pct','Score_Pct','Weighted_Score','Evidence','Finding','Corrective_Action','Due_Date','Updated_At','Updated_By'],
  MZ_Org_Audit: ['Audit_ID','Timestamp','Actor_ID','Action','Record_Type','Record_ID','Details_JSON']
});
const MZ_ORG_SEED_UNITS_ = [
  ['MZ-MUNI','','municipality','شاروالی مزارشریف','Mazar-e-Sharif Municipality','شاروالی','ادارۀ محلی مسئول تنظیم و ارائۀ خدمات شهری','ساختار مادر؛ جزئیات صلاحیت‌ها مطابق اسناد نافذ تکمیل گردد.'],
  ['MZ-MAYOR','MZ-MUNI','leadership','مقام شاروالی','Office of the Mayor','شاروال','رهبری عمومی، تصمیم‌گیری و صدور هدایت در حدود صلاحیت قانونی','عنوان و تشکیلات مطابق تشکیل منظورشده تأیید گردد.'],
  ['MZ-DEPUTY','MZ-MUNI','leadership','معاونیت شاروالی','Deputy Mayor Office','معاون شاروال','هماهنگی و پیگیری امور تفویض‌شده','رابطۀ گزارش‌دهی و صلاحیت تفویضی نیازمند تأیید است.'],
  ['MZ-GOV','MZ-MUNI','directorate','حکومتداری شهری','Urban Governance','رئیس / مسئول حکومتداری شهری','هماهنگی امور حکومتداری شهری و ارتباطات اداری','وجود و سطح تشکیلات مطابق تشکیل منظورشده تأیید گردد.'],
  ['MZ-SECTOR','MZ-MUNI','directorate','امور سکتوری و خدمات تخنیکی','Sectoral and Technical Services','رئیس / مسئول سکتوری','هماهنگی خدمات و امور تخنیکی شهری','عنوان رسمی و رابطۀ گزارش‌دهی نیازمند تأیید است.'],
  ['MZ-FINADMIN','MZ-MUNI','directorate','مالی و امور اداری','Finance and Administration','رئیس / مسئول مالی و اداری','امور مالی، محاسبه و پشتیبانی اداری','عنوان رسمی مطابق تشکیل تأیید گردد.'],
  ['MZ-ME','MZ-MUNI','office','آمریت نظارت و ارزیابی','Monitoring and Evaluation Office','آمر نظارت و ارزیابی','نظارت، ارزیابی، راستی‌آزمایی، تحلیل شواهد و گزارش‌دهی به مقام شاروالی','مطابق وظایف رسمی آمر نظارت و ارزیابی؛ رابطۀ اداری در تشکیل تأیید گردد.'],
  ['MZ-INTERNAL-INSPECTION','MZ-MUNI','office','تفتیش داخلی','Internal Inspection','آمر / مسئول تفتیش داخلی','بررسی و تفتیش داخلی در حدود صلاحیت منظورشده','استقلال وظیفوی و رابطۀ گزارش‌دهی باید از سند رسمی تثبیت گردد.'],
  ['MZ-HR','MZ-MUNI','management','مدیریت منابع بشری','Human Resources Management','مدیر منابع بشری','تشکیل، استخدام، حاضری، سوابق پرسونل و انکشاف ظرفیت','عنوان و جایگاه تشکیلاتی تأیید گردد.'],
  ['MZ-PROC','MZ-MUNI','management','آمریت تدارکات و قراردادها','Procurement and Contracts Office','آمر تدارکات و قراردادها','تدارکات، داوطلبی، قراردادها و اسناد مربوط','عنوان و جایگاه تشکیلاتی تأیید گردد.'],
  ['MZ-REVENUE','MZ-MUNI','management','مدیریت عمومی عواید','General Revenue Management','مدیر عمومی عواید','پلان عواید، تحصیل، ثبت و گزارش‌دهی عواید','عنوان و جایگاه تشکیلاتی تأیید گردد.'],
  ['MZ-MARKET','MZ-MUNI','management','تنظیم مارکیت‌ها','Market Regulation','آمر / مسئول تنظیم مارکیت‌ها','تنظیم فعالیت‌های تجارتی و نظارت بر مارکیت‌ها','به‌عنوان آمریت/مدیریت ثبت شده؛ ریاست مستقل فرض نشده است.'],
  ['MZ-URBAN-PLANNING','MZ-MUNI','management','پلان‌گذاری شهری و تنظیم ساختمان','Urban Planning and Building Regulation','آمر / مسئول پلان‌گذاری و تنظیم ساختمان','پلان‌گذاری شهری، جواز و کنترول ساختمان‌ها','به‌عنوان آمریت/مدیریت ثبت شده؛ ریاست مستقل فرض نشده است.'],
  ['MZ-CLEAN','MZ-MUNI','management','آمریت تنظیف','Sanitation Office','آمر تنظیف','جمع‌آوری زباله، پاک‌کاری و خدمات تنظیفی','عنوان و رابطۀ گزارش‌دهی تأیید گردد.'],
  ['MZ-CLEAN-GREEN','MZ-MUNI','management','آمریت تنظیف و سرسبزی','Sanitation and Greenery Office','آمر تنظیف و سرسبزی','خدمات تنظیفی، سرسبزی، پارک‌ها و مراقبت ساحات سبز','عنوان و رابطۀ گزارش‌دهی تأیید گردد.'],
  ['MZ-TRANSPORT','MZ-MUNI','management','مدیریت ترانسپورت','Transport Management','مدیر ترانسپورت','وسایط و امور ترانسپورتی شاروالی و هماهنگی‌های مربوط','عنوان و صلاحیت دقیق تأیید گردد.'],
  ['MZ-SERVICES','MZ-MUNI','management','مدیریت خدمات','Services Management','مدیر خدمات','تنظیم و ارائۀ خدمات عملیاتی شاروالی','شرح وظایف و جایگاه تشکیلاتی تأیید گردد.'],
  ['MZ-FINANCE','MZ-MUNI','management','مدیریت مالی و محاسبه','Finance and Accounting Management','مدیر مالی و محاسبه','ثبت مالی، محاسبه، اسناد پرداخت و مصارف','رابطۀ آن با بخش مالی و اداری باید تأیید گردد.'],
  ['MZ-ARCHIVE','MZ-MUNI','office','آرشیف','Archive Office','مسئول آرشیف','ثبت، نگهداری، بازیابی و محافظت اسناد','جایگاه تشکیلاتی تأیید گردد.'],
  ['MZ-TRANSPORT-COMMITTEE','MZ-MUNI','committee','کمیته‌ها و هیئت‌های کاری','Committees and Working Groups','رئیس / عضو کمیته','اجرای صلاحیت‌های مشخص‌شده در حکم یا طرزالعمل مربوط','هر کمیته باید با حکم تشکیل و مدت اعتبار ثبت شود.']
];
for (let n=1;n<=12;n++) MZ_ORG_SEED_UNITS_.push(['MZ-NAHIA-'+String(n).padStart(2,'0'),'MZ-MUNI','district','ناحیه '+n,'District '+n,'آمر ناحیه '+n,'ارائۀ خدمات شهری و پیگیری امور محلی در حدود صلاحیت تفویض‌شده','سطح گزارش‌دهی، تشکیل و حدود صلاحیت مطابق سند رسمی تأیید گردد.']);
const MZ_ORG_SEED_INDICATORS_ = [
  ['ORG-I01','department','اجرای پلان کاری','Work-plan implementation','میزان تحقق اهداف و فعالیت‌های منظورشده',20],
  ['ORG-I02','department','کیفیت خدمات و نتایج','Service quality and outputs','کیفیت، به‌موقع بودن و انطباق خدمات با معیارها',20],
  ['ORG-I03','department','رعایت قوانین و هدایات','Legal and directive compliance','رعایت قوانین، مقررات، طرزالعمل‌ها و هدایات نافذ',15],
  ['ORG-I04','department','مدیریت مالی و عواید','Financial and revenue management','دقت اسناد مالی، شفافیت و تحقق عواید در حدود صلاحیت',15],
  ['ORG-I05','department','اسناد و گزارش‌دهی','Documentation and reporting','کامل بودن اسناد، ثبت معلومات و گزارش‌دهی به‌موقع',10],
  ['ORG-I06','department','رسیدگی به یافته‌های نظارتی','M&E corrective-action response','پاسخ‌دهی و اجرای اقدامات اصلاحی مستند',10],
  ['ORG-I07','department','مدیریت کارکنان و هماهنگی','Staff and coordination','تنظیم کارکنان، تقسیم وظایف و هماهنگی',10],
  ['ORG-D01','district','پاک‌کاری و تنظیف','Sanitation','پوشش و کیفیت خدمات تنظیفی ناحیه',20],
  ['ORG-D02','district','عواید و تحصیل','Revenue collection','ثبت و تحصیل عواید در حدود صلاحیت ناحیه',15],
  ['ORG-D03','district','کنترول ساختمان و شهرسازی','Building and urban control','پیگیری تخلفات ساختمانی و تطبیق هدایات',20],
  ['ORG-D04','district','خدمات و رسیدگی به شکایات','Services and complaints','رسیدگی به درخواست‌ها و شکایات شهروندان',15],
  ['ORG-D05','district','اجرای پلان و گزارش‌دهی','Plan and reporting','اجرای پلان ناحیه و ارائۀ گزارش مستند',15],
  ['ORG-D06','district','هماهنگی و اقدامات اصلاحی','Coordination and corrective actions','همکاری با ادارات و پیگیری یافته‌ها',15]
];
function mazarOrgContext_() {
  // Leadership may read the chart and reports; all mutation endpoints apply their own role guard.
  const ctx=workflowHubContext_();
  check_(ctx.user && ctx.user.active==='yes','access','حساب فعال و مجاز برای این بخش شناسایی نشد.');
  return ctx;
}
function mazarOrgManager_(ctx) { check_(isManager_(ctx.user), 'access', 'این عملیات فقط برای آمر سیستم مجاز است.'); }
function mazarOrgSheet_(book,name) {
  const sh=book.getSheetByName(name);
  check_(sh,'setup','دفتر تشکیلات آماده نیست؛ مدیر سیستم باید راه‌اندازی امن را اجرا کند.');
  const headers=MZ_ORG_TABLES_[name];
  check_(JSON.stringify(sh.getRange(1,1,1,headers.length).getDisplayValues()[0])===JSON.stringify(headers),'schema','ساختار دفتر تشکیلات با نسخۀ مورد انتظار یکسان نیست؛ هیچ معلوماتی تغییر نکرد.');
  return sh;
}
function mazarOrgRows_(book,name) {
  const sh=mazarOrgSheet_(book,name), headers=MZ_ORG_TABLES_[name], last=sh.getLastRow();
  if(last<2)return [];
  return sh.getRange(2,1,last-1,headers.length).getDisplayValues().map((row,i)=>{
    const o={_row:i+2}; headers.forEach((h,j)=>o[h]=row[j]); return o;
  }).filter(o=>headers.some(h=>o[h]!==''&&o[h]!=null));
}
function mazarOrgCell_(v) {
  if(v==null)return '';
  const s=typeof v==='object'?JSON.stringify(v):String(v);
  return s.charAt(0)==='='?"'"+s:s;
}
function mazarOrgAppend_(book,name,row) {
  const sh=mazarOrgSheet_(book,name), headers=MZ_ORG_TABLES_[name];
  sh.getRange(sh.getLastRow()+1,1,1,headers.length).setValues([headers.map(h=>mazarOrgCell_(row[h]))]);
}
function mazarOrgAudit_(book,ctx,action,type,id,details) {
  mazarOrgAppend_(book,'MZ_Org_Audit',{Audit_ID:uuid_('ORGAUD'),Timestamp:ctx.now.now,Actor_ID:ctx.user.id,Action:action,Record_Type:type,Record_ID:id,Details_JSON:JSON.stringify(details||{})});
}
function mazarOrgText_(v,max) { return String(v==null?'':v).trim().slice(0,max||1000); }
function mazarOrgBackup_(ctx,book) {
  const props=PropertiesService.getScriptProperties(), key='MZ_ORG_REGISTER_BACKUP';
  let id=props.getProperty(key)||'';
  if(id) { try { DriveApp.getFileById(id).getName(); return id; } catch(e) { id=''; } }
  check_(ctx.config.backups,'setup','پوشۀ پشتیبان سیستم تنظیم نشده است؛ پیش از ایجاد دفتر تشکیلات آن را تنظیم کنید.');
  id=DriveApp.getFileById(ctx.config.book).makeCopy('Mazar M&E — before organization register — '+ctx.now.now,DriveApp.getFolderById(ctx.config.backups)).getId();
  props.setProperty(key,id); return id;
}
function mazarOrgSetupRegister() {
  return locked_(function(){
    const ctx=mazarOrgContext_(); mazarOrgManager_(ctx);
    const book=SpreadsheetApp.openById(ctx.config.book);
    Object.keys(MZ_ORG_TABLES_).forEach(name=>{
      const sh=book.getSheetByName(name), headers=MZ_ORG_TABLES_[name];
      if(sh&&sh.getLastRow())check_(sh.getLastColumn()>=headers.length&&JSON.stringify(sh.getRange(1,1,1,headers.length).getDisplayValues()[0])===JSON.stringify(headers),'schema','ساختار شیت '+name+' متفاوت است؛ هیچ تغییری انجام نشد.');
    });
    const backupId=mazarOrgBackup_(ctx,book);
    Object.keys(MZ_ORG_TABLES_).forEach(name=>{
      let sh=book.getSheetByName(name);
      if(!sh)sh=book.insertSheet(name);
      if(!sh.getLastRow())sh.getRange(1,1,1,MZ_ORG_TABLES_[name].length).setValues([MZ_ORG_TABLES_[name]]).setFontWeight('bold').setBackground('#dcefee');
      sh.setFrozenRows(1); sh.setRightToLeft(true); sh.autoResizeColumns(1,Math.min(MZ_ORG_TABLES_[name].length,8));
    });
    if(!mazarOrgRows_(book,'MZ_Org_Units').length){
      MZ_ORG_SEED_UNITS_.forEach((r,i)=>mazarOrgAppend_(book,'MZ_Org_Units',{
        Org_ID:r[0],Parent_ID:r[1],Unit_Type:r[2],Name_Dari:r[3],Name_English:r[4],Official_Title:r[5],Mandate:r[6],
        Responsibilities_JSON:JSON.stringify([]),Legal_Basis:r[7],Establishment_Status:'proposed',
        Verification_Status:'awaiting_verification',Relationship_Status:r[0]==='MZ-MUNI'?'root':'proposed',
        Sort_Order:String(i+1),Active:'TRUE',Revision:'1',Created_At:ctx.now.now,Created_By:ctx.user.id,
        Updated_At:ctx.now.now,Updated_By:ctx.user.id,History_JSON:JSON.stringify([])
      }));
    }
    if(!mazarOrgRows_(book,'MZ_Org_Indicators').length) MZ_ORG_SEED_INDICATORS_.forEach((r,i)=>mazarOrgAppend_(book,'MZ_Org_Indicators',{
      Indicator_ID:r[0],Target_Type:r[1],Name_Dari:r[2],Name_English:r[3],Description:r[4],Weight_Pct:String(r[5]),
      Sort_Order:String(i+1),Active:'TRUE',Approval_Status:'draft',Updated_At:ctx.now.now,Updated_By:ctx.user.id
    }));
    mazarOrgAudit_(book,ctx,'setup','organization','MZ_ORG_REGISTER',{backupId:backupId});
    SpreadsheetApp.flush();
    return {ok:true,backupId:backupId,sheets:Object.keys(MZ_ORG_TABLES_),seededUnits:MZ_ORG_SEED_UNITS_.length,seededIndicators:MZ_ORG_SEED_INDICATORS_.length};
  });
}
function mazarOrgGetData() {
  const ctx=mazarOrgContext_(), book=SpreadsheetApp.openById(ctx.config.book);
  const ready=Object.keys(MZ_ORG_TABLES_).every(n=>book.getSheetByName(n));
  if(!ready)return {ready:false,role:ctx.user.role,user:ctx.user.name||'',setupRequired:isManager_(ctx.user)};
  const allPositions=mazarOrgRows_(book,'MZ_Org_Positions'),allEmployees=mazarOrgRows_(book,'MZ_Org_Employees');
  const scoped=String(ctx.user.role||'').toLowerCase()==='department';
  const allowedOrg=scoped?String(ctx.user.unit||''):'';
  const visiblePositions=scoped?allPositions.filter(r=>r.Org_ID===allowedOrg):allPositions;
  const visibleEmployees=scoped?allEmployees.filter(r=>r.Org_ID===allowedOrg):allEmployees;
  const data={ready:true,role:ctx.user.role,user:ctx.user.name||'',units:mazarOrgRows_(book,'MZ_Org_Units'),
    positions:visiblePositions,employees:visibleEmployees,
    indicators:mazarOrgRows_(book,'MZ_Org_Indicators'),evaluations:mazarOrgRows_(book,'MZ_Org_Evaluations'),
    scores:mazarOrgRows_(book,'MZ_Org_Evaluation_Scores')};
  return data;
}
function mazarOrgSaveUnit(input) {
  return locked_(function(){
    const ctx=mazarOrgContext_(); mazarOrgManager_(ctx);
    const book=SpreadsheetApp.openById(ctx.config.book), sh=mazarOrgSheet_(book,'MZ_Org_Units'), rows=mazarOrgRows_(book,'MZ_Org_Units'), d=input||{};
    const id=mazarOrgText_(d.id,80)||uuid_('ORG'), name=mazarOrgText_(d.nameDari,180);
    check_(name.length>=2,'input','نام رسمی واحد را وارد کنید.');
    const parent=mazarOrgText_(d.parentId,80);
    check_(!parent||parent!==id,'parent','واحد نمی‌تواند والد خودش باشد.');
    check_(!parent||rows.some(r=>r.Org_ID===parent),'parent','واحد والد پیدا نشد.');
    let p=parent, guard=0;
    while(p&&guard++<50){check_(p!==id,'cycle','ارتباط والد و فرزند حلقه ایجاد می‌کند.');const x=rows.find(r=>r.Org_ID===p);p=x?x.Parent_ID:'';}
    const old=rows.find(r=>r.Org_ID===id), now=ctx.now.now;
    const hist=old?JSON.parse(old.History_JSON||'[]'):[]; if(old)hist.push({at:now,by:ctx.user.id,before:{name:old.Name_Dari,parent:old.Parent_ID,verification:old.Verification_Status}});
    const row={Org_ID:id,Parent_ID:parent,Unit_Type:mazarOrgText_(d.unitType,40)||'management',Name_Dari:name,Name_English:mazarOrgText_(d.nameEnglish,180),
      Official_Title:mazarOrgText_(d.officialTitle,160),Mandate:mazarOrgText_(d.mandate,2000),Responsibilities_JSON:JSON.stringify(d.responsibilities||[]),
      Legal_Basis:mazarOrgText_(d.legalBasis,1000),Location:mazarOrgText_(d.location,200),Nahia_ID:mazarOrgText_(d.nahiaId,80),
      Establishment_Status:mazarOrgText_(d.establishmentStatus,40)||'proposed',Verification_Status:mazarOrgText_(d.verificationStatus,40)||'awaiting_verification',
      Relationship_Status:mazarOrgText_(d.relationshipStatus,40)||'proposed',Sort_Order:String(Number(d.sortOrder)||0),Active:d.active===false?'FALSE':'TRUE',
      Revision:String(old?Number(old.Revision||0)+1:1),Created_At:old?old.Created_At:now,Created_By:old?old.Created_By:ctx.user.id,Updated_At:now,Updated_By:ctx.user.id,History_JSON:JSON.stringify(hist)};
    const values=MZ_ORG_TABLES_.MZ_Org_Units.map(h=>mazarOrgCell_(row[h]));
    if(old)sh.getRange(old._row,1,1,values.length).setValues([values]);else sh.getRange(sh.getLastRow()+1,1,1,values.length).setValues([values]);
    mazarOrgAudit_(book,ctx,old?'update':'create','unit',id,{name:name}); return {ok:true,id:id};
  });
}
function mazarOrgSavePosition(input) {
  return locked_(function(){
    const ctx=mazarOrgContext_(); mazarOrgManager_(ctx); const book=SpreadsheetApp.openById(ctx.config.book),sh=mazarOrgSheet_(book,'MZ_Org_Positions'),rows=mazarOrgRows_(book,'MZ_Org_Positions'),d=input||{};
    const id=mazarOrgText_(d.id,80)||uuid_('POS'),org=mazarOrgText_(d.orgId,80),title=mazarOrgText_(d.titleDari,160);
    check_(title&&mazarOrgRows_(book,'MZ_Org_Units').some(x=>x.Org_ID===org),'required','واحد و عنوان بست را انتخاب کنید.');
    const old=rows.find(x=>x.Position_ID===id),now=ctx.now.now;
    check_(!rows.some(x=>x.Position_ID!==id&&x.Org_ID===org&&x.Title_Dari===title&&x.Status!=='archived'),'duplicate','بست مشابه ثبت شده است.');
    const parent=mazarOrgText_(d.reportsTo,80);let cursor=parent,seen=new Set([id]);while(cursor){check_(!seen.has(cursor),'cycle','حلقه گزارش‌دهی');seen.add(cursor);const p=rows.find(x=>x.Position_ID===cursor);check_(p,'parent','بست مافوق پیدا نشد.');cursor=p.Reports_To_Position_ID;}
    check_(d.verificationStatus!=='vacant'||(d.filledCount!==''&&d.filledCount!=null&&Number(d.filledCount)===0&&String(d.responsibilities||'').trim()),'vacancy','برای بست خالی، تعداد صفر و مرجع تأیید را درج کنید.');
    const row={Position_ID:id,Org_ID:org,Title_Dari:title,Title_English:mazarOrgText_(d.titleEnglish,160),Grade:mazarOrgText_(d.grade,50),
      Approved_Count:String(Math.max(0,Number(d.approvedCount)||0)),Filled_Count:d.filledCount===''||d.filledCount==null?'':String(Math.max(0,Number(d.filledCount)||0)),
      Reports_To_Position_ID:mazarOrgText_(d.reportsTo,80),Responsibilities:mazarOrgText_(d.responsibilities,2000),Status:mazarOrgText_(d.status,40)||'proposed',
      Verification_Status:mazarOrgText_(d.verificationStatus,40)||'awaiting_verification',Revision:String(old?Number(old.Revision||0)+1:1),
      Created_At:old?old.Created_At:now,Created_By:old?old.Created_By:ctx.user.id,Updated_At:now,Updated_By:ctx.user.id};
    const vals=MZ_ORG_TABLES_.MZ_Org_Positions.map(h=>mazarOrgCell_(row[h])); if(old)sh.getRange(old._row,1,1,vals.length).setValues([vals]);else sh.getRange(sh.getLastRow()+1,1,1,vals.length).setValues([vals]);
    mazarOrgAudit_(book,ctx,old?'update':'create','position',id,{org:org,title:title});return {ok:true,id:id};
  });
}
function mazarOrgSaveEmployee(input) {
  return locked_(function(){
    const ctx=mazarOrgContext_();mazarOrgManager_(ctx);const book=SpreadsheetApp.openById(ctx.config.book),sh=mazarOrgSheet_(book,'MZ_Org_Employees'),rows=mazarOrgRows_(book,'MZ_Org_Employees'),d=input||{};
    const id=mazarOrgText_(d.id,80)||uuid_('EMP'),org=mazarOrgText_(d.orgId,80),name=mazarOrgText_(d.name,160);
    check_(name&&mazarOrgRows_(book,'MZ_Org_Units').some(x=>x.Org_ID===org),'required','نام کارمند و واحد اداری را انتخاب کنید.');
    const pos=mazarOrgText_(d.positionId,80);check_(!pos||mazarOrgRows_(book,'MZ_Org_Positions').some(x=>x.Position_ID===pos&&x.Org_ID===org),'position','بست انتخاب‌شده پیدا نشد یا مربوط به واحد دیگری است.');
    const old=rows.find(x=>x.Employee_ID===id),now=ctx.now.now;
    const row={Employee_ID:id,Position_ID:pos,Org_ID:org,Full_Name:name,Title_Dari:mazarOrgText_(d.titleDari,160),Phone:mazarOrgText_(d.phone,50),Email:mazarOrgText_(d.email,160),
      Appointment_Number:mazarOrgText_(d.appointmentNumber,100),Appointment_Date:mazarOrgText_(d.appointmentDate,30),Grade:mazarOrgText_(d.grade,50),
      Employment_Status:mazarOrgText_(d.status,40)||'active',Job_Description:mazarOrgText_(d.jobDescription,3000),Notes:mazarOrgText_(d.notes,1500),
      Revision:String(old?Number(old.Revision||0)+1:1),Created_At:old?old.Created_At:now,Created_By:old?old.Created_By:ctx.user.id,Updated_At:now,Updated_By:ctx.user.id};
    const vals=MZ_ORG_TABLES_.MZ_Org_Employees.map(h=>mazarOrgCell_(row[h]));if(old)sh.getRange(old._row,1,1,vals.length).setValues([vals]);else sh.getRange(sh.getLastRow()+1,1,1,vals.length).setValues([vals]);
    mazarOrgAudit_(book,ctx,old?'update':'create','employee',id,{org:org,name:name});return {ok:true,id:id};
  });
}
function mazarOrgSaveIndicator(input) {
  return locked_(function(){
    const ctx=mazarOrgContext_();mazarOrgManager_(ctx);const book=SpreadsheetApp.openById(ctx.config.book),sh=mazarOrgSheet_(book,'MZ_Org_Indicators'),rows=mazarOrgRows_(book,'MZ_Org_Indicators'),d=input||{};
    const id=mazarOrgText_(d.id,80)||uuid_('IND'),name=mazarOrgText_(d.nameDari,180),weight=Number(d.weight);
    check_(name&&Number.isFinite(weight)&&weight>=0&&weight<=100,'input','عنوان شاخص و وزن بین صفر تا ۱۰۰ لازم است.');
    const old=rows.find(x=>x.Indicator_ID===id),row={Indicator_ID:id,Target_Type:mazarOrgText_(d.targetType,40)||'department',Name_Dari:name,Name_English:mazarOrgText_(d.nameEnglish,180),
      Description:mazarOrgText_(d.description,1000),Weight_Pct:String(weight),Sort_Order:String(Number(d.sortOrder)||0),Active:d.active===false?'FALSE':'TRUE',
      Approval_Status:'draft',Updated_At:ctx.now.now,Updated_By:ctx.user.id};
    const vals=MZ_ORG_TABLES_.MZ_Org_Indicators.map(h=>mazarOrgCell_(row[h]));if(old)sh.getRange(old._row,1,1,vals.length).setValues([vals]);else sh.getRange(sh.getLastRow()+1,1,1,vals.length).setValues([vals]);
    mazarOrgAudit_(book,ctx,'save','indicator',id,{weight:weight});return {ok:true,id:id};
  });
}
function mazarOrgApproveIndicatorPolicy() {
  return locked_(function(){
    const ctx=mazarOrgContext_();mazarOrgManager_(ctx);const book=SpreadsheetApp.openById(ctx.config.book),sh=mazarOrgSheet_(book,'MZ_Org_Indicators'),rows=mazarOrgRows_(book,'MZ_Org_Indicators').filter(x=>x.Active==='TRUE');
    ['department','district'].forEach(type=>{const group=rows.filter(x=>x.Target_Type===type);if(!group.length)return;const total=group.reduce((a,x)=>a+Number(x.Weight_Pct||0),0);check_(Math.abs(total-100)<0.001,'weights','مجموع وزن شاخص‌های '+type+' باید دقیقاً ۱۰۰ باشد؛ اکنون '+total+' است.');});
    rows.forEach(r=>sh.getRange(r._row,9,1,1).setValue('approved'));
    mazarOrgAudit_(book,ctx,'approvePolicy','indicators','all',{count:rows.length});return {ok:true,count:rows.length};
  });
}
function mazarOrgSaveEvaluation(input) {
  return locked_(function(){
    const ctx=mazarOrgContext_(),book=SpreadsheetApp.openById(ctx.config.book),d=input||{};
    const manager=isManager_(ctx.user);check_(manager||['expert','admin'].includes(String(ctx.user.role||'').toLowerCase()),'access','ثبت ارزیابی برای این حساب مجاز نیست.');
    const units=mazarOrgRows_(book,'MZ_Org_Units'),unit=units.find(x=>x.Org_ID===d.orgId);check_(unit,'unit','واحد مورد ارزیابی پیدا نشد.');
    const from=mazarOrgText_(d.from,20),to=mazarOrgText_(d.to,20);check_(/^\d{4}-\d{2}-\d{2}$/.test(from)&&/^\d{4}-\d{2}-\d{2}$/.test(to)&&from<=to,'date','دورۀ ارزیابی معتبر نیست.');
    const indicators=mazarOrgRows_(book,'MZ_Org_Indicators').filter(x=>x.Active==='TRUE'&&x.Target_Type===(unit.Unit_Type==='district'?'district':'department'));
    check_(indicators.length,'indicators','برای این نوع واحد شاخص فعال موجود نیست.');
    const allApproved=indicators.every(x=>x.Approval_Status==='approved');
    const id=mazarOrgText_(d.id,100)||uuid_('ORGEVAL'),evSheet=mazarOrgSheet_(book,'MZ_Org_Evaluations'),evRows=mazarOrgRows_(book,'MZ_Org_Evaluations'),old=evRows.find(x=>x.Evaluation_ID===id);
    const requested=mazarOrgText_(d.status,30)==='approved';if(requested)check_(manager&&allApproved,'approval','تأیید نهایی فقط توسط آمر سیستم و پس از تصویب وزن شاخص‌ها مجاز است.');
    const scoreSheet=mazarOrgSheet_(book,'MZ_Org_Evaluation_Scores'),scoreRows=mazarOrgRows_(book,'MZ_Org_Evaluation_Scores'),inputScores=Array.isArray(d.scores)?d.scores:[];
    const byId=new Map(inputScores.map(x=>[String(x.indicatorId),x])),pending=[];let total=0,weightTotal=0,complete=true;
    indicators.forEach(ind=>{
      const scoreInput=byId.get(ind.Indicator_ID);
      if(!scoreInput||scoreInput.score===''||scoreInput.score==null){complete=false;return;}
      const val=Number(scoreInput.score),weight=Number(ind.Weight_Pct);check_(Number.isFinite(val)&&val>=0&&val<=100,'score','نمرۀ هر شاخص باید بین صفر تا ۱۰۰ باشد.');
      const evidence=mazarOrgText_(scoreInput.evidence,2000);check_(evidence.length>0,'evidence','برای هر نمره، مرجع یا شواهد مستند درج کنید.');
      total+=val*weight/100;weightTotal+=weight;
      const sid=id+':'+ind.Indicator_ID,oldScore=scoreRows.find(x=>x.Score_ID===sid);
      pending.push({old:oldScore,row:{Score_ID:sid,Evaluation_ID:id,Indicator_ID:ind.Indicator_ID,Indicator_Name:ind.Name_Dari,Weight_Pct:String(weight),Score_Pct:String(val),Weighted_Score:String((val*weight/100).toFixed(2)),
        Evidence:evidence,Finding:mazarOrgText_(scoreInput.finding,1500),Corrective_Action:mazarOrgText_(scoreInput.action,1500),Due_Date:mazarOrgText_(scoreInput.dueDate,20),Updated_At:ctx.now.now,Updated_By:ctx.user.id}});
    });
    if(requested)check_(complete&&Math.abs(weightTotal-100)<0.001,'incomplete','برای تأیید نهایی، تمام شاخص‌ها و شواهد آن‌ها تکمیل باشد و مجموع وزن‌ها ۱۰۰ باشد.');
    // All validation is complete before the first write.
    pending.forEach(item=>{const vals=MZ_ORG_TABLES_.MZ_Org_Evaluation_Scores.map(h=>mazarOrgCell_(item.row[h]));if(item.old)scoreSheet.getRange(item.old._row,1,1,vals.length).setValues([vals]);else scoreSheet.getRange(scoreSheet.getLastRow()+1,1,1,vals.length).setValues([vals]);});
    const now=ctx.now.now,classification=total>=90?'excellent':total>=80?'very_good':total>=70?'good':total>=60?'improvement':'unsatisfactory';
    const row={Evaluation_ID:id,Org_ID:unit.Org_ID,Evaluation_Type:unit.Unit_Type==='district'?'district':'department',Period_From:from,Period_To:to,Title:mazarOrgText_(d.title,180)||('ارزیابی '+unit.Name_Dari),Status:requested?'approved':'draft',
      Total_Score:complete&&Math.abs(weightTotal-100)<0.001?total.toFixed(2):'',Classification:complete?classification:'',Evaluator_ID:old?old.Evaluator_ID:ctx.user.id,Created_At:old?old.Created_At:now,Created_By:old?old.Created_By:ctx.user.id,Updated_At:now,Updated_By:ctx.user.id,
      Approved_At:requested?now:(old?old.Approved_At:''),Approved_By:requested?ctx.user.id:(old?old.Approved_By:'')};
    const vals=MZ_ORG_TABLES_.MZ_Org_Evaluations.map(h=>mazarOrgCell_(row[h]));if(old)evSheet.getRange(old._row,1,1,vals.length).setValues([vals]);else evSheet.getRange(evSheet.getLastRow()+1,1,1,vals.length).setValues([vals]);
    mazarOrgAudit_(book,ctx,old?'updateEvaluation':'createEvaluation','evaluation',id,{org:unit.Name_Dari,status:row.Status,score:row.Total_Score});return {ok:true,id:id,status:row.Status,score:row.Total_Score};
  });
}
function mazarOrgApproveEvaluation(id) {
  return locked_(function(){
    const ctx=mazarOrgContext_();mazarOrgManager_(ctx);
    const book=SpreadsheetApp.openById(ctx.config.book),sh=mazarOrgSheet_(book,'MZ_Org_Evaluations');
    const ev=mazarOrgRows_(book,'MZ_Org_Evaluations').find(x=>x.Evaluation_ID===String(id));
    check_(ev,'missing','ارزیابی پیدا نشد.');check_(ev.Status==='draft','state','فقط ارزیابی پیش‌نویس قابل تأیید است.');
    const unit=mazarOrgRows_(book,'MZ_Org_Units').find(x=>x.Org_ID===ev.Org_ID);
    const type=unit&&unit.Unit_Type==='district'?'district':'department';
    const indicators=mazarOrgRows_(book,'MZ_Org_Indicators').filter(x=>x.Active==='TRUE'&&x.Target_Type===type);
    check_(indicators.length&&indicators.every(x=>x.Approval_Status==='approved'),'policy','شاخص‌های این نوع ارزیابی هنوز تصویب نشده‌اند.');
    const scores=mazarOrgRows_(book,'MZ_Org_Evaluation_Scores').filter(x=>x.Evaluation_ID===String(id));
    check_(scores.length===indicators.length&&scores.every(x=>x.Evidence&&x.Score_Pct!==''),'evidence','تمام شاخص‌ها باید نمره و شواهد داشته باشند.');
    const weight=scores.reduce((a,x)=>a+Number(x.Weight_Pct||0),0),total=scores.reduce((a,x)=>a+Number(x.Weighted_Score||0),0);
    check_(Math.abs(weight-100)<0.001,'weights','مجموع وزن‌های ثبت‌شده ۱۰۰ نیست.');
    const classification=total>=90?'excellent':total>=80?'very_good':total>=70?'good':total>=60?'improvement':'unsatisfactory';
    sh.getRange(ev._row,7,1,10).setValues([['approved',total.toFixed(2),classification,ev.Evaluator_ID,ev.Created_At,ev.Created_By,ctx.now.now,ctx.user.id,ctx.now.now,ctx.user.id]]);
    mazarOrgAudit_(book,ctx,'approveEvaluation','evaluation',id,{score:total.toFixed(2)});return {ok:true,score:total.toFixed(2)};
  });
}
function mazarOrgArchiveUnit(id) {
  return locked_(function(){
    const ctx=mazarOrgContext_();mazarOrgManager_(ctx);const book=SpreadsheetApp.openById(ctx.config.book),sh=mazarOrgSheet_(book,'MZ_Org_Units'),row=mazarOrgRows_(book,'MZ_Org_Units').find(x=>x.Org_ID===String(id));
    check_(row&&row.Org_ID!=='MZ-MUNI','missing','واحد پیدا نشد یا واحد مادر قابل آرشیف نیست.');
    const children=mazarOrgRows_(book,'MZ_Org_Units').some(x=>x.Parent_ID===row.Org_ID&&x.Active==='TRUE');
    check_(!children,'children','ابتدا واحدهای فرزند را منتقل یا آرشیف کنید.');
    sh.getRange(row._row,16).setValue('FALSE');sh.getRange(row._row,17).setValue(String(Number(row.Revision||0)+1));sh.getRange(row._row,20).setValue(ctx.now.now);sh.getRange(row._row,21).setValue(ctx.user.id);
    mazarOrgAudit_(book,ctx,'archive','unit',id,{});return {ok:true};
  });
}
function mazarOrgSelfCheck() {
  const ctx=mazarOrgContext_(),book=SpreadsheetApp.openById(ctx.config.book),missing=Object.keys(MZ_ORG_TABLES_).filter(n=>!book.getSheetByName(n));
  return {ok:!missing.length,missing:missing,units:missing.length?0:mazarOrgRows_(book,'MZ_Org_Units').length,employees:missing.length?0:mazarOrgRows_(book,'MZ_Org_Employees').length,evaluations:missing.length?0:mazarOrgRows_(book,'MZ_Org_Evaluations').length};
}

// Official 1405 scan, progressive candidate batch. No employee occupancy inferred.
const MZ_ORG_1405_BATCH_ = [["MZ-MAYOR","MZ-MUNI","leadership","مقام شاروالی","شاروال",1,1,1],["MZ-DEPUTY","MZ-MAYOR","leadership","معاونیت شاروالی","معاون شاروال",2,1,1],["MZ-INTERNAL-INSPECTION","MZ-MAYOR","office","آمریت تفتیش","آمر تفتیش",3,1,1],["MZ-OFFICE","MZ-MAYOR","office","آمریت دفتر","آمر دفتر",3,1,1],["MZ-DAWAT","MZ-MAYOR","office","آمریت دعوت و ارشاد","آمر دعوت و ارشاد",3,1,1],["MZ-ME","MZ-DEPUTY","office","آمریت نظارت و ارزیابی","آمر نظارت و ارزیابی",3,1,1],["MZ-GOV","MZ-DEPUTY","directorate","ریاست حکومتداری شهری","رئیس حکومتداری شهری",2,1,2],["MZ-SECTOR","MZ-DEPUTY","directorate","ریاست فنی و مسلکی","رئیس فنی و مسلکی",2,1,4],["MZ-FINADMIN","MZ-DEPUTY","directorate","ریاست عواید و محاسبه","رئیس عواید و محاسبه",2,1,3],["MZ-ADMIN","MZ-DEPUTY","office","آمریت اداری","آمر اداری",3,1,8],["MZ-PROC","MZ-FINADMIN","office","آمریت تدارکات و قراردادها","آمر تدارکات و قراردادها",3,1,3],["MZ-REVENUE","MZ-FINADMIN","office","آمریت عواید","آمر عواید",3,1,3],["MZ-CLEAN-GREEN","MZ-SECTOR","office","آمریت تنظیف و سرسبزی","آمر تنظیف و سرسبزی",3,1,4],["MZ-HR","MZ-ADMIN","management","مدیریت عمومی امور کارکنان","مدیر عمومی امور کارکنان",4,1,8],["MZ-TRANSPORT","MZ-ADMIN","management","مدیریت ترانسپورت","مدیر ترانسپورت",5,1,8],["MZ-SERVICES","MZ-ADMIN","management","مدیریت عمومی خدمات","مدیر عمومی خدمات",4,1,8],["MZ-NAHIA-01","MZ-DEPUTY","district","ناحیه 1","آمر ناحیه 1",3,1,7],["MZ-NAHIA-02","MZ-DEPUTY","district","ناحیه 2","آمر ناحیه 2",3,1,7],["MZ-NAHIA-03","MZ-DEPUTY","district","ناحیه 3","آمر ناحیه 3",3,1,7],["MZ-NAHIA-04","MZ-DEPUTY","district","ناحیه 4","آمر ناحیه 4",3,1,7],["MZ-NAHIA-05","MZ-DEPUTY","district","ناحیه 5","آمر ناحیه 5",3,1,7],["MZ-NAHIA-06","MZ-DEPUTY","district","ناحیه 6","آمر ناحیه 6",3,1,7],["MZ-NAHIA-07","MZ-DEPUTY","district","ناحیه 7","آمر ناحیه 7",3,1,7],["MZ-NAHIA-08","MZ-DEPUTY","district","ناحیه 8","آمر ناحیه 8",3,1,7],["MZ-NAHIA-09","MZ-DEPUTY","district","ناحیه 9","آمر ناحیه 9",3,1,7],["MZ-NAHIA-10","MZ-DEPUTY","district","ناحیه 10","آمر ناحیه 10",3,1,7],["MZ-NAHIA-11","MZ-DEPUTY","district","ناحیه 11","آمر ناحیه 11",3,1,7],["MZ-NAHIA-12","MZ-DEPUTY","district","ناحیه 12","آمر ناحیه 12",3,1,7]];
function mazarOrg1405Plan_(units,positions){
 const out=[]; const norm=v=>String(v||'').trim().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/\s+/g,' ');
 MZ_ORG_1405_BATCH_.forEach(r=>{const [id,parent,type,name,title,grade,count,page]=r,old=units.find(u=>u.Org_ID===id),other=units.find(u=>u.Org_ID!==id&&norm(u.Name_Dari)===norm(name));
 const conflict=!!other||!!(old&&(old.Verification_Status==='verified'||old.Active==='FALSE')&&(old.Parent_ID!==parent||old.Name_Dari!==name||old.Active==='FALSE'));
 const pid='POS-1405-'+id,existing=positions.find(p=>p.Position_ID===pid||p.Org_ID===id&&norm(p.Title_Dari)===norm(title));
 out.push({id,parent,type,name,title,grade,count,page,unitAction:conflict?'conflict':old?'retain':'add',positionAction:conflict?'conflict':existing?'retain':'add',positionId:pid,existingName:old?old.Name_Dari:'',existingParent:old?old.Parent_ID:''});});return out;
}
function mazarOrg1405Preview(){const ctx=mazarOrgContext_();mazarOrgManager_(ctx);const b=SpreadsheetApp.openById(ctx.config.book);return mazarOrg1405Plan_(mazarOrgRows_(b,'MZ_Org_Units'),mazarOrgRows_(b,'MZ_Org_Positions'));}
function mazarOrg1405Import(){return locked_(function(){const ctx=mazarOrgContext_();mazarOrgManager_(ctx);const b=SpreadsheetApp.openById(ctx.config.book),units=mazarOrgRows_(b,'MZ_Org_Units'),positions=mazarOrgRows_(b,'MZ_Org_Positions'),plan=mazarOrg1405Plan_(units,positions);check_(ctx.config.backups,'setup','پوشه پشتیبان تنظیم نشده است.');const backupId=DriveApp.getFileById(ctx.config.book).makeCopy('Mazar M&E — 1405 import — '+ctx.now.now,DriveApp.getFolderById(ctx.config.backups)).getId();let added=0;const known=new Set(units.map(u=>u.Org_ID));plan.forEach(r=>{if(r.unitAction==='conflict'||!known.has(r.parent))return;const source='تشکیل سال مالی 1405 شاروالی مزارشریف، صفحه '+r.page+'؛ قرائت اولیه، نیازمند بررسی';const meta={Revision:'1',Created_At:ctx.now.now,Created_By:ctx.user.id,Updated_At:ctx.now.now,Updated_By:ctx.user.id};if(r.unitAction==='add'){mazarOrgAppend_(b,'MZ_Org_Units',Object.assign({Org_ID:r.id,Parent_ID:r.parent,Unit_Type:r.type,Name_Dari:r.name,Official_Title:r.title,Legal_Basis:source,Establishment_Status:'approved',Verification_Status:'awaiting_verification',Relationship_Status:'unverified',Active:'TRUE',History_JSON:'[]'},meta));known.add(r.id);mazarOrgAudit_(b,ctx,'import','unit',r.id,{source,backupId});added++;}if(r.positionAction==='add'&&known.has(r.id)){mazarOrgAppend_(b,'MZ_Org_Positions',Object.assign({Position_ID:r.positionId,Org_ID:r.id,Title_Dari:r.title,Grade:String(r.grade),Approved_Count:String(r.count),Filled_Count:'',Status:'incomplete',Verification_Status:'awaiting_verification',Responsibilities:'',},meta));mazarOrgAudit_(b,ctx,'import','position',r.positionId,{source,backupId});added++;}});SpreadsheetApp.flush();return {added,backupId,plan};});}

// Progressive evidence register: QR destinations are immutable; mappings require manager confirmation.
const MZ_ORG_QR_SOURCE_=[["U01","مدیریت منابع بشری و امور اداری","116w3gEOmtV9qRNU1SFs3SqmfaqaVwl6UKCibX3ZYdLA","MZ-HR"],["U02","مرجع مسئول پلان","1BugbcNbvLgslaiF9qgbCShQMUExC4meXb2uDVGK7B6Q",""],["U03","آرشیف و مراسلات","1QVI8GmblP_D5F5j73T0ItWrQ3x8cdJnchPhEUREpHII","MZ-ARCHIVE"],["U04","دفتر مقام شاروالی","1HVvdua-21V1aeeS6V5naRTvSLxflc8z1Mhoi1JKjgh8","MZ-OFFICE"],["U05","مدیریت انجنیری","1UCKS5CBig80JiwvF9MiORtC_yRCYfbhmKmxDLI62M08",""],["U06","آمریت تدارکات و قراردادها","1xANtuA8eWOu2VZPEKXPQ-sZYTpkAIlgzvoOEfYzsb0A","MZ-PROC"],["U07","مدیریت مالی و محاسبه","1Zb_K2_wLnSOdaukJaC3xASV8DiY_5s0Zpvl6PQxfhgw","MZ-FINANCE"],["U08","مدیریت عمومی عواید","1rjAEcYgU-sw36s_FeSXa8_MJUkGb4xHvSQXOWlFQyj8","MZ-REVENUE"],["U09","املاک و اجاره‌ها","1924kbng41LE6QMyj_8bQpojtzDFNZf3s_hCEUuBte8E",""],["U10","کمیته تکس و ویزه","18_tuuDzSypgAhW2UgYkvZEfvmTDDHSRkRNFsVap2KJY",""],["U11","پلان‌گذاری شهری","1GmNSrYPATcZl9ja9dF5VGrBAhFhnR5WngJUN4CjfFBc","MZ-URBAN-PLANNING"],["U12","آمریت تنظیم مارکیت‌ها","1AfczXRmgqIi9ms3CuUMGzXz3CvQsfCn3s6xUQzNLOYI","MZ-MARKET"],["U13","مدیریت خدمات","1MYp26GlcHNTI5xf3LdAUC8M3DS3jFUePfoCeV0Ro8po","MZ-SERVICES"],["U14","آمریت تنظیف","1HSA8wEjXwHZfh-szewwo8FSwUdXCmnE_kB-flXEUXe0","MZ-CLEAN"],["U15","سرسبزی","1VdUa0XirmMudHreqoSFiMtCDkDLILOtGb6tx4jKP4Vo",""],["U16","مدیریت ترانسپورت","1ST5i4iADtbdRz_ZiCrFM29rwbqLIbEcBCussQoJYAiQ","MZ-TRANSPORT"],["U17","حکومتداری شهری","13foHkZLXkE_ezoZh_PNzhsNVD1si0W3Fw1_JUk6wXzE","MZ-GOV"],["U18","تفتیش داخلی","1ovDWHJgLEc7bKPsncMw3bv7v2Ov5zHgz6v9krwD2qys","MZ-INTERNAL-INSPECTION"]];
const MZ_ORG_LEGAL_DUTIES_=["ارائه مشوره های حقوقی و شرعی در طرح و تطبیق خط مشی، پروسیجر ها و پلان استراتیژیک؛","ارائه مشوره در تهیه و ترتیب پالیسی های شاروالی مربوطه؛","ارائه مشوره های حقوقی و شرعی در قسمت طرح و تطبیق حکومتداری محلی مناسب به شاروالی؛","ارائه مشوره ها در طرح و ترتیب چارچوب تطبیق پالیسی شاروالی ها؛","ارائه مشوره در حل مسایل حقوقی و شرعی ناشی از تطبیق پالیسی های ریاست عمومی انسجام امور شاروالی ها؛","ارائه مشوره ها در جهت طرح و انکشاف قوانین، مقررات، احکام، مصوبات و فرامین نافذه عرصه های مربوطه؛","ارائه مشوره ها در رابطه به ایجاد تسهیلات و زمینه های تطبیق و تحقق پلان ها و برنامه ها؛","ارائه مشوره های شرعی و حقوقی مربوط به قضایای مختلف به کارکنان و شاروالی مربوطه؛","ارائه مشوره های حقوقی و شرعی در حل مناقشه و منازعات ساحات غیر پلانی مسکونی در همکاری با شوراهای، محاکم و اقدامات مناسب در زمینه؛","ترتیب پلان کاری ماهوار، ربعوار و سالانه در مطابقت با پلان عمومی بمنظور رسیدن به اهداف تعیین شده؛","ارائه گزارش ماهوار، ربعوار، سالانه و عندالضرورت از فعالیت ها و دست آورد های بخش مربوطه؛","اجرای سایر وظایف مرتبط به وظیفه که از طرف آمر بخش مربوطه سپرده می شود؛","هماهنگی و تأمین ارتباط با بخش های مربوط و سایر بخش های ذیربط جهت انسجام بهتر امور؛"];
const MZ_ORG_LINK_HEADERS_=['Record_ID','Org_ID','Position_ID','Employee_ID','Responsibility_ID','QR_Code','Letter_ID','Required_Data','Format','Frequency','KPI','Verification_Method','Evidence_ID','Evaluation_ID','Followup_ID','Status','Source','Official_Wording','Updated_At','Updated_By'];
function mazarOrgLinkSheet_(b){const h=b.getSheetByName('MZ_Org_Responsibility_Links');check_(h,'setup','ابتدا دفتر ارتباطات را آماده کنید.');check_(JSON.stringify(h.getRange(1,1,1,MZ_ORG_LINK_HEADERS_.length).getDisplayValues()[0])===JSON.stringify(MZ_ORG_LINK_HEADERS_),'schema','ساختار دفتر متفاوت است.');return h;}
function mazarOrgLinkRows_(b){const h=mazarOrgLinkSheet_(b);if(h.getLastRow()<2)return [];return h.getRange(2,1,h.getLastRow()-1,MZ_ORG_LINK_HEADERS_.length).getDisplayValues().map((v,i)=>{const o={_row:i+2};MZ_ORG_LINK_HEADERS_.forEach((k,j)=>o[k]=v[j]);return o;});}
function mazarOrgSetupLinks(){return locked_(function(){const c=mazarOrgContext_();mazarOrgManager_(c);const b=SpreadsheetApp.openById(c.config.book);mazarOrgSheet_(b,'MZ_Org_Audit');check_(c.config.backups,'setup','پوشه پشتیبان تنظیم نشده است.');const backupId=DriveApp.getFileById(c.config.book).makeCopy('Mazar M&E before responsibility links '+c.now.now,DriveApp.getFolderById(c.config.backups)).getId();let h=b.getSheetByName('MZ_Org_Responsibility_Links');if(!h){h=b.insertSheet('MZ_Org_Responsibility_Links');h.getRange(1,1,1,MZ_ORG_LINK_HEADERS_.length).setValues([MZ_ORG_LINK_HEADERS_]);h.setFrozenRows(1);h.setRightToLeft(true);}h=mazarOrgLinkSheet_(b);mazarOrgAudit_(b,c,'setup','responsibility_links','MZ_Org_Responsibility_Links',{backupId});return {ok:true,backupId};});}
function mazarOrgProfileLinks(id){const c=mazarOrgContext_(),b=SpreadsheetApp.openById(c.config.book);check_(String(c.user.role).toLowerCase()!=='department'||String(c.user.unit)===String(id),'access','دسترسی محدود است.');const units=mazarOrgRows_(b,'MZ_Org_Units');check_(units.some(u=>u.Org_ID===id),'unit','واحد نامعتبر');return {ready:!!b.getSheetByName('MZ_Org_Responsibility_Links'),qr:MZ_ORG_QR_SOURCE_.filter(r=>r[3]===id).map(r=>({code:r[0],name:r[1],url:'https://docs.google.com/spreadsheets/d/'+r[2]+'/edit?usp=drivesdk',status:'awaiting_verification'})),rows:b.getSheetByName('MZ_Org_Responsibility_Links')?mazarOrgLinkRows_(b).filter(r=>r.Org_ID===id):[]};}
function mazarOrgQRManifest(){const c=mazarOrgContext_();mazarOrgManager_(c);return MZ_ORG_QR_SOURCE_.map(r=>({code:r[0],name:r[1],url:'https://docs.google.com/spreadsheets/d/'+r[2]+'/edit?usp=drivesdk',candidateOrg:r[3]}));}
function mazarOrgSaveLink(d){return locked_(function(){const c=mazarOrgContext_();mazarOrgManager_(c);const b=SpreadsheetApp.openById(c.config.book),h=mazarOrgLinkSheet_(b),rows=mazarOrgLinkRows_(b);const id=mazarOrgText_(d.Record_ID,80)||uuid_('ORGLINK'),old=rows.find(r=>r.Record_ID===id);check_(!old||old.Org_ID===d.Org_ID,'unit','واحد ثبت قابل تغییر نیست.');check_(mazarOrgRows_(b,'MZ_Org_Units').some(r=>r.Org_ID===d.Org_ID),'unit','واحد نامعتبر');check_(!d.Position_ID||mazarOrgRows_(b,'MZ_Org_Positions').some(r=>r.Position_ID===d.Position_ID&&r.Org_ID===d.Org_ID),'position','بست نامعتبر');check_(!d.Employee_ID||mazarOrgRows_(b,'MZ_Org_Employees').some(r=>r.Employee_ID===d.Employee_ID&&r.Org_ID===d.Org_ID&&(!d.Position_ID||r.Position_ID===d.Position_ID)),'employee','کارمند نامعتبر');check_(!d.QR_Code||MZ_ORG_QR_SOURCE_.some(r=>r[0]===d.QR_Code),'qr','کد نامعتبر');const row=Object.assign({},old||{},d,{Record_ID:id,Responsibility_ID:old?old.Responsibility_ID:uuid_('RESP'),Status:'incomplete',Updated_At:c.now.now,Updated_By:c.user.id});check_(String(row.Required_Data||row.Official_Wording||'').trim(),'input','مسئولیت یا سند مورد مطالبه را درج کنید.');check_(!rows.some(r=>r.Record_ID!==id&&r.Org_ID===row.Org_ID&&r.Position_ID===String(row.Position_ID||'')&&r.Employee_ID===String(row.Employee_ID||'')&&r.Official_Wording===String(row.Official_Wording||'')&&r.Required_Data===String(row.Required_Data||'')),'duplicate','ثبت تکراری');for(const k of ['Letter_ID','Evidence_ID','Evaluation_ID','Followup_ID']){check_(!d[k]||old&&d[k]===old[k],'link','ارتباط ثبت رسمی هنوز نیازمند تطبیق است.');}h.getRange(old?old._row:h.getLastRow()+1,1,1,MZ_ORG_LINK_HEADERS_.length).setValues([MZ_ORG_LINK_HEADERS_.map(k=>mazarOrgCell_(row[k]))]);mazarOrgAudit_(b,c,old?'update':'create','responsibility_link',id,{before:old||null,after:row});return {ok:true,id};});}
function mazarOrgLegalSource(){const c=mazarOrgContext_();mazarOrgManager_(c);return {title:'مشاور حقوقی و شرعی',grade:3,source:'بست رتبه سوم.pdf، صفحه 1 — قرائت اولیه از تصویر، نیازمند بررسی',duties:MZ_ORG_LEGAL_DUTIES_};}
