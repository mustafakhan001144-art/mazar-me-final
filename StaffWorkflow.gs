/** Daily staff workflow. Reuses existing form, answer, audit and canonical registers. */
function mzStaffContext_() {
  const ctx = workflowHubContext_();
  workflowHubStaff_(ctx);
  ctx.book = SpreadsheetApp.openById(ctx.config.book);
  workflowHubAssertReady_(ctx.book);
  return ctx;
}

function mzStaffTemplates_() {
  const q = (id, section, text, type) => ({id, section, text, type: type || 'yesno', max: 5});
  return [
    {id:'project', legacy:'project', name:'نظارت پروژه‌ها', questions:[
      q('p-plan','پیشرفت','پیشرفت پلان‌شده و واقعی (%)','metric'),
      q('p-quality','کیفیت','مصالح و اجرای کار مطابق مشخصات است؟'),
      q('p-size','کیفیت','ابعاد و مسیر با نقشه مطابقت دارد؟'),
      q('p-safe','ایمنی','ایمنی ساحه رعایت شده است؟')]},
    {id:'district', legacy:'district', name:'ارزیابی جامع ناحیه', questions:[
      q('d-plan','اجراآت','فعالیت‌های پلان‌شده و تکمیل‌شده','metric'),
      q('d-doc','اسناد و خدمات','اسناد اجراآت و عواید قابل بررسی است؟'),
      q('d-response','اسناد و خدمات','شکایات و هدایات در مهلت پیگیری شده است؟')]},
    {id:'services', legacy:'building', name:'خدمات و امور شهری', questions:[
      q('s-clean','تنظیف و آبرو','محل و آبروها پاک و قابل استفاده است؟'),
      q('s-waste','تنظیف و آبرو','زباله طبق برنامه انتقال شده است؟'),
      q('s-permit','کنترول ساختمان‌ها','جواز و نقشه معتبر موجود است؟'),
      q('s-building','کنترول ساختمان‌ها','ساختمان با جواز و عقب‌نشینی مطابقت دارد؟'),
      q('s-safe','کنترول ساختمان‌ها','ایمنی ساحه و همسایه‌ها رعایت شده است؟')]},
    {id:'employee', legacy:'employee', name:'ارزیابی کارمندان', questions:[
      q('e-task','اجرای وظیفه','وظایف سپرده‌شده و تکمیل‌شده','metric'),
      q('e-attend','نظم و شواهد','حضور و گزارش اجراآت منظم است؟'),
      q('e-proof','نظم و شواهد','اجراآت با اسناد یا شواهد تأیید می‌شود؟')]},
    {id:'department', legacy:'district', name:'پلان‌ها و اجراآت اداره', questions:[
      q('a-plan','پلان و عملکرد','فعالیت‌های پلان‌شده و تکمیل‌شده','metric'),
      q('a-record','اسناد و پیگیری','اسناد اجراآت موجود و قابل بررسی است؟'),
      q('a-due','اسناد و پیگیری','هدایات و اقدامات در مهلت اجرا شده است؟')]}
  ];
}

function mzStaffCatalogue_(book) {
  const saved = workflowHubSettings_(book).Staff_Workflow_Templates;
  if (!saved) return mzStaffTemplates_();
  return mzStaffValidateTemplates_(JSON.parse(saved));
}

function mzStaffValidateTemplates_(templates) {
  const defaults = mzStaffTemplates_();
  check_(Array.isArray(templates) && templates.length === defaults.length, 'input', 'پنج نوع فورم لازم است.');
  return defaults.map(base => {
    const t = templates.find(x => x.id === base.id);
    check_(t && Array.isArray(t.questions) && t.questions.length > 0 && t.questions.length <= 30, 'input', 'سوالات هر نوع فورم را بررسی کنید.');
    const ids = new Set();
    const questions = t.questions.map(q => {
      check_(q && /^[A-Za-z0-9_-]{1,50}$/.test(q.id) && !ids.has(q.id), 'input', 'شناسه سوال تکراری یا نامعتبر است.');
      ids.add(q.id);
      check_(['yesno','metric','score'].includes(q.type) && String(q.text || '').trim() && String(q.text).length <= 180 && String(q.section || '').trim(), 'input', 'متن، بخش یا نوع سوال معتبر نیست.');
      const max = Number(q.max);
      check_(Number.isFinite(max) && max > 0 && max <= 100, 'input', 'حداکثر نمره معتبر نیست.');
      return {id:q.id, section:String(q.section).trim().slice(0,80), text:String(q.text).trim(), type:q.type, max};
    });
    return {...base, questions};
  });
}

