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
const MZ_ORG_EXTENSIONS_ = {
  MZ_Org_Units: ['Canonical_Unit_ID'],
  MZ_Org_Evaluations: ['Employee_ID'],
  MZ_Org_Employees: ['Supervisor_Employee_ID','Verification_Status'],
  MZ_Org_Responsibility_Links: ['Project_ID','Inspection_ID','Finding_ID']
};
function mazarOrgColumns_(sheet, headers) {
  const extra = MZ_ORG_EXTENSIONS_[sheet.getName()] || [];
  if (!extra.length || sheet.getLastColumn() <= headers.length) return headers;
  const actual = sheet.getRange(1, headers.length + 1, 1, extra.length).getDisplayValues()[0];
  check_(extra.every((name, i) => name === actual[i]), 'schema', 'ستون‌های ارتباطات با ساختار مورد انتظار مطابقت ندارد.');
  return headers.concat(extra);
}
function mazarOrgExtend_(sheet, headers) {
  if (mazarOrgColumns_(sheet, headers).length !== headers.length) return;
  const extra = MZ_ORG_EXTENSIONS_[sheet.getName()];
  if (extra) sheet.getRange(1, headers.length + 1, 1, extra.length).setValues([extra]);
}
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
  ['ORG-E01','employee','اجرای وظایف و پلان کاری','Duty and work-plan delivery','تطبیق مسئولیت‌ها و اجراآت مستند',40],
  ['ORG-E02','employee','کیفیت و رعایت معیارها','Quality and compliance','کیفیت کار و رعایت معیارها و هدایات',35],
  ['ORG-E03','employee','مستندسازی و پیگیری','Documentation and follow-up','ثبت شواهد، گزارش‌دهی و پیگیری اجراآت',25],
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
  const sh=mazarOrgSheet_(book,name), headers=mazarOrgColumns_(sh,MZ_ORG_TABLES_[name]), last=sh.getLastRow();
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
function mazarOrgFreshBackup_(ctx,label) {
  check_(ctx.config.backups,'setup','پوشۀ پشتیبان سیستم تنظیم نشده است.');
  return DriveApp.getFileById(ctx.config.book).makeCopy('Mazar M&E before '+label+' — '+ctx.now.now,
    DriveApp.getFolderById(ctx.config.backups)).getId();
}
function mazarOrgSetupRegister() {
  return locked_(function(){
    const ctx=mazarOrgContext_(); mazarOrgManager_(ctx);
    const book=SpreadsheetApp.openById(ctx.config.book);
    Object.keys(MZ_ORG_TABLES_).forEach(name=>{
      const sh=book.getSheetByName(name), headers=MZ_ORG_TABLES_[name];
      if(sh&&sh.getLastRow())check_(sh.getLastColumn()>=headers.length&&JSON.stringify(sh.getRange(1,1,1,headers.length).getDisplayValues()[0])===JSON.stringify(headers),'schema','ساختار شیت '+name+' متفاوت است؛ هیچ تغییری انجام نشد.');
    });
    const upgrading=Object.keys(MZ_ORG_TABLES_).some(name=>{
      const sheet=book.getSheetByName(name), headers=MZ_ORG_TABLES_[name];
      return sheet && MZ_ORG_EXTENSIONS_[name] && mazarOrgColumns_(sheet,headers).length===headers.length;
    });
    const backupId=upgrading?mazarOrgFreshBackup_(ctx,'organization relationships'):mazarOrgBackup_(ctx,book);
    Object.keys(MZ_ORG_TABLES_).forEach(name=>{
      let sh=book.getSheetByName(name);
      if(!sh)sh=book.insertSheet(name);
      if(!sh.getLastRow())sh.getRange(1,1,1,MZ_ORG_TABLES_[name].length).setValues([MZ_ORG_TABLES_[name]]).setFontWeight('bold').setBackground('#dcefee');
      mazarOrgExtend_(sh,MZ_ORG_TABLES_[name]);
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
    const existingIndicators=mazarOrgRows_(book,'MZ_Org_Indicators');
    MZ_ORG_SEED_INDICATORS_.filter(r=>!existingIndicators.length||
      r[1]==='employee'&&!existingIndicators.some(ind=>ind.Target_Type==='employee')).forEach((r,i)=>mazarOrgAppend_(book,'MZ_Org_Indicators',{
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
  const units=mazarOrgRows_(book,'MZ_Org_Units');
  const allowedOrg=scoped?(units.find(u=>(u.Canonical_Unit_ID||u.Org_ID)===ctx.user.unit)?.Org_ID||''):'';
  const visiblePositions=scoped?allPositions.filter(r=>r.Org_ID===allowedOrg):allPositions;
  const visibleEmployees=scoped?allEmployees.filter(r=>r.Org_ID===allowedOrg):allEmployees;
  const data={ready:true,role:ctx.user.role,user:ctx.user.name||'',units,
    positions:visiblePositions,employees:visibleEmployees,
    indicators:mazarOrgRows_(book,'MZ_Org_Indicators'),evaluations:mazarOrgRows_(book,'MZ_Org_Evaluations'),
    scores:mazarOrgRows_(book,'MZ_Org_Evaluation_Scores')};
  if(scoped) {
    data.evaluations=data.evaluations.filter(r=>r.Org_ID===allowedOrg);
    const visibleIds=new Set(data.evaluations.map(r=>r.Evaluation_ID));
    data.scores=data.scores.filter(r=>visibleIds.has(r.Evaluation_ID));
  }
  data.extensionReady=mazarOrgColumns_(book.getSheetByName('MZ_Org_Units'),MZ_ORG_TABLES_.MZ_Org_Units).includes('Canonical_Unit_ID')
    && mazarOrgColumns_(book.getSheetByName('MZ_Org_Evaluations'),MZ_ORG_TABLES_.MZ_Org_Evaluations).includes('Employee_ID');
  data.reportingReady=mazarOrgColumns_(book.getSheetByName('MZ_Org_Employees'),MZ_ORG_TABLES_.MZ_Org_Employees).includes('Supervisor_Employee_ID');
  data.canonicalUnits=isManager_(ctx.user)?ctx.db.units.filter(r=>r.active!=='no').map(r=>({id:r.id,name:r.name})):[];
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
    const headers=mazarOrgColumns_(sh,MZ_ORG_TABLES_.MZ_Org_Units);
    row.Canonical_Unit_ID=d.canonicalUnitId==null?(old?.Canonical_Unit_ID||''):mazarOrgText_(d.canonicalUnitId,100);
    if(row.Canonical_Unit_ID){
      check_(headers.includes('Canonical_Unit_ID'),'setup','ابتدا دفتر تشکیلات را ارتقا دهید.');
      mazarOrgCanonicalUnit_(ctx,row);
      check_(!rows.some(other=>other.Org_ID!==id&&other.Active!=='FALSE'&&
        (other.Canonical_Unit_ID||other.Org_ID)===row.Canonical_Unit_ID),'duplicate','این اداره قبلاً به یک واحد فعال مرتبط است.');
    }
    const values=headers.map(h=>mazarOrgCell_(row[h]));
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
    check_(!old || old.Status!=='archived'&&old.Org_ID===org,'unit','برای انتقال کارمند، واحد و بست را در مشخصات کارمند تغییر دهید.');
    check_(d.status!=='archived'||old?.Status==='archived','state','برای آرشیف از عملیات بست استفاده کنید.');
    check_(!rows.some(x=>x.Position_ID!==id&&x.Org_ID===org&&x.Title_Dari===title&&x.Status!=='archived'),'duplicate','بست مشابه ثبت شده است.');
    const parent=mazarOrgText_(d.reportsTo,80);let cursor=parent,seen=new Set([id]);while(cursor){check_(!seen.has(cursor),'cycle','حلقه گزارش‌دهی');seen.add(cursor);const p=rows.find(x=>x.Position_ID===cursor&&x.Status!=='archived');check_(p,'parent','بست مافوق پیدا نشد.');cursor=p.Reports_To_Position_ID;}
    const assigned=mazarOrgRows_(book,'MZ_Org_Employees').some(e=>e.Position_ID===id&&mazarOrgEmployeeActive_(e));
    check_(d.verificationStatus!=='vacant'||!assigned,'vacancy','بستی که کارمند ثبت‌شده دارد قابل ثبت به عنوان خالی نیست.');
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
function mazarOrgEmployeeActive_(row) {
  return !['archived','inactive','retired','terminated'].includes(String(row.Employment_Status||'').toLowerCase());
}

function mazarOrgValidateSupervisor_(employees, employeeId, supervisorId) {
  const active=new Map(employees.filter(mazarOrgEmployeeActive_).map(row=>[row.Employee_ID,row]));
  const seen=new Set([employeeId]);
  let next=supervisorId;
  while(next){
    check_(!seen.has(next),'cycle','رابطۀ تعیین‌شده حلقۀ نظارت ایجاد می‌کند.');
    seen.add(next);
    const supervisor=active.get(next);
    check_(supervisor,'supervisor','مسئول مستقیم فعال یافت نشد.');
    next=supervisor.Supervisor_Employee_ID;
  }
}

function mazarOrgSaveEmployee(input) {
  return locked_(function(){
    const ctx=mazarOrgContext_();mazarOrgManager_(ctx);
    const book=SpreadsheetApp.openById(ctx.config.book), sh=mazarOrgSheet_(book,'MZ_Org_Employees');
    const rows=mazarOrgRows_(book,'MZ_Org_Employees'), d=input||{};
    const headers=mazarOrgColumns_(sh,MZ_ORG_TABLES_.MZ_Org_Employees);
    const old=d.id&&rows.find(row=>row.Employee_ID===d.id);
    check_(!d.id||old&&old.Employment_Status!=='archived','employee','کارمند قابل ویرایش یافت نشد.');
    if(old&&d.revision!=null)check_(String(d.revision)===old.Revision,'conflict','ثبت تغییر کرده است؛ دوباره باز کنید.');
    const id=old?.Employee_ID||uuid_('EMP'),org=mazarOrgText_(d.orgId,80),name=mazarOrgText_(d.name,160);
    check_(name&&mazarOrgRows_(book,'MZ_Org_Units').some(unit=>unit.Org_ID===org&&unit.Active!=='FALSE'),
      'required','نام کارمند و واحد فعال را انتخاب کنید.');
    const pos=mazarOrgText_(d.positionId,80);
    const position=pos&&mazarOrgRows_(book,'MZ_Org_Positions').find(row=>row.Position_ID===pos&&row.Org_ID===org&&row.Status!=='archived');
    check_((!!old&&!old.Position_ID&&old.Org_ID===org&&!pos)||position,'position','بست فعال مربوط به همین واحد لازم است.');
    const supervisor=mazarOrgText_(d.supervisorId??old?.Supervisor_Employee_ID,80);
    const verification=mazarOrgText_(d.verificationStatus??old?.Verification_Status,40)||'incomplete';
    check_(['incomplete','awaiting_verification','verified'].includes(verification),'input','وضعیت تثبیت نامعتبر است.');
    if(d.supervisorId!=null||d.verificationStatus!=null)check_(headers.includes('Supervisor_Employee_ID'),'setup','ابتدا دفتر گزارش‌دهی را ارتقا دهید.');
    mazarOrgValidateSupervisor_(rows,id,supervisor);
    const email=mazarOrgText_(d.email,160),appointment=mazarOrgText_(d.appointmentNumber,100);
    const norm=value=>String(value||'').trim().toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/\s+/g,' ');
    check_(!rows.some(row=>row.Employee_ID!==id&&(
      email&&norm(row.Email)===norm(email)||appointment&&norm(row.Appointment_Number)===norm(appointment)||
      mazarOrgEmployeeActive_(row)&&row.Org_ID===org&&row.Position_ID===pos&&norm(row.Full_Name)===norm(name)
    )),'duplicate','ثبت مشابه با نام، ایمیل یا شمارۀ تقرر موجود است.');
    const status=mazarOrgText_(d.status,40)||old?.Employment_Status||'active';
    check_(status!=='archived','state','برای آرشیف از عملیات کارمند استفاده کنید.');
    if(!mazarOrgEmployeeActive_({Employment_Status:status}))check_(!rows.some(row=>mazarOrgEmployeeActive_(row)&&
      row.Supervisor_Employee_ID===id),'supervisor','مسئول مستقیم کارمندان تابع را ابتدا تغییر دهید.');
    const now=ctx.now.now,row={Employee_ID:id,Position_ID:pos,Org_ID:org,Full_Name:name,
      Title_Dari:mazarOrgText_(d.titleDari,160),Phone:mazarOrgText_(d.phone,50),Email:email,Appointment_Number:appointment,
      Appointment_Date:mazarOrgText_(d.appointmentDate,30),Grade:mazarOrgText_(d.grade,50)||position?.Grade||'',
      Employment_Status:status,Job_Description:mazarOrgText_(d.jobDescription,3000),Notes:mazarOrgText_(d.notes,1500),
      Supervisor_Employee_ID:supervisor,Verification_Status:verification,Revision:String(old?Number(old.Revision||0)+1:1),
      Created_At:old?.Created_At||now,Created_By:old?.Created_By||ctx.user.id,Updated_At:now,Updated_By:ctx.user.id};
    const previous=old?{org:old.Org_ID,position:old.Position_ID,supervisor:old.Supervisor_Employee_ID||''}:null;
    const moved=old&&(old.Org_ID!==org||old.Position_ID!==pos);
    const requests=[];
    workflowHubSheetWrite_(requests,sh,headers,[row],old?old._row-1:undefined);
    if(position?.Verification_Status==='vacant'&&mazarOrgEmployeeActive_(row)){
      workflowHubSheetWrite_(requests,mazarOrgSheet_(book,'MZ_Org_Positions'),MZ_ORG_TABLES_.MZ_Org_Positions,[{
        ...position,Verification_Status:'awaiting_verification',Filled_Count:'',Revision:String(Number(position.Revision||0)+1),
        Updated_At:now,Updated_By:ctx.user.id
      }],position._row-1);
    }
    workflowHubSheetWrite_(requests,mazarOrgSheet_(book,'MZ_Org_Audit'),MZ_ORG_TABLES_.MZ_Org_Audit,[{
      Audit_ID:uuid_('ORGAUD'),Timestamp:now,Actor_ID:ctx.user.id,Action:moved?'transfer':old?'update':'create',
      Record_Type:'employee',Record_ID:id,Details_JSON:JSON.stringify({before:previous,after:{org,position:pos,supervisor}})
    }]);
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {ok:true,id};
  });
}

function mazarOrgArchivePersonRecord(kind,id,revision) {
  return locked_(function(){
    const ctx=mazarOrgContext_();mazarOrgManager_(ctx);
    check_(['employee','position'].includes(kind),'input','نوع ثبت نامعتبر است.');
    const book=SpreadsheetApp.openById(ctx.config.book), employees=mazarOrgRows_(book,'MZ_Org_Employees');
    const positions=mazarOrgRows_(book,'MZ_Org_Positions'), employee=kind==='employee';
    const name=employee?'MZ_Org_Employees':'MZ_Org_Positions';
    const row=(employee?employees:positions).find(r=>r[employee?'Employee_ID':'Position_ID']===id);
    check_(row&&row.Revision===String(revision),'conflict','ثبت تغییر کرده است؛ دوباره باز کنید.');
    check_(employee?!employees.some(e=>mazarOrgEmployeeActive_(e)&&e.Supervisor_Employee_ID===id):
      !employees.some(e=>mazarOrgEmployeeActive_(e)&&e.Position_ID===id)&&
      !positions.some(p=>p.Status!=='archived'&&p.Reports_To_Position_ID===id),
      'relationship','ابتدا کارمندان یا بست‌های وابسته را منتقل کنید.');
    const sheet=mazarOrgSheet_(book,name), headers=mazarOrgColumns_(sheet,MZ_ORG_TABLES_[name]);
    const next={...row,[employee?'Employment_Status':'Status']:'archived',Revision:String(Number(row.Revision||0)+1),
      Updated_At:ctx.now.now,Updated_By:ctx.user.id};
    const requests=[];
    workflowHubSheetWrite_(requests,sheet,headers,[next],row._row-1);
    workflowHubSheetWrite_(requests,mazarOrgSheet_(book,'MZ_Org_Audit'),MZ_ORG_TABLES_.MZ_Org_Audit,[{
      Audit_ID:uuid_('ORGAUD'),Timestamp:ctx.now.now,Actor_ID:ctx.user.id,Action:'archive',
      Record_Type:kind,Record_ID:id,Details_JSON:'{}'
    }]);
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {ok:true,id};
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
    ['department','district','employee'].forEach(type=>{const group=rows.filter(x=>x.Target_Type===type);if(!group.length)return;const total=group.reduce((a,x)=>a+Number(x.Weight_Pct||0),0);check_(Math.abs(total-100)<0.001,'weights','مجموع وزن شاخص‌های '+type+' باید دقیقاً ۱۰۰ باشد؛ اکنون '+total+' است.');});
    rows.forEach(r=>sh.getRange(r._row,9,1,1).setValue('approved'));
    mazarOrgAudit_(book,ctx,'approvePolicy','indicators','all',{count:rows.length});return {ok:true,count:rows.length};
  });
}
function mazarOrgEvaluationEvidence_(ctx, subject, evidence, from, to) {
  const unit=mazarOrgCanonicalUnit_(ctx,subject.unit);
  const ids=[...new Set(String(evidence||'').split(/[\s,،]+/).filter(Boolean))];
  check_(ids.length&&ids.length<=10,'evidence','برای هر نمره ۱ تا ۱۰ شناسۀ شواهد بانک معلومات لازم است.');
  ids.forEach(id=>{
    const {file,parent}=mazarOrgEvidence_(ctx,id,unit.id);
    const date=String(parent.date||parent.issueDate||parent.dateIssue||file.created||file.at||parent.created||'').slice(0,10);
    check_(/^\d{4}-\d{2}-\d{2}$/.test(date)&&date>=from&&date<=to,'evidence','شاهد باید مربوط به دورۀ ارزیابی باشد: '+id);
    if(subject.employee){
      const recorded=parent.snapshot?.orgForm?.target?.employeeId;
      const owner=parent.owner&&getRow_(ctx.db,'users',parent.owner);
      const email=String(subject.employee.Email||'').trim().toLowerCase();
      check_(recorded?recorded===subject.employee.Employee_ID:
        email&&owner&&email===String(owner.email||'').trim().toLowerCase(),
        'evidence','شاهد به کارمند مورد ارزیابی مرتبط نیست: '+id);
    }
  });
  return ids.join(', ');
}

function mazarOrgEvaluationType_(subject) {
  return subject.employee?'employee':subject.unit.Unit_Type==='district'?'district':'department';
}
function mazarOrgEvaluationPolicy_(book,type) {
  const indicators=mazarOrgRows_(book,'MZ_Org_Indicators').filter(r=>r.Active==='TRUE'&&r.Target_Type===type);
  check_(indicators.length,'policy','شاخص فعال برای این نوع ارزیابی موجود نیست.');
  return indicators;
}
function mazarOrgGrade_(total) {
  return total>=90?'excellent':total>=80?'very_good':total>=70?'good':total>=60?'improvement':'unsatisfactory';
}
function mazarOrgSaveEvaluation(input) {
  return locked_(function(){
    const ctx=mazarOrgContext_(),book=SpreadsheetApp.openById(ctx.config.book),d=input||{};
    const manager=isManager_(ctx.user);
    check_(manager||String(ctx.user.role).toLowerCase()==='expert','access','ثبت ارزیابی برای این حساب مجاز نیست.');
    const subject=mazarOrgSubject_(ctx,book,d.orgId,'',d.employeeId), type=mazarOrgEvaluationType_(subject);
    const from=parseDate_(d.from),to=parseDate_(d.to);
    check_(from&&to&&from<=to,'date','دورۀ ارزیابی معتبر نیست.');
    const indicators=mazarOrgEvaluationPolicy_(book,type);
    const evSheet=mazarOrgSheet_(book,'MZ_Org_Evaluations'),headers=mazarOrgColumns_(evSheet,MZ_ORG_TABLES_.MZ_Org_Evaluations);
    if(subject.employee)check_(headers.includes('Employee_ID'),'setup','ابتدا دفتر تشکیلات را ارتقا دهید.');
    const old=d.id&&mazarOrgRows_(book,'MZ_Org_Evaluations').find(x=>x.Evaluation_ID===d.id);
    check_(!d.id||old&&old.Status==='draft'&&old.Org_ID===d.orgId&&old.Evaluation_Type===type&&
      (old.Employee_ID||'')===(d.employeeId||'')&&(manager||old.Created_By===ctx.user.id),'access','این ارزیابی قابل ویرایش نیست.');
    check_(!old||old.Updated_At===d.updatedAt,'conflict','پیش‌نویس تغییر کرده است؛ آن را دوباره باز کنید.');
    const id=old?.Evaluation_ID||uuid_('ORGEVAL');
    const requested=d.status==='approved';
    if(requested)check_(manager&&indicators.every(ind=>ind.Approval_Status==='approved'),'approval','آمر سیستم باید اوزان شاخص‌ها را تصویب کند.');
    const scoreSheet=mazarOrgSheet_(book,'MZ_Org_Evaluation_Scores');
    const scoreRows=mazarOrgRows_(book,'MZ_Org_Evaluation_Scores').filter(r=>r.Evaluation_ID===id);
    const inputs=Array.isArray(d.scores)?d.scores:[];
    const byId=new Map(inputs.map(x=>[x.indicatorId,x]));
    check_(byId.size===inputs.length&&inputs.every(x=>indicators.some(ind=>ind.Indicator_ID===x.indicatorId)),'score','شاخص تکراری یا نامعتبر است.');
    const pending=[];let total=0,weightTotal=0,count=0;
    const clearScore=previous=>pending.push({index:previous._row,row:{...previous,Score_Pct:'',Weighted_Score:'',Evidence:'',
      Finding:'',Corrective_Action:'',Due_Date:'',Updated_At:ctx.now.now,Updated_By:ctx.user.id}});
    scoreRows.filter(previous=>previous.Score_Pct!==''&&!indicators.some(ind=>ind.Indicator_ID===previous.Indicator_ID))
      .forEach(clearScore);
    indicators.forEach(ind=>{
      const entry=byId.get(ind.Indicator_ID),sid=id+':'+ind.Indicator_ID;
      const previous=scoreRows.find(x=>x.Score_ID===sid);
      if(!entry||entry.score===''||entry.score==null){
        if(previous)clearScore(previous);
        return;
      }
      check_(['number','string'].includes(typeof entry.score)&&String(entry.score).trim()!=='','score','نمرۀ معتبر لازم است.');
      const val=Number(entry.score),weight=Number(ind.Weight_Pct);
      check_(Number.isFinite(val)&&val>=0&&val<=100&&Number.isFinite(weight)&&weight>=0&&weight<=100,'score','نمره و وزن باید بین صفر تا ۱۰۰ باشد.');
      const evidence=mazarOrgEvaluationEvidence_(ctx,subject,entry.evidence,from,to);
      const finding=mazarOrgText_(entry.finding,1500),action=mazarOrgText_(entry.action,1500),due=entry.dueDate?parseDate_(entry.dueDate):'';
      check_(!action||finding&&due,'action','برای اقدام اصلاحی، یافته و مهلت را وارد کنید.');
      count++;total+=val*weight/100;weightTotal+=weight;
      pending.push({index:previous?previous._row:0,row:{Score_ID:sid,Evaluation_ID:id,Indicator_ID:ind.Indicator_ID,
        Indicator_Name:ind.Name_Dari,Weight_Pct:String(weight),Score_Pct:String(val),Weighted_Score:(val*weight/100).toFixed(2),
        Evidence:evidence,Finding:finding,Corrective_Action:action,Due_Date:due,Updated_At:ctx.now.now,Updated_By:ctx.user.id}});
    });
    const complete=count===indicators.length&&Math.abs(weightTotal-100)<0.001;
    if(requested)check_(complete,'incomplete','تمام شاخص‌ها با شواهد لازم و وزن مجموعی ۱۰۰ تکمیل شوند.');
    // All validation is complete before the first write.
    const now=ctx.now.now,row={Evaluation_ID:id,Org_ID:d.orgId,Employee_ID:d.employeeId||'',Evaluation_Type:type,
      Period_From:from,Period_To:to,Title:mazarOrgText_(d.title,180)||('ارزیابی '+(subject.employee?.Full_Name||subject.unit.Name_Dari)),
      Status:requested?'approved':'draft',Total_Score:complete?total.toFixed(2):'',Classification:complete?mazarOrgGrade_(total):'',
      Evaluator_ID:old?.Evaluator_ID||ctx.user.id,Created_At:old?.Created_At||now,Created_By:old?.Created_By||ctx.user.id,
      Updated_At:now,Updated_By:ctx.user.id,Approved_At:requested?now:'',Approved_By:requested?ctx.user.id:''};
    const requests=[],scoreHeaders=MZ_ORG_TABLES_.MZ_Org_Evaluation_Scores;
    pending.filter(item=>item.index).forEach(item=>workflowHubSheetWrite_(requests,scoreSheet,scoreHeaders,[item.row],item.index-1));
    workflowHubSheetWrite_(requests,scoreSheet,scoreHeaders,pending.filter(item=>!item.index).map(item=>item.row));
    workflowHubSheetWrite_(requests,evSheet,headers,[row],old?old._row-1:undefined);
    workflowHubSheetWrite_(requests,mazarOrgSheet_(book,'MZ_Org_Audit'),MZ_ORG_TABLES_.MZ_Org_Audit,[{
      Audit_ID:uuid_('ORGAUD'),Timestamp:now,Actor_ID:ctx.user.id,Action:old?'updateEvaluation':'createEvaluation',
      Record_Type:'evaluation',Record_ID:id,Details_JSON:JSON.stringify({org:d.orgId,status:row.Status,score:row.Total_Score})
    }]);
    check_(typeof Sheets!=='undefined','setup','خدمت Google Sheets برای ثبت ارزیابی فعال نیست.');
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {ok:true,id,status:row.Status,score:row.Total_Score};
  });
}

function mazarOrgApproveEvaluation(id) {
  return locked_(function(){
    const ctx=mazarOrgContext_();mazarOrgManager_(ctx);
    const book=SpreadsheetApp.openById(ctx.config.book),sh=mazarOrgSheet_(book,'MZ_Org_Evaluations');
    const ev=mazarOrgRows_(book,'MZ_Org_Evaluations').find(x=>x.Evaluation_ID===String(id));
    check_(ev&&ev.Status==='draft','state','فقط ارزیابی پیش‌نویس قابل تأیید است.');
    const subject=mazarOrgSubject_(ctx,book,ev.Org_ID,'',ev.Employee_ID,true),type=mazarOrgEvaluationType_(subject);
    const indicators=mazarOrgEvaluationPolicy_(book,type);
    check_(indicators.every(ind=>ind.Approval_Status==='approved'),'policy','شاخص‌های این ارزیابی هنوز تصویب نشده‌اند.');
    const scores=mazarOrgRows_(book,'MZ_Org_Evaluation_Scores').filter(x=>x.Evaluation_ID===String(id)&&x.Score_Pct!=='');
    check_(scores.length===indicators.length,'score','تمام شاخص‌ها باید نمره و شواهد داشته باشند.');
    let weight=0,total=0;
    indicators.forEach(ind=>{
      const score=scores.find(x=>x.Indicator_ID===ind.Indicator_ID),w=Number(ind.Weight_Pct);
      check_(score&&Number(score.Weight_Pct)===w&&Number(score.Score_Pct)>=0&&Number(score.Score_Pct)<=100,
        'score','شاخص یا وزن تغییر کرده است؛ پیش‌نویس را دوباره ذخیره کنید.');
      mazarOrgEvaluationEvidence_(ctx,subject,score.Evidence,ev.Period_From,ev.Period_To);
      weight+=w;total+=Number(score.Score_Pct)*w/100;
    });
    check_(Math.abs(weight-100)<0.001,'weights','مجموع وزن‌های ثبت‌شده ۱۰۰ نیست.');
    const now=ctx.now.now,requests=[],row={...ev,Status:'approved',Total_Score:total.toFixed(2),
      Classification:mazarOrgGrade_(total),Updated_At:now,Updated_By:ctx.user.id,Approved_At:now,Approved_By:ctx.user.id};
    workflowHubSheetWrite_(requests,sh,mazarOrgColumns_(sh,MZ_ORG_TABLES_.MZ_Org_Evaluations),[row],ev._row-1);
    workflowHubSheetWrite_(requests,mazarOrgSheet_(book,'MZ_Org_Audit'),MZ_ORG_TABLES_.MZ_Org_Audit,[{
      Audit_ID:uuid_('ORGAUD'),Timestamp:now,Actor_ID:ctx.user.id,Action:'approveEvaluation',
      Record_Type:'evaluation',Record_ID:id,Details_JSON:JSON.stringify({score:row.Total_Score})
    }]);
    check_(typeof Sheets!=='undefined','setup','خدمت Google Sheets برای ثبت ارزیابی فعال نیست.');
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {ok:true,score:total.toFixed(2)};
  });
}
function mazarOrgArchiveUnit(id) {
  return locked_(function(){
    const ctx=mazarOrgContext_();mazarOrgManager_(ctx);const book=SpreadsheetApp.openById(ctx.config.book),sh=mazarOrgSheet_(book,'MZ_Org_Units'),row=mazarOrgRows_(book,'MZ_Org_Units').find(x=>x.Org_ID===String(id));
    check_(row&&row.Org_ID!=='MZ-MUNI','missing','واحد پیدا نشد یا واحد مادر قابل آرشیف نیست.');
    const children=mazarOrgRows_(book,'MZ_Org_Units').some(x=>x.Parent_ID===row.Org_ID&&x.Active==='TRUE');
    check_(!children,'children','ابتدا واحدهای فرزند را منتقل یا آرشیف کنید.');
    check_(!mazarOrgRows_(book,'MZ_Org_Employees').some(e=>e.Org_ID===id&&mazarOrgEmployeeActive_(e))&&
      !mazarOrgRows_(book,'MZ_Org_Positions').some(p=>p.Org_ID===id&&p.Status!=='archived'),
      'relationship','ابتدا بست‌ها و کارمندان وابسته را منتقل یا آرشیف کنید.');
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
function mazarOrg1405Import(){return locked_(function(){const ctx=mazarOrgContext_();mazarOrgManager_(ctx);const b=SpreadsheetApp.openById(ctx.config.book),units=mazarOrgRows_(b,'MZ_Org_Units'),positions=mazarOrgRows_(b,'MZ_Org_Positions'),plan=mazarOrg1405Plan_(units,positions);check_(ctx.config.backups,'setup','پوشه پشتیبان تنظیم نشده است.');const backupId=DriveApp.getFileById(ctx.config.book).makeCopy('Mazar M&E — 1405 import — '+ctx.now.now,DriveApp.getFolderById(ctx.config.backups)).getId();let added=0;const known=new Set(units.map(u=>u.Org_ID));plan.forEach(r=>{if(r.unitAction==='conflict'||!known.has(r.parent))return;const source='تشکیل سال مالی 1405 شاروالی مزارشریف، صفحه '+r.page+'؛ قرائت اولیه، نیازمند بررسی';const meta={Revision:'1',Created_At:ctx.now.now,Created_By:ctx.user.id,Updated_At:ctx.now.now,Updated_By:ctx.user.id};if(r.unitAction==='add'){mazarOrgAppend_(b,'MZ_Org_Units',Object.assign({Org_ID:r.id,Parent_ID:r.parent,Unit_Type:r.type,Name_Dari:r.name,Official_Title:r.title,Legal_Basis:source,Establishment_Status:'approved',Verification_Status:'awaiting_verification',Relationship_Status:'unverified',Active:'TRUE',History_JSON:'[]'},meta));known.add(r.id);mazarOrgAudit_(b,ctx,'import','unit',r.id,{source,backupId});added++;}if(r.positionAction==='add'&&known.has(r.id)){mazarOrgAppend_(b,'MZ_Org_Positions',Object.assign({Position_ID:r.positionId,Org_ID:r.id,Title_Dari:r.title,Grade:String(r.grade),Approved_Count:String(r.count),Filled_Count:'',Status:'incomplete',Verification_Status:'awaiting_verification',Responsibilities:'',},meta));mazarOrgAudit_(b,ctx,'import','position',r.positionId,{source,backupId});added++;}});SpreadsheetApp.flush();added+=mazarOrgImportPageOne_(b,ctx,known,backupId);SpreadsheetApp.flush();return {added,backupId,plan};});}

// Progressive evidence register: QR destinations are immutable; mappings require manager confirmation.
const MZ_ORG_QR_SOURCE_=[["U01","مدیریت منابع بشری و امور اداری","116w3gEOmtV9qRNU1SFs3SqmfaqaVwl6UKCibX3ZYdLA","MZ-HR"],["U02","مرجع مسئول پلان","1BugbcNbvLgslaiF9qgbCShQMUExC4meXb2uDVGK7B6Q",""],["U03","آرشیف و مراسلات","1QVI8GmblP_D5F5j73T0ItWrQ3x8cdJnchPhEUREpHII","MZ-ARCHIVE"],["U04","دفتر مقام شاروالی","1HVvdua-21V1aeeS6V5naRTvSLxflc8z1Mhoi1JKjgh8","MZ-OFFICE"],["U05","مدیریت انجنیری","1UCKS5CBig80JiwvF9MiORtC_yRCYfbhmKmxDLI62M08",""],["U06","آمریت تدارکات و قراردادها","1xANtuA8eWOu2VZPEKXPQ-sZYTpkAIlgzvoOEfYzsb0A","MZ-PROC"],["U07","مدیریت مالی و محاسبه","1Zb_K2_wLnSOdaukJaC3xASV8DiY_5s0Zpvl6PQxfhgw","MZ-FINANCE"],["U08","مدیریت عمومی عواید","1rjAEcYgU-sw36s_FeSXa8_MJUkGb4xHvSQXOWlFQyj8","MZ-REVENUE"],["U09","املاک و اجاره‌ها","1924kbng41LE6QMyj_8bQpojtzDFNZf3s_hCEUuBte8E",""],["U10","کمیته تکس و ویزه","18_tuuDzSypgAhW2UgYkvZEfvmTDDHSRkRNFsVap2KJY",""],["U11","پلان‌گذاری شهری","1GmNSrYPATcZl9ja9dF5VGrBAhFhnR5WngJUN4CjfFBc","MZ-URBAN-PLANNING"],["U12","آمریت تنظیم مارکیت‌ها","1AfczXRmgqIi9ms3CuUMGzXz3CvQsfCn3s6xUQzNLOYI","MZ-MARKET"],["U13","مدیریت خدمات","1MYp26GlcHNTI5xf3LdAUC8M3DS3jFUePfoCeV0Ro8po","MZ-SERVICES"],["U14","آمریت تنظیف","1HSA8wEjXwHZfh-szewwo8FSwUdXCmnE_kB-flXEUXe0","MZ-CLEAN"],["U15","سرسبزی","1VdUa0XirmMudHreqoSFiMtCDkDLILOtGb6tx4jKP4Vo",""],["U16","مدیریت ترانسپورت","1ST5i4iADtbdRz_ZiCrFM29rwbqLIbEcBCussQoJYAiQ","MZ-TRANSPORT"],["U17","حکومتداری شهری","13foHkZLXkE_ezoZh_PNzhsNVD1si0W3Fw1_JUk6wXzE","MZ-GOV"],["U18","تفتیش داخلی","1ovDWHJgLEc7bKPsncMw3bv7v2Ov5zHgz6v9krwD2qys","MZ-INTERNAL-INSPECTION"]];
const MZ_ORG_LEGAL_DUTIES_=["ارائه مشوره های حقوقی و شرعی در طرح و تطبیق خط مشی، پروسیجر ها و پلان استراتیژیک؛","ارائه مشوره در تهیه و ترتیب پالیسی های شاروالی مربوطه؛","ارائه مشوره های حقوقی و شرعی در قسمت طرح و تطبیق حکومتداری محلی مناسب به شاروالی؛","ارائه مشوره ها در طرح و ترتیب چارچوب تطبیق پالیسی شاروالی ها؛","ارائه مشوره در حل مسایل حقوقی و شرعی ناشی از تطبیق پالیسی های ریاست عمومی انسجام امور شاروالی ها؛","ارائه مشوره ها در جهت طرح و انکشاف قوانین، مقررات، احکام، مصوبات و فرامین نافذه عرصه های مربوطه؛","ارائه مشوره ها در رابطه به ایجاد تسهیلات و زمینه های تطبیق و تحقق پلان ها و برنامه ها؛","ارائه مشوره های شرعی و حقوقی مربوط به قضایای مختلف به کارکنان و شاروالی مربوطه؛","ارائه مشوره های حقوقی و شرعی در حل مناقشه و منازعات ساحات غیر پلانی مسکونی در همکاری با شوراهای، محاکم و اقدامات مناسب در زمینه؛","ترتیب پلان کاری ماهوار، ربعوار و سالانه در مطابقت با پلان عمومی بمنظور رسیدن به اهداف تعیین شده؛","ارائه گزارش ماهوار، ربعوار، سالانه و عندالضرورت از فعالیت ها و دست آورد های بخش مربوطه؛","اجرای سایر وظایف مرتبط به وظیفه که از طرف آمر بخش مربوطه سپرده می شود؛","هماهنگی و تأمین ارتباط با بخش های مربوط و سایر بخش های ذیربط جهت انسجام بهتر امور؛"];
const MZ_ORG_LINK_HEADERS_=['Record_ID','Org_ID','Position_ID','Employee_ID','Responsibility_ID','QR_Code','Letter_ID','Required_Data','Format','Frequency','KPI','Verification_Method','Evidence_ID','Evaluation_ID','Followup_ID','Status','Source','Official_Wording','Updated_At','Updated_By'];
function mazarOrgLinkSheet_(b){const h=b.getSheetByName('MZ_Org_Responsibility_Links');check_(h,'setup','ابتدا دفتر ارتباطات را آماده کنید.');check_(JSON.stringify(h.getRange(1,1,1,MZ_ORG_LINK_HEADERS_.length).getDisplayValues()[0])===JSON.stringify(MZ_ORG_LINK_HEADERS_),'schema','ساختار دفتر متفاوت است.');return h;}
function mazarOrgLinkRows_(book) {
  const sheet=mazarOrgLinkSheet_(book), headers=mazarOrgColumns_(sheet,MZ_ORG_LINK_HEADERS_);
  if(sheet.getLastRow()<2)return [];
  return sheet.getRange(2,1,sheet.getLastRow()-1,headers.length).getDisplayValues()
    .map((values,i)=>Object.assign({_row:i+2},Object.fromEntries(headers.map((key,j)=>[key,values[j]]))))
    .filter(row=>row.Record_ID);
}
function mazarOrgSetupLinks() {
  return locked_(function(){
    const ctx=mazarOrgContext_();mazarOrgManager_(ctx);
    const book=SpreadsheetApp.openById(ctx.config.book);
    mazarOrgSheet_(book,'MZ_Org_Audit');
    const backupId=mazarOrgFreshBackup_(ctx,'responsibility links');
    if(!book.getSheetByName('MZ_Org_Responsibility_Links')){
      const sheet=book.insertSheet('MZ_Org_Responsibility_Links');
      sheet.getRange(1,1,1,MZ_ORG_LINK_HEADERS_.length).setValues([MZ_ORG_LINK_HEADERS_]);
      sheet.setFrozenRows(1);sheet.setRightToLeft(true);
    }
    mazarOrgExtend_(mazarOrgLinkSheet_(book),MZ_ORG_LINK_HEADERS_);
    mazarOrgAudit_(book,ctx,'setup','responsibility_links','MZ_Org_Responsibility_Links',{backupId});
    return {ok:true,backupId};
  });
}
function mazarOrgProfileLinks(id, positionId, employeeId) {
  const ctx=mazarOrgContext_(),book=SpreadsheetApp.openById(ctx.config.book);
  const subject=mazarOrgSubject_(ctx,book,id,positionId,employeeId);
  const ready=!!book.getSheetByName('MZ_Org_Responsibility_Links');
  const all=ready?mazarOrgLinkRows_(book).filter(row=>row.Org_ID===id):[];
  const rows=all.filter(row=>(!row.Position_ID||row.Position_ID===subject.position?.Position_ID)&&
    (!row.Employee_ID||row.Employee_ID===subject.employee?.Employee_ID));
  const codes=new Set(all.map(row=>row.QR_Code));
  const qr=MZ_ORG_QR_SOURCE_.filter(q=>q[3]===id||codes.has(q[0])).map(q=>({
    code:q[0],name:q[1],url:'https://docs.google.com/spreadsheets/d/'+q[2]+'/edit?usp=drivesdk',status:'awaiting_verification'
  }));
  return {ready,extended:ready&&mazarOrgColumns_(mazarOrgLinkSheet_(book),MZ_ORG_LINK_HEADERS_).includes('Project_ID'),qr,rows};
}
function mazarOrgQRManifest() {
  const ctx=mazarOrgContext_();mazarOrgManager_(ctx);
  return MZ_ORG_QR_SOURCE_.map(r=>({code:r[0],name:r[1],url:'https://docs.google.com/spreadsheets/d/'+r[2]+'/edit?usp=drivesdk',candidateOrg:r[3]}));
}
function mazarOrgSaveLink(input) {
  return locked_(function(){
    const ctx=mazarOrgContext_();mazarOrgManager_(ctx);
    const d=input||{},book=SpreadsheetApp.openById(ctx.config.book),sheet=mazarOrgLinkSheet_(book),rows=mazarOrgLinkRows_(book);
    const headers=mazarOrgColumns_(sheet,MZ_ORG_LINK_HEADERS_);
    const old=d.Record_ID&&rows.find(row=>row.Record_ID===d.Record_ID);
    check_(!d.Record_ID||old&&old.Org_ID===d.Org_ID,'link','ثبت قابل ویرایش یافت نشد.');
    const {unit,position,employee}=mazarOrgSubject_(ctx,book,d.Org_ID,d.Position_ID,d.Employee_ID);
    const id=old?.Record_ID||uuid_('ORGLINK');
    const row={...old,Record_ID:id,Org_ID:unit.Org_ID,Position_ID:position?.Position_ID||'',Employee_ID:employee?.Employee_ID||'',
      Responsibility_ID:old?.Responsibility_ID||uuid_('RESP'),Updated_At:ctx.now.now,Updated_By:ctx.user.id};
    const editable=['QR_Code','Letter_ID','Evidence_ID','Evaluation_ID','Followup_ID','Project_ID','Inspection_ID','Finding_ID',
      'Required_Data','Format','Frequency','KPI','Verification_Method','Source','Official_Wording'];
    editable.forEach(key=>{
      if(d[key]==null)return;
      const value=mazarOrgText_(d[key],key.endsWith('_ID')||key==='QR_Code'?150:2000);
      check_(headers.includes(key)||!value,'setup','ابتدا دفتر ارتباطات را ارتقا دهید.');
      row[key]=value;
    });
    row.Status=row.Official_Wording&&row.Source?'recorded':'incomplete';
    check_(row.Official_Wording||row.Required_Data||row.QR_Code,'input','مسئولیت، سند یا QR را وارد کنید.');
    check_(!rows.some(other=>other.Record_ID!==id&&['Org_ID','Position_ID','Employee_ID','Official_Wording','Required_Data','QR_Code']
      .every(key=>String(other[key]||'')===String(row[key]||''))),'duplicate','ثبت تکراری است.');
    if((row.Employee_ID||'')!==(old?.Employee_ID||'')||editable.some(key=>(key.endsWith('_ID')||key==='QR_Code')&&(row[key]||'')!==(old?.[key]||'')))mazarOrgLinkValues_(ctx,book,unit,row,old);
    sheet.getRange(old?old._row:sheet.getLastRow()+1,1,1,headers.length).setValues([headers.map(k=>mazarOrgCell_(row[k]))]);
    mazarOrgAudit_(book,ctx,old?'update':'create','responsibility_link',id,{before:old||null,after:row});
    return {ok:true,id};
  });
}
function mazarOrgLegalSource(){const c=mazarOrgContext_();mazarOrgManager_(c);return {title:'مشاور حقوقی و شرعی',grade:3,source:'بست رتبه سوم.pdf، صفحه 1 — قرائت اولیه از تصویر، نیازمند بررسی',duties:MZ_ORG_LEGAL_DUTIES_};}

function mazarOrgSubject_(ctx, book, orgId, positionId, employeeId, historical) {
  const unit=mazarOrgRows_(book,'MZ_Org_Units').find(r=>r.Org_ID===orgId&&(historical||r.Active!=='FALSE'));
  check_(unit,'unit','واحد فعال مورد نظر یافت نشد.');
  const department=String(ctx.user.role).toLowerCase()==='department';
  check_(!department || (unit.Canonical_Unit_ID||unit.Org_ID)===ctx.user.unit,'access','دسترسی به این واحد محدود است.');
  const employee=employeeId&&mazarOrgRows_(book,'MZ_Org_Employees').find(r=>r.Employee_ID===employeeId&&(historical||r.Org_ID===orgId&&mazarOrgEmployeeActive_(r)));
  check_(!employeeId||employee&&(!positionId||employee.Position_ID===positionId),'employee','کارمند مربوط این واحد و بست نیست.');
  const selected=positionId||(!historical&&employee?.Position_ID);
  const position=selected&&mazarOrgRows_(book,'MZ_Org_Positions').find(r=>r.Position_ID===selected&&r.Org_ID===orgId);
  check_(!selected||position,'position','بست مربوط این واحد نیست.');
  return {unit, position, employee};
}

function mazarOrgCanonicalUnit_(ctx, unit) {
  const canonical=getRow_(ctx.db,'units',unit.Canonical_Unit_ID||unit.Org_ID);
  check_(canonical&&canonical.active!=='no','unit','آمر سیستم باید واحد تشکیلاتی را به ادارۀ فعال در بانک معلومات مرتبط کند.');
  return canonical;
}

function mazarOrgCanonicalRecord_(ctx, kind, id, unitId) {
  const row=getRow_(ctx.db,kind,id);
  check_(row&&!['draft','deleted','archived','cancelled'].includes(row.state)&&
    (row.unit===unitId||kind==='projects'&&row.district===unitId||kind==='inspections'&&row.district===unitId)&&
    readable_(ctx.db,ctx.user,kind,row),'link','شناسهٔ ثبت قابل دسترس و مربوط همین اداره لازم است: '+id);
  return row;
}

function mazarOrgEvidence_(ctx, id, unitId, related) {
  const file=getRow_(ctx.db,'files',id);
  check_(file&&file.driveId&&['projects','letters','inspections','findings','checks','tasks'].includes(file.kind),
    'evidence','شناسهٔ شاهد معتبر نیست: '+id);
  let parent;
  if(file.kind==='checks'){
    parent=getRow_(ctx.db,'checks',file.record);
    check_(parent&&parent.state!=='draft'&&readable_(ctx.db,ctx.user,'checks',parent),'evidence','بررسی شاهد قابل دسترس نیست.');
    mazarOrgCanonicalRecord_(ctx,'tasks',parent.task,unitId);
  }else{
    parent=mazarOrgCanonicalRecord_(ctx,file.kind,file.record,unitId);
  }
  if(related&&related[file.kind])check_(related[file.kind].id===parent.id,'evidence','شاهد به ثبت مرتبط انتخاب‌شده تعلق ندارد.');
  if(related?.tasks&&file.kind==='checks')check_(parent.task===related.tasks.id,'evidence','شاهد متعلق به این پیگیری نیست.');
  return {file,parent};
}

function mazarOrgLinkValues_(ctx, book, unit, row, old) {
  const fields={Letter_ID:'letters',Project_ID:'projects',Inspection_ID:'inspections',Finding_ID:'findings',Followup_ID:'tasks'};
  const related={};
  if(Object.keys(fields).some(k=>row[k])||row.Evidence_ID){
    const canonical=mazarOrgCanonicalUnit_(ctx,unit);
    Object.keys(fields).forEach(k=>{
      if(row[k])related[fields[k]]=mazarOrgCanonicalRecord_(ctx,fields[k],row[k],canonical.id);
    });
    const {projects,inspections,findings,tasks}=related;
    check_(!projects||(!inspections||inspections.project===projects.id)&&(!findings||findings.project===projects.id),'link','پروژه با بازدید یا یافته مطابقت ندارد.');
    check_(!inspections||!findings||findings.inspection===inspections.id,'link','یافته متعلق به این بازدید نیست.');
    if(tasks){
      const source=related[tasks.sourceKind];
      check_((!findings&&!inspections&&!related.letters&&!projects)||source&&tasks.sourceId===source.id,
        'link','پیگیری از ثبت انتخاب‌شده ایجاد نشده است.');
    }
    if(row.Evidence_ID)mazarOrgEvidence_(ctx,row.Evidence_ID,canonical.id,related);
  }
  if(row.Evaluation_ID){
    const ev=mazarOrgRows_(book,'MZ_Org_Evaluations').find(x=>x.Evaluation_ID===row.Evaluation_ID);
    check_(ev&&ev.Org_ID===unit.Org_ID&&(!row.Employee_ID||ev.Employee_ID===row.Employee_ID),
      'link','ارزیابی متعلق به این واحد یا کارمند نیست.');
  }
  if(row.QR_Code&&row.QR_Code!==old?.QR_Code){
    check_(MZ_ORG_QR_SOURCE_.some(q=>q[0]===row.QR_Code&&(!q[3]||q[3]===unit.Org_ID))&&
      !mazarOrgLinkRows_(book).some(r=>r.QR_Code===row.QR_Code&&r.Org_ID!==unit.Org_ID),'qr','کد QR مربوط این واحد نیست.');
  }
}

function mazarOrgResponsibilityTemplate_(ctx, book, subject) {
  const {unit,position,employee}=subject;
  const rows=book.getSheetByName('MZ_Org_Responsibility_Links')?mazarOrgLinkRows_(book).filter(row=>
    row.Org_ID===unit.Org_ID&&(!row.Position_ID||row.Position_ID===position?.Position_ID)&&
    (!row.Employee_ID||row.Employee_ID===employee?.Employee_ID)):[];
  const questions=rows.filter(r=>r.Official_Wording||r.Required_Data).map(r=>({
    id:r.Responsibility_ID, duty:r.Official_Wording, document:r.Required_Data, format:r.Format,
    frequency:r.Frequency, method:r.Verification_Method, indicator:r.KPI, source:r.Source, status:r.Status
  }));
  function add(prefix, values, status) {
    values.map(value=>mazarOrgText_(value,2000)).filter(Boolean).forEach(duty=>{
      if(!questions.some(q=>q.duty===duty))questions.push({
        id:prefix+'-'+digest_(duty).slice(0,24),duty,status
      });
    });
  }
  const duties=JSON.parse(unit.Responsibilities_JSON||'[]');
  if(Array.isArray(duties))add('unit',duties,unit.Verification_Status==='verified'?'recorded':'incomplete');
  if(position?.Responsibilities)add('position',position.Responsibilities.split('\n'),position.Verification_Status==='verified'?'recorded':'incomplete');
  if(employee?.Job_Description)add('employee',employee.Job_Description.split('\n'),'incomplete');
  const target={orgId:unit.Org_ID,positionId:position?.Position_ID||'',employeeId:employee?.Employee_ID||''};
  return {target,title:employee?.Full_Name||position?.Title_Dari||unit.Name_Dari,
    revision:digest_(JSON.stringify([target,questions])),questions,
    canSubmit:questions.length>0&&['admin','manager','expert'].includes(String(ctx.user.role).toLowerCase())
      &&writable_(ctx.db,ctx.user,'inspections',null)};
}

function mazarOrgResponsibilityTemplate(target) {
  const ctx=mazarOrgContext_(),book=SpreadsheetApp.openById(ctx.config.book),d=target||{};
  return mazarOrgResponsibilityTemplate_(ctx,book,mazarOrgSubject_(ctx,book,d.orgId,d.positionId,d.employeeId));
}

function mazarOrgSubmitResponsibilityForm(input) {
  return locked_(function(){
    const ctx=mazarOrgContext_(),book=SpreadsheetApp.openById(ctx.config.book),d=input||{},target=d.target||{};
    const subject=mazarOrgSubject_(ctx,book,target.orgId,target.positionId,target.employeeId);
    const unit=mazarOrgCanonicalUnit_(ctx,subject.unit),request=String(d.requestId||'');
    check_(['admin','manager','expert'].includes(String(ctx.user.role).toLowerCase())&&
      writable_(ctx.db,ctx.user,'inspections',null),'access','ثبت این فورم برای حساب شما مجاز نیست.');
    check_(/^[a-zA-Z0-9_-]{8,80}$/.test(request),'input','شناسۀ درخواست نامعتبر است.');
    const key=digest_(ctx.user.id+'/'+request),fingerprint=digest_(JSON.stringify(d));
    const prior=ctx.db.inspections.find(r=>r.snapshot?.orgForm?.key===key);
    if(prior){
      check_(prior.snapshot.orgForm.fingerprint===fingerprint,'conflict','این شناسۀ درخواست قبلاً برای فورم دیگری ثبت شده است.');
      return {id:prior.id,serial:prior.serial||'',replayed:true};
    }
    const template=mazarOrgResponsibilityTemplate_(ctx,book,subject);
    check_(template.questions.length&&template.revision===d.revision,'conflict','فورم تغییر کرده است؛ آن را دوباره باز کنید.');
    const answers=Array.isArray(d.answers)?d.answers:[],ids=new Map(answers.map(answer=>[answer.id,answer]));
    check_(ids.size===template.questions.length&&answers.length===ids.size,'input','برای هر سوال یک پاسخ وارد کنید.');
    const results=template.questions.map(q=>{
      const answer=ids.get(q.id), note=mazarOrgText_(answer?.note,500);
      check_(note&&['confirmed','gap','pending'].includes(answer.status),'input','نتیجه و ملاحظات هر سوال لازم است.');
      return {id:q.id,note,status:answer.status};
    });
    const date=parseDate_(d.date);
    check_(date,'date','تاریخ بررسی لازم است.');
    const project=mazarOrgText_(d.projectId,150),letter=mazarOrgText_(d.letterId,150);
    if(project)mazarOrgCanonicalRecord_(ctx,'projects',project,unit.id);
    if(letter)mazarOrgCanonicalRecord_(ctx,'letters',letter,unit.id);
    const orgForm={key,fingerprint,target:template.target,letter,revision:template.revision,questions:template.questions,answers:results};
    check_(JSON.stringify(orgForm).length<44000,'input','حجم فورم بیش از حد مجاز است.');
    const changes=[],env=mzStaffEnvironment_(ctx,changes);
    const inspection=mutation_(env,ctx.db,ctx.user,{action:'save',kind:'inspections',nonce:'ORG-FORM-'+key.slice(0,32),intent:'open',
      data:{name:template.title.slice(0,100),unit:unit.id,project,district:unit.type==='district'?unit.id:'',
        owner:ctx.user.id,date,purpose:'بررسی مسئولیت‌ها و اسناد',location:mazarOrgText_(d.location,180)||template.title,
        checklist:template.questions.map(q=>q.duty||q.document).join('\n').slice(0,2400),
        observations:results.map(r=>r.note).join('\n').slice(0,2400)},files:Array.isArray(d.files)?d.files:[]}).row;
    const row=getRow_(ctx.db,'inspections',inspection.id);
    row.snapshot={...row.snapshot,orgForm};
    batch_(ctx.config,ctx.indexes,changes);
    return {id:row.id,serial:row.serial||''};
  });
}

function mazarOrgIssueCorrection(evaluationId, indicatorId, assignee) {
  return locked_(function(){
    const ctx=mazarOrgContext_();mazarOrgManager_(ctx);
    const book=SpreadsheetApp.openById(ctx.config.book);
    const ev=mazarOrgRows_(book,'MZ_Org_Evaluations').find(r=>r.Evaluation_ID===evaluationId&&r.Status==='approved');
    check_(ev,'action','ارزیابی تأییدشده لازم است.');
    const score=mazarOrgRows_(book,'MZ_Org_Evaluation_Scores').find(r=>r.Evaluation_ID===evaluationId&&r.Indicator_ID===indicatorId);
    check_(score&&score.Finding&&score.Corrective_Action&&score.Due_Date,'action','یافته، اقدام اصلاحی و مهلت لازم است.');
    const subject=mazarOrgSubject_(ctx,book,ev.Org_ID,'',ev.Employee_ID,true);
    const unit=mazarOrgCanonicalUnit_(ctx,subject.unit),key=evaluationId+':'+indicatorId;
    const findTask=finding=>ctx.db.tasks.find(t=>t.sourceKind==='findings'&&t.sourceId===finding.id&&!terminal_(t))||
      ctx.db.tasks.find(t=>t.sourceKind==='findings'&&t.sourceId===finding.id);
    const previous=ctx.db.findings.find(f=>f.snapshot?.orgCorrection?.key===key);
    if(previous){
      const task=findTask(previous);
      check_(task,'action','پیگیری ثبت اصلاحی در بانک معلومات یافت نشد.');
      return {findingId:previous.id,taskId:task.id,state:taskState_(ctx.db,task,ctx.now.today),replayed:true};
    }
    const owner=getRow_(ctx.db,'users',String(assignee||ctx.user.id));
    check_(owner&&owner.active==='yes'&&(owner.id===ctx.user.id||owner.unit===unit.id),
      'access','مسئول فعال همین اداره را انتخاب کنید.');
    const evidence=mazarOrgEvaluationEvidence_(ctx,subject,score.Evidence,ev.Period_From,ev.Period_To);
    const proof=evidence.split(', ').map(id=>mazarOrgEvidence_(ctx,id,unit.id));
    const inspection=proof.find(item=>item.file.kind==='inspections'&&item.parent.unit===unit.id)?.parent;
    const changes=[],env=mzStaffEnvironment_(ctx,changes);
    const saved=mutation_(env,ctx.db,ctx.user,{action:'save',kind:'findings',nonce:'ORG-CORR-'+digest_(key).slice(0,32),intent:'open',
      data:{name:score.Indicator_Name.slice(0,100),unit:unit.id,owner:owner.id,inspection:inspection?.id||'',
        project:inspection?.project||'',priority:'normal',standard:score.Indicator_Name,observation:score.Finding,
        recommendation:score.Corrective_Action,action:score.Corrective_Action,due:parseDate_(score.Due_Date)}}).row;
    const finding=getRow_(ctx.db,'findings',saved.id),task=findTask(finding);
    check_(task,'action','پیگیری خودکار برای یافته ایجاد نشد.');
    finding.snapshot={...finding.snapshot,orgCorrection:{key,evaluationId,indicatorId,evidence}};
    batch_(ctx.config,ctx.indexes,changes);
    return {findingId:finding.id,taskId:task.id,state:taskState_(ctx.db,task,ctx.now.today)};
  });
}

function mazarOrgEvaluationReferences(orgId) {
  const ctx=mazarOrgContext_(),book=SpreadsheetApp.openById(ctx.config.book);
  check_(isManager_(ctx.user)||ctx.user.role==='expert','access','دسترسی به مراجع ارزیابی محدود است.');
  const unit=mazarOrgCanonicalUnit_(ctx,mazarOrgSubject_(ctx,book,orgId).unit);
  const evidence=[];
  for(const file of (ctx.db.files||[]).slice().reverse()){
    try {
      const {parent}=mazarOrgEvidence_(ctx,file.id,unit.id);
      evidence.push({id:file.id,label:[file.name,parent.serial||parent.id,parent.date||parent.created||''].filter(Boolean).join(' · ')});
    } catch(error) {
      // Exclude inaccessible records and orphaned attachments.
      continue;
    }
    if(evidence.length>=100)break;
  }
  const assignees=ctx.db.users.filter(u=>u.active==='yes'&&(u.unit===unit.id||u.id===ctx.user.id))
    .map(u=>({id:u.id,name:u.name||u.id}));
  return {evidence,assignees};
}

function mazarOrgEvaluationCorrections(id) {
  const ctx=mazarOrgContext_(),book=SpreadsheetApp.openById(ctx.config.book);
  const ev=mazarOrgRows_(book,'MZ_Org_Evaluations').find(e=>e.Evaluation_ID===id);
  check_(ev,'missing','ارزیابی یافت نشد.');
  mazarOrgSubject_(ctx,book,ev.Org_ID,'',ev.Employee_ID,true);
  const tasks=ctx.db.tasks.filter(t=>t.sourceKind==='findings'&&readable_(ctx.db,ctx.user,'tasks',t));
  const byFinding=new Map();
  tasks.forEach(task=>{
    if(!byFinding.has(task.sourceId)||terminal_(byFinding.get(task.sourceId))&&!terminal_(task))byFinding.set(task.sourceId,task);
  });
  return ctx.db.findings.filter(f=>f.snapshot?.orgCorrection?.evaluationId===id&&readable_(ctx.db,ctx.user,'findings',f))
    .map(f=>{
      const task=byFinding.get(f.id);
      return {indicatorId:f.snapshot.orgCorrection.indicatorId,findingId:f.id,taskId:task?.id||'',
        state:task?taskState_(ctx.db,task,ctx.now.today):'',due:task?.due||f.due||''};
    });
}

function mazarOrgCompletionRows_(units, positions, employees, links, canonicalUnits) {
  const activeUnits = units.filter(unit => unit.Active !== 'FALSE');
  const unitIds = new Set(activeUnits.map(unit => unit.Org_ID));
  const canonicalIds = new Set(canonicalUnits.filter(unit => unit.active !== 'no').map(unit => unit.id));
  const activeEmployees = employees.filter(employee => !['inactive','archived','terminated','retired']
    .includes(String(employee.Employment_Status || '').toLowerCase()));
  const documentFields = ['Required_Data','Letter_ID','QR_Code','Format','Frequency','KPI','Verification_Method'];
  const present = value => Boolean(String(value == null ? '' : value).trim());
  return activeUnits.map(unit => {
    const id = unit.Org_ID;
    const posts = positions.filter(position => position.Org_ID === id && position.Status !== 'archived');
    const people = activeEmployees.filter(employee => employee.Org_ID === id);
    const records = links.filter(link => link.Org_ID === id);
    const announced = posts.filter(post => present(post.Approved_Count) && Number(post.Approved_Count) > 0);
    const unknownStaffing = !posts.length || announced.length !== posts.length;
    const missingEmployees = announced.reduce((sum, post) =>
      sum + Math.max(0, Number(post.Approved_Count) - people.filter(person => person.Position_ID === post.Position_ID).length), 0);
    const missingResponsibilities = posts.filter(post => !present(post.Responsibilities) &&
      !records.some(link => link.Position_ID === post.Position_ID && !link.Employee_ID && present(link.Official_Wording))).length +
      people.filter(person => !present(person.Job_Description) &&
        !records.some(link => link.Employee_ID === person.Employee_ID && present(link.Official_Wording))).length;
    const duties = records.filter(link => present(link.Official_Wording) || present(link.Required_Data));
    const documents = duties.filter(link => documentFields.some(key => !present(link[key]))).length;
    const relationships = Number(id !== 'MZ-MUNI' && (!unitIds.has(unit.Parent_ID) || unit.Relationship_Status !== 'verified')) +
      Number(!canonicalIds.has(unit.Canonical_Unit_ID || id)) +
      people.filter(person => !posts.some(post => post.Position_ID === person.Position_ID)).length;
    return {id, name:unit.Name_Dari, missingEmployees, unknownStaffing,
      missingResponsibilities, missingDutyRegister:!posts.length || !duties.length,
      missingDocuments:documents, missingDocumentRegister:!duties.length, relationships};
  });
}

function mazarOrgCompletion() {
  const ctx = mazarOrgContext_();
  mazarOrgManager_(ctx);
  const book = SpreadsheetApp.openById(ctx.config.book);
  const links = book.getSheetByName('MZ_Org_Responsibility_Links') ? mazarOrgLinkRows_(book) : [];
  return mazarOrgCompletionRows_(mazarOrgRows_(book,'MZ_Org_Units'), mazarOrgRows_(book,'MZ_Org_Positions'),
    mazarOrgRows_(book,'MZ_Org_Employees'), links, ctx.db.units);
}


function mazarOrgImportPageOne_(book, ctx, knownUnits, backupId) {
  const source = 'تشکیل سال مالی 1405 شاروالی مزارشریف، صفحه 1';
  const legalSource = 'بست رتبه سوم.pdf، صفحه 1';
  const posts = [
    ['POS-1405-LEGAL','MZ-MAYOR','مشاور حقوقی و شرعی',3,1],
    ['POS-1405-INSPECTOR','MZ-INTERNAL-INSPECTION','مفتش',4,2],
    ['POS-1405-ME-MEMBER','MZ-ME','عضو نظارت و ارزیابی',4,2],
    ['POS-1405-EXECUTIVE','MZ-DEPUTY','مدیر اجرائیه',5,1],
    ['POS-1405-HOUSEKEEPER','MZ-DEPUTY','خانه سامان',7,1],
    ['POS-1405-DRIVER','MZ-DEPUTY','راننده',7,1],
    ['POS-1405-ATTENDANT','MZ-DEPUTY','امربر',8,1],
    ['POS-1405-CONTROL-GENERAL','MZ-DEPUTY','مدیر عمومی کنترول و ویزۀ اسناد',4,1],
    ['POS-1405-CONTROL','MZ-DEPUTY','مدیر کنترول و ویزۀ اسناد',5,1]
  ];
  const normalized = value => String(value || '').trim().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/ۀ/g,'ه').replace(/\s+/g,' ');
  const existing = mazarOrgRows_(book,'MZ_Org_Positions');
  const audit = mazarOrgSheet_(book,'MZ_Org_Audit');
  const positions = mazarOrgSheet_(book,'MZ_Org_Positions');
  const units = mazarOrgRows_(book,'MZ_Org_Units');
  const meta = {Revision:'1',Created_At:ctx.now.now,Created_By:ctx.user.id,Updated_At:ctx.now.now,Updated_By:ctx.user.id};
  const requests = [], rows = [], auditRows = [];
  const registered = (name,id,details) => auditRows.push({Audit_ID:uuid_('ORGAUD'),Timestamp:ctx.now.now,
    Actor_ID:ctx.user.id,Action:'import',Record_Type:name,Record_ID:id,Details_JSON:JSON.stringify({...details,backupId})});
  let legal;
  posts.forEach(([id,org,title,grade,approved]) => {
    if(!knownUnits.has(org) || units.find(unit=>unit.Org_ID===org)?.Active==='FALSE')return;
    const prior = existing.find(post=>post.Position_ID===id || post.Org_ID===org && normalized(post.Title_Dari)===normalized(title));
    if(id==='POS-1405-LEGAL' && (!prior || prior.Org_ID===org))legal = prior?.Position_ID || id;
    if(prior)return;
    rows.push({...meta,Position_ID:id,Org_ID:org,Title_Dari:title,Grade:String(grade),Approved_Count:String(approved),
      Filled_Count:'',Status:'incomplete',Verification_Status:'awaiting_verification',
      Responsibilities:id==='POS-1405-LEGAL'?MZ_ORG_LEGAL_DUTIES_.join('\n'):''});
    registered('position',id,{source,jobDescription:id==='POS-1405-LEGAL'?legalSource:''});
  });
  workflowHubSheetWrite_(requests,positions,MZ_ORG_TABLES_.MZ_Org_Positions,rows);
  const links = [];
  if(legal && book.getSheetByName('MZ_Org_Responsibility_Links')){
    const inputs = [
      ['مسودۀ خط مشی، طرزالعمل یا پلان و نظر ثبت‌شده','نظریات مستند دربارۀ مسوده‌های ارجاع‌شده'],
      ['مسودۀ پالیسی و نظر حقوقی','پالیسی‌های ارجاع‌شده با نظر مکتوب'],
      ['طرح حکومتداری محلی و یادداشت مشوره','طرح‌های بررسی‌شده'],
      ['چارچوب تطبیق پالیسی و نظر مشورتی','چارچوب‌های بازبینی‌شده'],
      ['پروندۀ مسئله و نظر مشورتی','مسائل ارجاع‌شده با پاسخ مستند'],
      ['مسودۀ مقرره، حکم یا فرمان و مبنای حقوقی','مسوده‌های بررسی‌شده با مرجع حقوقی'],
      ['پلان یا برنامه و موانع تطبیق','موانع ارجاع‌شده با راهکار مستند'],
      ['شمارۀ قضیه و نظر مشورتی محرمانه','قضایای ارجاع‌شده با نظر ثبت‌شده'],
      ['شمارۀ پروندۀ منازعه و سوابق پیگیری','پرونده‌های دارای سند پیگیری'],
      ['پلان کاری ماهوار، ربعوار و سالانه','پلان‌های تسلیم‌شده در موعد'],
      ['گزارش فعالیت‌ها و دستاوردها','گزارش‌های تسلیم‌شده در موعد'],
      ['هدایت کتبی و سند اجراآت','هدایات دارای سند اجرا'],
      ['صورت‌جلسه یا سوابق مکاتبه','هماهنگی‌های دارای مرجع ثبت‌شده']
    ];
    const sheet = mazarOrgLinkSheet_(book), headers = mazarOrgColumns_(sheet,MZ_ORG_LINK_HEADERS_);
    const prior = mazarOrgLinkRows_(book);
    MZ_ORG_LEGAL_DUTIES_.forEach((duty,i) => {
      const id = 'ORGLINK-1405-LEGAL-'+(i+1);
      if(prior.some(link=>link.Record_ID===id || link.Position_ID===legal && normalized(link.Official_Wording)===normalized(duty)))return;
      links.push({Record_ID:id,Org_ID:'MZ-MAYOR',Position_ID:legal,Responsibility_ID:'RESP-1405-LEGAL-'+(i+1),
        Official_Wording:duty,Source:legalSource,Required_Data:inputs[i][0],KPI:inputs[i][1],
        Format:'پیشنهادی: جدول خلاصه و مرجع سند رسمی',Frequency:i===9||i===10?'ماهوار، ربعوار و سالانه':'پیشنهادی: هنگام ارجاع',
        Verification_Method:'پیشنهادی: تطبیق شمارۀ ثبت، تاریخ و مرجع با سند اصلی و نتیجۀ ثبت‌شده',
        Status:'incomplete',Updated_At:ctx.now.now,Updated_By:ctx.user.id});
      registered('responsibility_link',id,{source:legalSource});
    });
    workflowHubSheetWrite_(requests,sheet,headers,links);
  }
  workflowHubSheetWrite_(requests,audit,MZ_ORG_TABLES_.MZ_Org_Audit,auditRows);
  if(requests.length)Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
  return rows.length+links.length;
}

const MZ_DISTRICT_RESPONSE_HEADERS_ = ['District_Key','Org_ID','Canonical_Unit_ID','Version','Previous_ID','Response_ID',
  'Source','Issue_Date','Received_Date','Response_Status','Shops','Licenses_Q1_Q2_1405','Homes','Sanitation_Registered',
  'High_Rises','Taxed_And_Visa','Reported_Violations','Remarks','Letter_ID','Inspection_ID','Evidence_ID','Updated_By','Updated_At'];

function mzDistrictIntakeSheet_(book) {
  const sh=book.getSheetByName('MZ_District_Responses');
  if(!sh)return null;
  const headers=MZ_DISTRICT_RESPONSE_HEADERS_;
  check_(JSON.stringify(sh.getRange(1,1,1,headers.length).getDisplayValues()[0])===JSON.stringify(headers),
    'schema','ساختار دفتر جواب نواحی نامعتبر است.');
  return sh;
}

function mazarDistrictIntakeSetup() {
  return locked_(()=>{
    const ctx=mazarOrgContext_();mazarOrgManager_(ctx);
    const book=SpreadsheetApp.openById(ctx.config.book);
    if(mzDistrictIntakeSheet_(book))return {ready:true};
    const backupId=mazarOrgFreshBackup_(ctx,'district responses');
    const sheet=book.insertSheet('MZ_District_Responses');
    sheet.getRange(1,1,1,MZ_DISTRICT_RESPONSE_HEADERS_.length).setValues([MZ_DISTRICT_RESPONSE_HEADERS_]);
    sheet.setFrozenRows(1);sheet.setRightToLeft(true);
    SpreadsheetApp.flush();
    return {ready:true,backupId};
  });
}

function mzDistrictIntakeRows_(sheet) {
  if(!sheet||sheet.getLastRow()<2)return [];
  const headers=MZ_DISTRICT_RESPONSE_HEADERS_;
  return sheet.getRange(2,1,sheet.getLastRow()-1,headers.length).getDisplayValues()
    .map(values=>Object.fromEntries(headers.map((key,i)=>[key,values[i]])));
}

function mzDistrictSourceFlags_(row) {
  const fields=MZ_DISTRICT_RESPONSE_HEADERS_.slice(10,17);
  const known=key=>row[key]!==null&&row[key]!==undefined&&row[key]!=='';
  const difference=(left,right)=>known(left)&&known(right)?Number(row[left])-Number(row[right]):null;
  const sanitation=difference('Homes','Sanitation_Registered');
  const tax=difference('High_Rises','Taxed_And_Visa');
  const licensing=difference('Shops','Licenses_Q1_Q2_1405');
  return {
    missing:fields.filter(key=>!known(key)), sanitation, tax, licensing,
    inconsistent:sanitation<0||tax<0,
    evidenceMissing:!row.Evidence_ID,
    independentInspectionRecorded:!!row.Inspection_ID,
    checks:mzDistrictVerificationChecklist_(row,{sanitation,tax,licensing})
  };
}

function mzDistrictVerificationChecklist_(row,gaps) {
  const hints=[];
  if(row.Response_Status==='جواب ثبت نشده')return [{
    key:'receipt',text:'تاریخ دریافت رسمی و مهلت مکتوب را تثبیت کنید و جواب را از مرجع بخواهید.'
  }];
  if(!row.Evidence_ID)hints.push({key:'evidence',text:'فهرست امضاشده، تاریخ قطع گزارش و شمارۀ اسناد مؤید را مطالبه کنید.'});
  if(gaps.sanitation!==null&&gaps.sanitation!==0)hints.push({key:'sanitation',text:'فهرست خانه‌ها و حساب‌های قید صفایی را به تفکیک گذر تطبیق دهید.'});
  if(gaps.tax!==null&&gaps.tax!==0)hints.push({key:'tax',text:'شناسه بلندمنزل‌ها را با دفاتر تکس و ویزه و نمونۀ ساحوی تطبیق دهید.'});
  if(gaps.licensing!==null&&gaps.licensing!==0)hints.push({key:'licensing',text:'دکاکین فعال را با ثبت جوازها تطبیق دهید و تفاوت دورۀ آماری را روشن کنید.'});
  if(Number(row.Reported_Violations||0)>0)hints.push({key:'violations',text:'فهرست قضایا، نقشه یا جواز و گزارش بازدید را برای هر مورد گزارش‌شده بررسی کنید.'});
  return hints;
}

function mazarDistrictIntakeRead() {
  const ctx=mazarOrgContext_();mazarOrgManager_(ctx);
  const book=SpreadsheetApp.openById(ctx.config.book),sheet=mzDistrictIntakeSheet_(book);
  const latest=new Map();
  mzDistrictIntakeRows_(sheet).forEach(row=>latest.set(row.District_Key,row));
  return {ready:!!sheet,rows:Array.from({length:12},(_,i)=>{
    const key=String(i+1).padStart(2,'0');
    const row=latest.get(key)||{District_Key:key,Org_ID:'MZ-NAHIA-'+key,
      Response_Status:['04','06','11'].includes(key)?'جواب ثبت نشده':'نیازمند تثبیت منبع',Version:'0'};
    return {...row,analysis:mzDistrictSourceFlags_(row)};
  })};
}

function mzDistrictIntakeScope_(ctx,book,key) {
  check_(/^(0[1-9]|1[0-2])$/.test(key),'district','ناحیۀ معتبر را انتخاب کنید.');
  const orgId='MZ-NAHIA-'+key;
  const unit=mazarOrgRows_(book,'MZ_Org_Units').find(row=>row.Org_ID===orgId&&row.Active!=='FALSE');
  check_(unit,'district','تطبیق این ناحیه نیازمند تکمیل است.');
  const canonical=getRow_(ctx.db,'units',unit.Canonical_Unit_ID||'U08-'+key);
  check_(canonical&&canonical.active!=='no'&&canonical.type==='district','district','تطبیق این ناحیه در بانک معلومات نیازمند تکمیل است.');
  const manager=isManager_(ctx.user);
  check_(manager||ctx.user.role==='department'&&ctx.user.unit===canonical.id,
    'access','دسترسی به فورم همین ناحیه برای حساب مجاز لازم است.');
  return {unit,canonical,manager};
}

function mazarDistrictVerificationTask(input) {
  return locked_(()=>{
    const ctx=mazarOrgContext_();mazarOrgManager_(ctx);
    workflowHubStaff_(ctx);
    const data=input||{},key=String(data.district||'');
    const book=SpreadsheetApp.openById(ctx.config.book);
    const {unit,canonical}=mzDistrictIntakeScope_(ctx,book,key);
    const sheet=mzDistrictIntakeSheet_(book);
    check_(sheet,'setup','دفتر جواب نواحی هنوز فعال نشده است.');
    const row=mzDistrictIntakeRows_(sheet).filter(r=>r.District_Key===key).pop();
    check_(row&&row.Response_ID&&String(row.Version)===String(data.version),
      'conflict','برای آخرین نسخۀ جواب دوباره دفتر ناحیه را باز کنید.');
    const action=mzDistrictSourceFlags_(row).checks.find(item=>item.key===String(data.check||''));
    check_(action,'check','پیشنهاد راستی‌آزمایی معتبر نیست.');
    const due=data.due?parseDate_(data.due):'';
    check_(due,'date','برای پیگیری مهلت معتبر تعیین کنید.');
    const requestId='distcheck-'+digest_(row.Response_ID+'/'+action.key).slice(0,40);
    return mzStaffAddTask_(ctx,{name:'راستی‌آزمایی '+(unit.Name_Dari||('ناحیه '+key)),
      requestId,due,unit:canonical.id,owner:ctx.user.id,priority:'normal',
      details:action.text+'\nشناسه جواب: '+row.Response_ID
    },{district:key,unit:canonical.id,response:row.Response_ID,check:action.key});
  });
}

function mzDistrictDraftKey_(ctx,key) {
  return digest_(ctx.config.book+'/'+ctx.user.id+'/'+String(key)).slice(0,32);
}

function mazarDistrictIntakeOpen(key) {
  const ctx=mazarOrgContext_(),book=SpreadsheetApp.openById(ctx.config.book);
  const scope=mzDistrictIntakeScope_(ctx,book,String(key));
  const sh=mzDistrictIntakeSheet_(book);
  check_(sh,'setup','دفتر جواب نواحی هنوز فعال نشده است.');
  const row=mzDistrictIntakeRows_(sh).filter(r=>r.District_Key===String(key)).pop();
  const fields=['Version','Response_Status','Source','Issue_Date','Received_Date','Remarks',
    ...MZ_DISTRICT_RESPONSE_HEADERS_.slice(10,17)];
  return {district:String(key),name:scope.unit.Name_Dari,manager:scope.manager,
    draftKey:mzDistrictDraftKey_(ctx,key),
    row:row?Object.fromEntries(fields.map(field=>[field,row[field]])):{Version:'0'}};
}

function mazarDistrictIntakeSave(input) {
  return mzDistrictIntakeWrite_(input,false);
}

function mazarDistrictIntakeSync(input) {
  return mzDistrictIntakeWrite_(input,true);
}

function mzDistrictIntakeWrite_(input,sync) {
  return locked_(()=>{
    const ctx=mazarOrgContext_(),d=input||{},key=String(d.District_Key||'');
    const book=SpreadsheetApp.openById(ctx.config.book);
    const {unit,canonical,manager}=mzDistrictIntakeScope_(ctx,book,key),sheet=mzDistrictIntakeSheet_(book);
    if(sync)check_(d.Draft_Key===mzDistrictDraftKey_(ctx,key),'access','حساب یا ناحیۀ صف با دسترسی فعلی مطابقت ندارد.');
    check_(sheet,'setup','ابتدا از بانک معلومات پشتیبان بگیرید و دفتر را فعال کنید.');
    const rows=mzDistrictIntakeRows_(sheet).filter(row=>row.District_Key===key);
    const old=rows[rows.length-1],expected=String(d.Version||'0');
    const row={District_Key:key,Org_ID:unit.Org_ID,Canonical_Unit_ID:canonical.id,
      Updated_By:ctx.user.id,Updated_At:ctx.now.now,
      Response_Status:manager?mazarOrgText_(d.Response_Status,80):'جواب ثبت شده'};
    check_(['جواب ثبت شده','جواب ثبت نشده','منبع ناقص · نیازمند تکمیل'].includes(row.Response_Status),'status','وضعیت جواب نامعتبر است.');
    ['Source','Issue_Date','Received_Date','Remarks','Letter_ID','Inspection_ID','Evidence_ID']
      .forEach(field=>{row[field]=mazarOrgText_(d[field],field==='Remarks'?3000:240)});
    check_(row.Source,'source','مرجع یا نمبر سند اصلی را ثبت کنید.');
    MZ_DISTRICT_RESPONSE_HEADERS_.slice(10,17).forEach(field=>{
      const value=String(d[field]??'').trim();
      check_(!value||/^\d+$/.test(value)&&Number.isSafeInteger(Number(value)),'number','ارقام را به شکل عدد صحیح انگلیسی وارد کنید.');
      row[field]=value;
    });
    const requestFields=['Response_Status','Source','Issue_Date','Received_Date','Remarks',
      ...MZ_DISTRICT_RESPONSE_HEADERS_.slice(10,17),...(manager?['Letter_ID','Inspection_ID','Evidence_ID']:[])];
    check_(/^(0|[1-9]\d*)$/.test(expected)&&Number.isSafeInteger(Number(expected)+1),
      'conflict','نسخۀ ثبت معتبر نیست؛ صفحه را تازه‌سازی کنید.');
    const version=String(Number(expected)+1);
    // A lost reply can be recovered from the exact successor in the revision ledger.
    const prior=rows.find(item=>item.Version===version&&item.Updated_By===ctx.user.id&&
      item.Canonical_Unit_ID===canonical.id&&requestFields.every(field=>String(item[field]??'')===row[field]));
    if(prior)return {id:prior.Response_ID,version:prior.Version,currentVersion:old.Version,replayed:true};
    const currentVersion=old?.Version||'0';
    if(sync&&expected!==currentVersion)return {conflict:true,currentVersion};
    check_(expected===currentVersion,'conflict','ثبت تغییر کرده است؛ صفحه را تازه‌سازی کنید.');
    Object.assign(row,{Version:version,Previous_ID:old?.Response_ID||'',Response_ID:uuid_('DISTRESP')});
    if(!manager)['Letter_ID','Inspection_ID','Evidence_ID'].forEach(field=>{row[field]=old?.[field]||''});
    if(manager&&row.Letter_ID)mazarOrgCanonicalRecord_(ctx,'letters',row.Letter_ID,canonical.id);
    const inspections=manager&&row.Inspection_ID?mazarOrgCanonicalRecord_(ctx,'inspections',row.Inspection_ID,canonical.id):null;
    if(manager&&row.Evidence_ID)mazarOrgEvidence_(ctx,row.Evidence_ID,canonical.id,inspections?{inspections}:undefined);
    const requests=[];
    workflowHubSheetWrite_(requests,sheet,MZ_DISTRICT_RESPONSE_HEADERS_,[row]);
    workflowHubSheetWrite_(requests,mazarOrgSheet_(book,'MZ_Org_Audit'),MZ_ORG_TABLES_.MZ_Org_Audit,[{
      Audit_ID:uuid_('ORGAUD'),Timestamp:ctx.now.now,Actor_ID:ctx.user.id,Action:'districtResponse',
      Record_Type:'districtResponse',Record_ID:row.Response_ID,Details_JSON:JSON.stringify({district:key,previous:row.Previous_ID})
    }]);
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {id:row.Response_ID,version:row.Version};
  });
}