function mazarStaffSaveTemplates(input) {
  return locked_(() => {
    const ctx = mzStaffContext_();
    workflowHubManager_(ctx);
    const templates = mzStaffValidateTemplates_(input);
    const rows = workflowHubRows_(ctx.book,'System_Settings');
    const old = rows.find(x => x.Setting_Key === 'Staff_Workflow_Templates');
    const requests = [];
    workflowHubFormWrite_(ctx.book,requests,'System_Settings',[{Setting_Key:'Staff_Workflow_Templates', Setting_Value:JSON.stringify(templates), Updated_At:ctx.now.now, Updated_By:ctx.user.id}],old ? old._row-1 : undefined);
    mzStaffAudit_(ctx,requests,'staffTemplates','settings','Staff_Workflow_Templates',{});
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {ok:true};
  });
}

function mzStaffAudit_(ctx, requests, action, kind, id, detail) {
  workflowHubFormWrite_(ctx.book, requests, 'System_Audit_Log', [{Audit_ID:uuid_('HUBAUD'),Timestamp:ctx.now.now,Actor:ctx.user.id,Action:action,Record_Type:kind,Record_ID:id,Details_JSON:JSON.stringify(detail)}]);
}

function mzStaffTaskRows_(ctx) {
  const groups = new Map();
  (ctx.db.tasks || []).filter(t => readable_(ctx.db,ctx.user,'tasks',t) && t.state !== 'draft').forEach(t => {
    const key = t.sourceKind && t.sourceId ? t.sourceKind+'/'+t.sourceId : 'task/'+t.id;
    const old = groups.get(key);
    if (!old || (terminal_(old) && !terminal_(t)) || (terminal_(old) === terminal_(t) && String(t.created).localeCompare(String(old.created)) < 0)) groups.set(key,t);
  });
  return Array.from(groups.values()).sort((a,b) => String(a.due || '9999').localeCompare(String(b.due || '9999')));
}

function mazarStaffBootstrap() {
  const ctx = mzStaffContext_();
  const units = ctx.db.units.filter(u=>u.active !== 'no').map(u=>({id:u.id,name:u.name,type:u.type || ''}));
  const projects = ctx.db.projects.filter(p=>p.state !== 'draft' && readable_(ctx.db,ctx.user,'projects',p)).map(p=>({id:p.id,name:p.name,unit:p.unit,location:p.location || ''}));
  const employees = ctx.db.users.filter(u=>u.active === 'yes' && u.role !== 'leadership' && (isManager_(ctx.user) || u.unit === ctx.user.unit || u.id === ctx.user.id)).map(u=>({id:u.id,name:u.name,unit:u.unit || ''}));
  const forms = workflowHubRows_(ctx.book,'Inspection_Forms_Master').filter(f=>workflowHubCanCompleteForm_(ctx,f)).sort((a,b)=>String(b.Created_At).localeCompare(String(a.Created_At))).slice(0,100).map(f=>({serial:f.Form_Serial,target:f.Target_Entity,state:f.Status}));
  const tasks = mzStaffTaskRows_(ctx).map(t=>({id:t.id,rev:t.rev,name:t.name,unit:t.unit,due:t.due,state:taskState_(ctx.db,t,ctx.now.today),closed:terminal_(t)}));
  return {today:ctx.now.today,user:{id:ctx.user.id,manager:isManager_(ctx.user)},templates:mzStaffCatalogue_(ctx.book),units,projects,employees,forms,tasks};
}

function mazarStaffPrepare(input) {
  return locked_(() => {
    const ctx = mzStaffContext_(), data = input || {};
    const catalogue = mzStaffCatalogue_(ctx.book);
    const template = catalogue.find(t=>t.id === data.category);
    check_(template,'input','نوع نظارت را انتخاب کنید.');
    check_(/^[A-Za-z0-9_-]{16,90}$/.test(String(data.requestId || '')),'input','شناسه درخواست معتبر نیست.');
    const ids = data.questionIds;
    check_(Array.isArray(ids) && ids.length && new Set(ids).size === ids.length && ids.every(id=>template.questions.some(q=>q.id===id)),'input','بخش‌های مورد نظارت را انتخاب کنید.');
    const questions = template.questions.filter(q=>ids.includes(q.id));
    const project = template.id === 'project' ? getRow_(ctx.db,'projects',String(data.entity || '')) : null;
    const employee = template.id === 'employee' ? getRow_(ctx.db,'users',String(data.entity || '')) : null;
    const unit = getRow_(ctx.db,'units',String(project ? project.unit : data.unit || data.entity || ''));
    check_(unit && unit.active !== 'no' && writable_(ctx.db,ctx.user,'inspections',null) && (ctx.user.role !== 'department' || unit.id === ctx.user.unit),'access','مرجع تحت نظارت معتبر نیست.');
    check_(template.id !== 'project' || (project && project.state !== 'draft' && readable_(ctx.db,ctx.user,'projects',project)),'access','پروژه قابل دسترس نیست.');
    check_(template.id !== 'employee' || (employee && employee.active === 'yes' && (isManager_(ctx.user) || employee.unit === ctx.user.unit || employee.id === ctx.user.id)),'access','کارمند قابل دسترس نیست.');
    check_(template.id !== 'district' || unit.type === 'district','input','یک ناحیه را انتخاب کنید.');
    const date = parseDate_(data.date || ctx.now.today);
    const period = workflowHubText_(data.period,80);
    const hash = digest_(JSON.stringify([template.id, data.entity,unit.id,date,period,ids]));
    const prior = workflowHubRows_(ctx.book,'Inspection_Forms_Master').find(f=>f.Created_By === ctx.user.id && workflowHubFormTemplate_(f).requestId === data.requestId);
    if (prior) {
      check_(workflowHubFormTemplate_(prior).requestHash === hash,'conflict','این درخواست قبلاً با معلومات متفاوت ثبت شده است.');
      return {serial:prior.Form_Serial};
    }
    const serial = workflowHubNextId_(ctx.book,'Inspection_Forms_Master','Form_Serial','FRM',ctx.now.today);
    const target = project ? project.name : employee ? employee.name : unit.name;
    const url = workflowHubSafeInternalUrl_('unified=1&staffForm='+encodeURIComponent(serial));
    const snapshot = {version:1,questions,reference:period,requestId:data.requestId,requestHash:hash,staff:{category:template.id,label:template.name,entity:String(data.entity),period}};
    const form = {Form_Serial:serial,Form_Category:template.legacy,Target_Entity:target,Responsible_Unit:unit.id,Project_Record_ID:project ? project.id : '',District_Unit_ID:unit.type==='district'?unit.id:'',Assigned_To:ctx.user.id,Scheduled_Date:date,Location:(project ? project.location : unit.name) || target,Purpose:template.name,Questions_JSON:JSON.stringify(snapshot),Status:'چاپ شده',QR_Target:url,Created_At:ctx.now.now,Created_By:ctx.user.id};
    const requests=[];
    workflowHubFormWrite_(ctx.book,requests,'Inspection_Forms_Master',[form]);
    mzStaffAudit_(ctx,requests,'staffPrepare','Inspection_Forms_Master',serial,{category:template.id});
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {serial};
  });
}

function mzStaffForm_(ctx, serial) {
  const form = workflowHubFind_(ctx.book,'Inspection_Forms_Master','Form_Serial',workflowHubFormSerial_(serial));
  check_(form && workflowHubCanCompleteForm_(ctx,form),'access','فورم قابل دسترس نیست.');
  return form;
}

function mazarStaffForm(serial) {
  const ctx=mzStaffContext_(), form=mzStaffForm_(ctx,serial), template=workflowHubFormTemplate_(form);
  const visit=form.Inspection_Record_ID && getRow_(ctx.db,'inspections',form.Inspection_Record_ID);
  const findingIds = new Set(ctx.db.findings.filter(f=>f.snapshot?.staffForm===form.Form_Serial).map(f=>f.id));
  const followups = mzStaffTaskRows_(ctx).filter(t=>t.sourceKind==='findings'&&findingIds.has(t.sourceId)).map(t=>({name:t.name,due:t.due,state:taskState_(ctx.db,t,ctx.now.today)}));
  return {form,template,qr:fieldFormQr_(form.QR_Target),unit: getRow_(ctx.db,'units',form.Responsible_Unit)?.name || '',summary:visit?.snapshot?.staffForm || null,answers:workflowHubRows_(ctx.book,'Inspection_Answers').filter(a=>a.Form_Serial===form.Form_Serial),followups,manager:isManager_(ctx.user)};
}

function mzStaffAnalyse_(questions, submitted) {
  check_(Array.isArray(submitted) && submitted.length===questions.length && new Set(submitted.map(a=>a.questionId)).size===questions.length,'input','پاسخ تمام سوالات را یک‌بار وارد کنید.');
  let score=0,max=0;
  const proposals=[];
  const answers=questions.map(q=>{
    const a=submitted.find(x=>x.questionId===q.id);
    check_(a,'input','سوال نامعتبر است.');
    const note=workflowHubText_(a.note,1200), maximum=Number(q.max || 5), type=q.type || 'score';
    let value=null,planned=null,actual=null;
    if(a.na !== true) {
      if(type==='metric') {
        check_(a.planned != null && String(a.planned).trim()!=='' && a.actual != null && String(a.actual).trim()!=='','input','ارقام پلان و اجرا لازم است.');
        planned=Number(ascii_(a.planned)); actual=Number(ascii_(a.actual));
        check_(Number.isFinite(planned)&&planned>0&&Number.isFinite(actual)&&actual>=0,'input','پلان باید بیشتر از صفر و اجرا صفر یا بیشتر باشد؛ در غیر آن قابل تطبیق نیست را انتخاب کنید.');
        check_(q.id!=='p-plan'||(planned<=100&&actual<=100),'input','فیصد باید بین 0 و 100 باشد.');
        value=Math.min(1,actual/planned)*maximum;
      } else {
        check_(a.value != null && String(a.value).trim()!=='','required','جواب سوال را انتخاب کنید.');
        value=Number(ascii_(a.value));
        check_(Number.isFinite(value)&&value>=0&&value<=maximum&&(type!=='yesno'||value===0||value===maximum),'input','جواب یا نمره معتبر نیست.');
      }
      score+=value; max+=maximum;
      if(value<maximum)proposals.push({questionId:q.id,title:q.text,observation:note || (type==='metric'?'پلان: '+planned+'؛ اجرا: '+actual:'عدم مطابقت گزارش‌شده'),recommendation:type==='metric'?'علت تفاوت پلان و اجرا بررسی، فعالیت باقی‌مانده تکمیل و شواهد ارائه شود.':'عدم مطابقت با معیار «'+q.text+'» بررسی و اصلاح شود؛ شواهد اصلاح ارائه گردد.',verified:false});
    }
    return {id:q.id,text:q.text,score:value,answer:{note,na:a.na===true,planned,actual}};
  });
  return {answers,score,max,percent:max ? Math.round(score/max*10000)/100 : null,proposals};
}

function mzStaffEnvironment_(ctx, changes) {
  return {...ctx.now,mode:ctx.config.mode,domain:ctx.config.domain,digest:digest_,id:tag=>uuid_(tag),commit:rows=>changes.push(...rows),upload:(kind,id,file)=>fileUpload_(ctx.config,ctx.db,kind,id,file,true)};
}

function mazarStaffSubmit(input) {
  return locked_(()=>{
    const ctx=mzStaffContext_(), data=input || {}, form=mzStaffForm_(ctx,data.serial);
    if(form.Inspection_Record_ID)return {serial:form.Form_Serial,replayed:true};
    check_(form.Status==='چاپ شده','state','فورم قبلاً تکمیل یا لغو شده است.');
    const template=workflowHubFormTemplate_(form), analysis=mzStaffAnalyse_(template.questions,data.answers);
    const date=parseDate_(data.date || ctx.now.today), notes=workflowHubText_(data.notes,1800);
    const changes=[], env=mzStaffEnvironment_(ctx,changes);
    const saved=mutation_(env,ctx.db,ctx.user,{action:'save',kind:'inspections',nonce:'STAFF-FORM-'+digest_(form.Form_Serial).slice(0,32),intent:'open',data:{name:form.Target_Entity,unit:form.Responsible_Unit,project:form.Project_Record_ID,district:form.District_Unit_ID,owner:ctx.user.id,purpose:form.Purpose,date,location:form.Location,checklist:template.questions.map((q,i)=>(i+1)+'. '+q.text).join('\n').slice(0,2400),observations:notes || (analysis.proposals.length ? analysis.proposals.map(p=>p.title+' — '+p.observation).join('\n').slice(0,2400) : 'بازدید ثبت شد؛ نقصی در جوابات گزارش نشده است.')},files:Array.isArray(data.files)?data.files:[]}).row;
    const row=getRow_(ctx.db,'inspections',saved.id);
    row.snapshot={...(row.snapshot||{}),staffForm:{serial:form.Form_Serial,date,score:analysis.score,max:analysis.max,percent:analysis.percent,proposals:analysis.proposals,period:template.staff?.period || template.reference || ''}};
    const requests=batchRequests_(ctx.config,ctx.indexes,changes);
    workflowHubFormWrite_(ctx.book,requests,'Inspection_Answers',analysis.answers.map(a=>({Answer_ID:uuid_('ANS'),Form_Serial:form.Form_Serial,Question_ID:a.id,Question_Text:a.text,Score:a.score===null?'':a.score,Answer_Text:JSON.stringify(a.answer),Created_At:ctx.now.now,Created_By:ctx.user.id})));
    workflowHubFormWrite_(ctx.book,requests,'Inspection_Forms_Master',[{...form,Status:'نتیجه ثبت شد',Inspection_Record_ID:row.id,Inspection_Serial:saved.serial || '',Completed_At:ctx.now.now,Completed_By:ctx.user.id}],form._row-1);
    mzStaffAudit_(ctx,requests,'staffSubmit','inspections',row.id,{serial:form.Form_Serial,percent:analysis.percent,proposed:analysis.proposals.length});
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {serial:form.Form_Serial,percent:analysis.percent};
  });
}

function mazarStaffIssue(input) {
  return locked_(()=>{
    const ctx=mzStaffContext_(); workflowHubManager_(ctx);
    const data=input||{},form=mzStaffForm_(ctx,data.serial), visit=getRow_(ctx.db,'inspections',form.Inspection_Record_ID);
    const proposal=visit?.snapshot?.staffForm?.proposals?.find(p=>p.questionId===data.questionId);
    check_(proposal,'input','یافتۀ پیشنهادی پیدا نشد.');
    const key=form.Form_Serial+'/'+proposal.questionId;
    const old=ctx.db.findings.find(f=>f.snapshot?.staffInstructionKey===key);
    if(old)return {id:old.id,replayed:true};
    const action=workflowHubText_(data.action,1800),due=parseDate_(data.due || '');
    check_(action&&due&&due>=ctx.now.today,'required','هدایت و مهلت معتبر لازم است.');
    const changes=[],env=mzStaffEnvironment_(ctx,changes);
    const finding=mutation_(env,ctx.db,ctx.user,{action:'save',kind:'findings',nonce:'STAFF-INSTRUCTION-'+digest_(key).slice(0,32),intent:'open',data:{inspection:visit.id,project:visit.project,unit:form.Responsible_Unit,owner:String(data.owner||ctx.user.id),name:proposal.title.slice(0,100),priority:'normal',standard:proposal.title,observation:proposal.observation,recommendation:action,action,due}}).row;
    const row=getRow_(ctx.db,'findings',finding.id);row.snapshot={...(row.snapshot||{}),staffInstructionKey:key,staffForm:form.Form_Serial,managerVerifiedBy:ctx.user.id};
    batch_(ctx.config,ctx.indexes,changes);
    return {id:row.id};
  });
}

function mazarStaffTask(id) {
  const ctx=mzStaffContext_(),task=getRow_(ctx.db,'tasks',String(id));
  check_(task&&readable_(ctx.db,ctx.user,'tasks',task),'access','پیگیری قابل دسترس نیست.');
  return {task,manager:isManager_(ctx.user),history:ctx.db.checks.filter(c=>c.task===task.id&&readable_(ctx.db,ctx.user,'checks',c)).map(c=>({id:c.id,date:c.date,summary:c.summary,state:c.stage})),closed:terminal_(task)};
}

function mazarStaffFollow(input) {
  return locked_(()=>{
    const ctx=mzStaffContext_(),data=input||{},task=getRow_(ctx.db,'tasks',String(data.id));
    const replay=(ctx.db.commands||[]).some(c=>c.id===ctx.user.id+'/'+String(data.requestId||''));
    check_(task&&readable_(ctx.db,ctx.user,'tasks',task)&&(replay||(!terminal_(task)&&task.state!=='review')),'access','این پیگیری قابل ثبت اجرا نیست.');
    check_(replay||task.rev===Number(data.rev),'conflict','پیگیری تغییر کرده است؛ دوباره باز کنید.');
    const notes=workflowHubText_(data.notes,1800),result=workflowHubText_(data.result,1000);
    check_(notes || result,'required','اجراآت یا نتیجه بررسی را بنویسید.');
    const changes=[],env=mzStaffEnvironment_(ctx,changes);
    mutation_(env,ctx.db,ctx.user,{action:'save',kind:'checks',nonce:String(data.requestId||''),intent:'open',data:{task:task.id,date:ctx.now.today,method:'visit',summary:('اجراآت: '+notes+'\nنتیجه بررسی: '+result).slice(0,2400),stage:data.requestClosure===true?'review':'progress'},files:Array.isArray(data.files)?data.files:[]});
    batch_(ctx.config,ctx.indexes,changes);
    return {ok:true};
  });
}

function mazarStaffClose(input) {
  return locked_(()=>{
    const ctx=mzStaffContext_();workflowHubManager_(ctx);
    const data=input||{},task=getRow_(ctx.db,'tasks',String(data.id));
    const replay=(ctx.db.commands||[]).some(c=>c.id===ctx.user.id+'/'+String(data.requestId||''));
    check_(task&&readable_(ctx.db,ctx.user,'tasks',task)&&(replay||(task.state==='review'&&task.rev===Number(data.rev))),'state','پیگیری باید با شواهد برای ختم ارسال شده باشد.');
    const note=workflowHubText_(data.note,1200);check_(note,'required','نتیجه بررسی آمر لازم است.');
    const changes=[],env=mzStaffEnvironment_(ctx,changes);
    const source=task.sourceKind==='findings'&&getRow_(ctx.db,'findings',task.sourceId);
    if(!replay&&source&&!terminal_(source)&&source.snapshot?.staffInstructionKey){
      // The manager reviews the proposed finding and correction evidence together.
      // Preserve canonical approval checks; stage and audit entry into review first.
      const reviewed={...source,state:'review',rev:source.rev+1,updated:ctx.now.now,updatedBy:ctx.user.id};
      ctx.db.findings[ctx.db.findings.findIndex(f=>f.id===source.id)]=reviewed;
      changes.push({kind:'findings',row:reviewed},{kind:'audit',row:{id:uuid_('AUD'),at:ctx.now.now,by:ctx.user.id,action:'managerReviewSource',kind:'findings',record:source.id,detail:{task:task.id,note}}});
      mutation_(env,ctx.db,ctx.user,{action:'approve',kind:'findings',id:reviewed.id,rev:reviewed.rev,nonce:'STAFF-SOURCE-'+digest_(String(data.requestId)).slice(0,32),note});
    }
    mutation_(env,ctx.db,ctx.user,{action:'approve',kind:'tasks',id:task.id,rev:Number(data.rev),nonce:String(data.requestId||''),note});
    batch_(ctx.config,ctx.indexes,changes);
    return {ok:true};
  });
}
