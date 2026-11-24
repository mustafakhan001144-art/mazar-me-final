(function(){
  'use strict';
  if(window.google&&google.script&&google.script.run)return;
  var KEY='mz-preview-office-v1';

  function isoShift(days){
    var today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kabul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    var base=new Date(today+'T12:00:00Z');
    base.setUTCDate(base.getUTCDate()+days);
    return base.toISOString().slice(0,10);
  }
  function kabulLabel(){
    try{
      return new Intl.DateTimeFormat('fa-AF-u-ca-persian',{timeZone:'Asia/Kabul',dateStyle:'full'}).format(new Date());
    }catch(err){
      return isoShift(0);
    }
  }
  function matrix(){
    var n=21, rows=[], y, x, row, edge;
    for(y=0;y<n;y++){
      row=[];
      for(x=0;x<n;x++){
        edge=(x===0||y===0||x===n-1||y===n-1);
        row.push(edge||((x*3+y*5)%7===0)||(x>2&&x<6&&y>2&&y<6)||(x>14&&x<18&&y>2&&y<6)||(x>2&&x<6&&y>14&&y<18));
      }
      rows.push(row);
    }
    return rows;
  }
  function seed(){
    return {
      role:'ADMIN',
      seq:8,
      publicEnabled:false,
      records:[
        rec('projects','PRJ-1405-014','نمونه اسفالت سرک ناحیه ۸','open',-12,'U-08','دفتر ناحیه ۸',{progress:'45',location:'سرک نمونه ناحیه ۸',latitude:'36.726',longitude:'67.128'}),
        rec('projects','PRJ-1405-021','نمونه ترمیم و داغ‌گیری ناحیه‌ها','open',4,'U-12','نواحی دوازده‌گانه',{progress:'20',location:'نقاط پراکنده شهر',latitude:'36.700',longitude:'67.100'}),
        rec('projects','PRJ-1405-008','نمونه کانال ناحیه ۳','active',90,'U-03','دفتر ناحیه ۳',{progress:'10',location:'جنوب شهر',latitude:'36.690',longitude:'67.140'}),
        rec('projects','PRJ-1405-003','نمونه سروی سرک‌های داخل شهر','done',-40,'U-PLAN','پلان و انکشاف شهری',{progress:'100',location:'شهر مزارشریف'}),
        rec('letters','LET-1405-011','نمونه استعلام اسناد پروژه','review',2,'U-TECH','بخش تخنیکی',{number:'۱۲۳۴',subject:'درخواست اسناد تخنیکی'}),
        rec('inspections','INS-1405-004','نمونه بازدید سرک ناحیه ۶','draft',1,'U-08','دفتر ناحیه ۸',{location:'ناحیه ۶',purpose:'بررسی ضخامت و کیفیت'}),
        rec('decisions','DEC-1405-002','نمونه پیگیری تنظیف الی جلسه بعدی','followup',7,'U-ME','آمریت نظارت و ارزیابی',{details:'گزارش اجراآت گروپ تنظیف قبل از جلسه بعدی ثبت شود.'}),
        rec('complaints','CMP-1405-001','نمونه شکایت کانال ناحیه ۴','waiting',3,'U-03','دفتر ناحیه ۳',{details:'آب‌ماندگی پس از باران.'}),
        rec('tasks','TSK-1405-006','نمونه تعقیب پاسخ مکتوب','overdue',-3,'U-ME','آمریت نظارت و ارزیابی',{})
      ],
      forms:[{
        Form_Serial:'FRM-1405-0007',
        Form_Category:'project',
        Target_Entity:'نمونه بازدید سرک ناحیه ۸',
        Responsible_Unit:'U-08',
        Location:'ناحیه ۸',
        Scheduled_Date:isoShift(1),
        Purpose:'کنترول کیفیت قیرریزی',
        Status:'چاپ شده',
        Assigned_To:'EXP',
        Created_By:'ADMIN',
        QR_Target:''
      }],
      authorities:[{
        Authority_ID:'ATH-1405-001',
        Source_Type:'decision',
        Official_Number:'جلسه نمونه',
        Subject:'نمونه فیصله هماهنگی نواحی',
        Responsible_Unit:'U-ME',
        Status:'در حال پیگیری',
        Details:'هر ناحیه پلان کاری هفته آینده را بفرستد.'
      }],
      feedback:[{
        Feedback_ID:'FB-1405-001',
        Nahia_Number:'۸',
        Service_Area:'تنظیف',
        Details:'نمونه پیام: جمع‌آوری دیرهنگام در یک گذر.',
        Satisfaction_Rating:'2',
        Status:'در حال بررسی'
      }]
    };
    function rec(kind,serial,title,state,dueDays,unitId,unitName,extra){
      var due=isoShift(dueDays);
      return Object.assign({
        id:kind.slice(0,3).toUpperCase()+'-'+serial.slice(-3),
        kind:kind, serial:serial, title:title, name:title, subject:title,
        state:state, due:due, date:isoShift(-2), unit:unitName, unitId:unitId,
        rev:1, number:'', files:[]
      }, extra||{});
    }
  }
  function load(){
    try{
      var raw=localStorage.getItem(KEY);
      if(raw){
        var parsed=JSON.parse(raw);
        if(parsed&&Array.isArray(parsed.records))return parsed;
      }
    }catch(err){}
    var fresh=seed();
    save(fresh);
    return fresh;
  }
  function save(data){localStorage.setItem(KEY,JSON.stringify(data));}
  function units(){
    return [
      {id:'U-PLAN',name:'پلان و انکشاف شهری'},
      {id:'U-TECH',name:'بخش تخنیکی و ساختمانی'},
      {id:'U-03',name:'دفتر ناحیه ۳'},
      {id:'U-08',name:'دفتر ناحیه ۸'},
      {id:'U-12',name:'نواحی دوازده‌گانه'},
      {id:'U-ME',name:'آمریت نظارت و ارزیابی'}
    ];
  }
  function people(){
    return [{id:'ADMIN',name:'آمر نظارت'},{id:'EXP',name:'کارشناس ساحه'}];
  }
  function questions(){
    return [
      {id:'q1',text:'آیا کار طبق نقشه و مشخصات پیش می‌رود؟',max:5},
      {id:'q2',text:'کیفیت مصالح و ایمنی ساحه قابل قبول است؟',max:5},
      {id:'q3',text:'اسناد، گزارش پیشرفت و تصاویر موجود است؟',max:5}
    ];
  }
  function userOf(data){
    var role=data.role||'ADMIN';
    if(role==='MAYOR')return {id:'MAYOR',name:'مقام رهبری',role:'MAYOR',manager:false,readOnly:true};
    if(role==='USER')return {id:'EXP',name:'کارشناس ساحه',role:'USER',manager:false,readOnly:false};
    return {id:'ADMIN',name:'آمر نظارت',role:'ADMIN',manager:true,readOnly:false};
  }
  function find(data,kind,id){
    return data.records.find(function(row){return row.kind===kind&&(row.id===id||row.serial===id);});
  }
  function flags(row,user){
    var closed=['verified','archived','done'].indexOf(row.state)>=0;
    return {
      maySubmit:user.role!=='MAYOR'&&!closed&&row.state!=='review',
      mayReview:user.role==='ADMIN'&&row.state==='review',
      mayArchive:user.role==='ADMIN'&&row.state==='verified',
      mayEdit:false
    };
  }
  function valuesOf(row){
    var pairs=[
      ['عنوان',row.title],
      ['شماره رسمی',row.number],
      ['اداره مسئول',row.unit],
      ['مهلت',row.due],
      ['تاریخ',row.date],
      ['محل',row.location],
      ['پیشرفت (درصد)',row.progress],
      ['هدف',row.purpose],
      ['شرح',row.details||row.subject]
    ];
    return pairs.filter(function(pair){return pair[1]!=null&&String(pair[1]).trim()!=='';}).map(function(pair){return {label:pair[0],value:String(pair[1])};});
  }
  function listRow(row){
    return {
      id:row.id, kind:row.kind, serial:row.serial, title:row.title,
      number:row.number||'', unit:row.unit||'—', due:row.due||'', date:row.date||'', state:row.state
    };
  }
  function dossier(data,kind,id){
    var row=find(data,kind,id);
    if(!row)throw new Error('دوسیه پیدا نشد.');
    var user=userOf(data);
    return Object.assign({},row,flags(row,user),{values:valuesOf(row),files:row.files||[]});
  }
  function formsFor(role){
    var create=role!=='MAYOR';
    function text(key,label,required){return {key:key,label:label,type:'text',required:!!required};}
    function long(key,label){return {key:key,label:label,type:'long'};}
    function date(key,label,required){return {key:key,label:label,type:'date',required:!!required};}
    function ref(key,label){return {key:key,label:label,type:'ref',ref:'units',required:true};}
    var common=[text('title','عنوان / موضوع',true),ref('unit','اداره مسئول'),date('due','مهلت',false),long('details','شرح')];
    var catalog={
      letters:{label:'مکتوب',fields:[text('title','موضوع',true),text('number','شماره رسمی',true),ref('unit','اداره مسئول'),date('date','تاریخ',true),date('due','مهلت',false),long('details','خلاصه')],attach:true,review:true},
      requests:{label:'درخواست سند',fields:common,review:true},
      receipts:{label:'رسید سند',fields:common},
      tasks:{label:'وظیفه تعقیب',fields:common,review:true},
      checks:{label:'سابقه پیگیری',fields:common},
      projects:{label:'پروژه',fields:[text('title','نام پروژه',true),ref('unit','اداره مسئول'),text('location','محل',true),date('date','تاریخ آغاز',false),date('due','تاریخ ختم',true),{key:'progress',label:'پیشرفت درصد',type:'percent'},{key:'latitude',label:'عرض',type:'coordinate'},{key:'longitude',label:'طول',type:'coordinate'}],review:true},
      contracts:{label:'قرارداد',fields:common},
      inspections:{label:'بازدید ساحوی',fields:[text('title','عنوان بازدید',true),ref('unit','اداره مسئول'),text('location','محل',true),date('date','تاریخ بازدید',true),long('purpose','هدف')]},
      findings:{label:'یافته اصلاحی',fields:common,review:true},
      plans:{label:'پلان',fields:common},
      activities:{label:'فعالیت پلان',fields:common},
      meetings:{label:'جلسه',fields:[text('title','عنوان جلسه',true),date('date','تاریخ',true),ref('unit','اداره مسئول'),long('details','خلاصه')]},
      decisions:{label:'فیصله',fields:common,review:true},
      complaints:{label:'شکایت',fields:common,review:true},
      reports:{label:'گزارش',fields:common,review:true},
      violations:{label:'پرونده ساختمانی',fields:[text('title','عنوان',true),ref('unit','اداره مسئول'),text('location','محل',true),date('date','تاریخ',true),long('details','مشاهده')],review:true},
      users:{label:'کاربر',fields:[text('title','نام',true),text('number','تلفن',false)],create:role==='ADMIN'},
      units:{label:'واحد',fields:[text('title','نام واحد',true)],create:role==='ADMIN'},
      catalog:{label:'فهرست پایه',fields:[text('title','نام قلم',true)],create:role==='ADMIN'}
    };
    return Object.keys(catalog).map(function(kind){
      var cfg=catalog[kind];
      return {kind:kind,label:cfg.label,create:cfg.create!=null?cfg.create:create,attach:!!cfg.attach,review:!!cfg.review,fields:cfg.fields};
    });
  }
  function dash(data){
    var rows=data.records;
    function n(pred){return rows.filter(pred).length;}
    var late=rows.filter(function(row){return row.state==='overdue'||(row.due&&row.due<isoShift(0)&&['done','archived','verified'].indexOf(row.state)<0);});
    var follow=late.concat(rows.filter(function(row){return row.state==='review'||row.state==='waiting'||row.state==='followup';}));
    var seen={};
    follow=follow.filter(function(row){if(seen[row.id])return false;seen[row.id]=1;return true;}).slice(0,12).map(function(row){
      return {id:row.id,kind:row.kind,title:row.title,due:row.due,overdue:row.due&&row.due<isoShift(0),level:row.state==='review'?'warning':'critical',reason:row.state==='review'?'منتظر بررسی آمر':'مهلت یا پیگیری',unit:row.unit};
    });
    return {
      today:kabulLabel(),
      kpis:{
        openTasks:n(function(r){return r.kind==='tasks'&&r.state!=='done';}),
        overdueTasks:n(function(r){return r.kind==='tasks'&&(r.state==='overdue'||(r.due&&r.due<isoShift(0)));}),
        openFindings:n(function(r){return r.kind==='findings'||r.kind==='complaints';}),
        overdueFindings:0,
        lettersNeedingAction:n(function(r){return r.kind==='letters'&&r.state!=='verified'&&r.state!=='archived';}),
        activeProjects:n(function(r){return r.kind==='projects'&&r.state!=='done'&&r.state!=='archived';}),
        fieldVisits:n(function(r){return r.kind==='inspections';}),
        mapPoints:rows.filter(function(r){return r.latitude&&r.longitude;}).length,
        openComplaints:n(function(r){return r.kind==='complaints';}),
        openViolations:n(function(r){return r.kind==='violations';})
      },
      sections:{
        projects:{label:'پروژه‌ها',total:n(function(r){return r.kind==='projects';}),open:n(function(r){return r.kind==='projects'&&r.state!=='done';}),overdue:n(function(r){return r.kind==='projects'&&r.due&&r.due<isoShift(0)&&r.state!=='done';})},
        letters:{label:'مکاتیب',total:n(function(r){return r.kind==='letters';}),open:n(function(r){return r.kind==='letters'&&r.state!=='archived';}),overdue:0},
        field:{label:'بازدید',total:n(function(r){return r.kind==='inspections';}),open:n(function(r){return r.kind==='inspections'&&r.state==='draft';}),overdue:0}
      },
      followUps:follow,
      map:{
        center:{lat:36.7069,lng:67.1109},
        zoom:12,
        points:rows.filter(function(r){return r.latitude&&r.longitude;}).map(function(r){
          return {lat:Number(r.latitude),lng:Number(r.longitude),title:r.title,serial:r.serial,kind:r.kind==='inspections'?'inspections':'projects',id:r.id,location:r.location||'',layer:r.kind==='inspections'?'inspections':'projects'};
        })
      },
      spatial:{totalPoints:rows.filter(function(r){return r.latitude;}).length,alerts:[],visitSuggestions:[{title:'نمونه پیشنهاد بازدید ناحیه ۸',reason:'پیشرفت کمتر از برنامه و مهلت نزدیک',priority:'field',lat:'36.726',lng:'67.128',kind:'projects',id:(rows.find(function(r){return r.serial==='PRJ-1405-014';})||{}).id}]}
    };
  }
  function bootCenter(data){
    var user=userOf(data);
    return {
      user:user,
      today:kabulLabel(),
      webAppUrl:location.origin+'/workflow.html',
      groups:[
        {id:'command',label:'فرمان و سفارش',kinds:['decisions','letters']},
        {id:'documents',label:'اسناد و مکاتیب',kinds:['letters','requests','receipts']},
        {id:'projects',label:'پروژه و بازدید',kinds:['projects','inspections','findings','contracts']},
        {id:'checklists',label:'چک‌لیست ساحوی',kinds:['inspections']},
        {id:'plans',label:'پلان و جلسه',kinds:['plans','meetings','decisions']},
        {id:'service',label:'شکایت و خدمات',kinds:['complaints','violations','tasks']}
      ],
      forms:formsFor(user.role),
      references:{
        units:units(),
        users:people(),
        projects:data.records.filter(function(r){return r.kind==='projects';}).map(function(r){return {id:r.id,name:r.title,serial:r.serial};})
      },
      dashboard:dash(data),
      map:dash(data).map
    };
  }
  function nextSerial(data,prefix){
    data.seq=(data.seq||8)+1;
    return prefix+'-1405-'+String(data.seq).padStart(4,'0');
  }
  function createRecord(data,payload){
    var user=userOf(data);
    if(user.readOnly)throw new Error('مقام رهبری فقط مشاهده می‌کند.');
    var body=payload.data||{};
    var unit=units().find(function(u){return u.id===body.unit;});
    var serial=nextSerial(data,String(payload.kind||'rec').slice(0,3).toUpperCase());
    var row={
      id:'NEW-'+serial,
      kind:payload.kind,
      serial:serial,
      title:body.title||body.name||body.subject||'ثبت تازه',
      name:body.title||'',
      subject:body.title||'',
      number:body.number||'',
      state:payload.intent==='submit'?'review':'draft',
      due:body.due||'',
      date:body.date||isoShift(0),
      unit:unit?unit.name:(body.unit||''),
      unitId:body.unit||'',
      location:body.location||'',
      progress:body.progress||'',
      purpose:body.purpose||'',
      details:body.details||'',
      latitude:body.latitude||'',
      longitude:body.longitude||'',
      rev:1,
      files:[]
    };
    data.records.unshift(row);
    save(data);
    return {row:{id:row.id}};
  }
  function act(data,payload){
    var user=userOf(data);
    var row=find(data,payload.kind,payload.id);
    if(!row)throw new Error('ثبت پیدا نشد.');
    if(String(row.rev)!==String(payload.rev))throw new Error('این ثبت در جای دیگر به‌روز شده. دوسیه را دوباره باز کنید.');
    if(payload.action==='submit'){
      if(user.readOnly)throw new Error('اجازه ارسال ندارید.');
      row.state='review';
    }else if(payload.action==='approve'){
      if(user.role!=='ADMIN')throw new Error('تأیید فقط برای آمر است.');
      row.state='verified';
    }else if(payload.action==='return'){
      if(user.role!=='ADMIN')throw new Error('برگشت فقط برای آمر است.');
      row.state='draft';
      row.details=(row.details?row.details+'\n':'')+'برگشت: '+(payload.note||'');
    }else if(payload.action==='archive'){
      if(user.role!=='ADMIN')throw new Error('آرشیف فقط برای آمر است.');
      row.state='archived';
    }else throw new Error('عمل ناشناخته.');
    row.rev=Number(row.rev||1)+1;
    save(data);
    return {ok:true};
  }
  function bootFlow(data){
    var user=userOf(data);
    var origin=location.origin;
    return {
      ready:true,
      backupHint:'پیش‌نمایش دفتر روی همین دستگاه است. برگه زنده تغییر نمی‌کند.',
      user:user,
      webAppUrl:origin+'/center.html',
      publicEnabled:!!data.publicEnabled,
      types:{directive:{label:'فرمان',prefix:'DIR'},order:{label:'سفارش',prefix:'ORD'},decision:{label:'فیصله',prefix:'DEC'}},
      formTypes:{project:'نظارت از پروژه',building:'کنترول ساختمان',district:'نظارت از ناحیه',employee:'ارزیابی کارمند'},
      units:units(),
      owners:people(),
      projects:data.records.filter(function(r){return r.kind==='projects';}).map(function(r){return {id:r.id,name:r.title};}),
      authorities:data.authorities||[],
      forms:data.forms||[],
      feedback:data.feedback||[],
      lists:{nahias:[{id:'3',name:'ناحیه ۳'},{id:'8',name:'ناحیه ۸'},{id:'12',name:'ناحیه ۱۲'}]}
    };
  }
  function dispatch(name,args){
    var data=load();
    if(name==='unifiedCenterBootstrap'||name==='unifiedCenterDashboardFull'){
      var boot=bootCenter(data);
      return name==='unifiedCenterDashboardFull'?boot.dashboard:boot;
    }
    if(name==='unifiedCenterRecords')return {rows:data.records.filter(function(r){return r.kind===args[0];}).map(listRow)};
    if(name==='unifiedCenterSearch'){
      var q=String(args[0]||'').trim().toLowerCase();
      return {rows:data.records.filter(function(r){return [r.title,r.serial,r.id,r.number,r.unit,r.location].join(' ').toLowerCase().indexOf(q)>=0;}).map(listRow)};
    }
    if(name==='unifiedCenterDossier')return dossier(data,args[0],args[1]);
    if(name==='unifiedCenterCreate')return createRecord(data,args[0]||{});
    if(name==='unifiedCenterAction')return act(data,args[0]||{});
    if(name==='unifiedCenterQr'){
      var row=find(data,args[0],args[1]);
      if(!row)throw new Error('کد QR برای این ثبت موجود نیست.');
      var link=location.origin+'/center.html?open='+encodeURIComponent(row.kind)+'&id='+encodeURIComponent(row.id);
      return {qr:matrix(),serial:row.serial,title:row.title,url:link,fullUrl:link};
    }
    if(name==='unifiedCenterFile')throw new Error('پیوست در پیش‌نمایش ذخیره نمی‌شود.');
    if(name==='unifiedCenterBackfillShortSerials')return {updated:0};
    if(name==='mazarPushDailyDigestToWhatsApp'||name==='mazarShareVisitPlanToWhatsApp')throw new Error('ارسال واتساپ فقط روی وب‌اپ زنده، پس از تنظیم شماره، انجام می‌شود.');
    if(name==='requestMazarStaffAccess')return {ok:true};
    if(name==='unifiedCenterCreateDirectiveBundle'){
      var payload=args[0]||{};
      var parent=createRecord(data,{kind:'letters',intent:'submit',data:{title:payload.subject||payload.number||'فرمان',number:payload.number||'',unit:payload.unit||'U-ME',details:payload.details||''}}).row;
      var orders=(payload.orders||[]).map(function(order,index){
        return createRecord(load(),{kind:'tasks',intent:'',data:{title:order.name||('فقره '+(index+1)),unit:order.unit,due:order.due,details:order.details||''}}).row;
      });
      return {orders:orders,parent:parent};
    }
    if(name==='workflowHubBootstrap')return bootFlow(load());
    if(name==='workflowHubSetupSchema'){data.ready=true;save(data);return {ok:true};}
    if(name==='workflowHubCreateFieldForm'){
      var body=args[0]||{};
      var serial=nextSerial(data,'FRM');
      var form={
        Form_Serial:serial, Form_Category:body.category||'project', Target_Entity:body.target||'',
        Responsible_Unit:body.unit||'', Location:body.location||'', Scheduled_Date:body.scheduledDate||'',
        Purpose:body.purpose||'', Status:'چاپ شده', Assigned_To:body.assignedTo||'EXP', Created_By:userOf(data).id,
        QR_Target:location.origin+'/workflow.html?checklist='+encodeURIComponent(serial)
      };
      data.forms=data.forms||[];
      data.forms.unshift(form);
      save(data);
      return {serial:serial,targetUrl:form.QR_Target,qr:matrix(),questions:questions()};
    }
    if(name==='workflowHubChecklistDossier'){
      var serialNo=args[0];
      var form=(load().forms||[]).find(function(item){return item.Form_Serial===serialNo;});
      if(!form)throw new Error('فورم پیدا نشد.');
      var who=userOf(load());
      return {form:form,questions:questions(),qr:matrix(),canComplete:!who.readOnly&&form.Status==='چاپ شده'};
    }
    if(name==='workflowHubSubmitFieldForm'){
      var pack=args[0]||{};
      var current=load();
      var target=(current.forms||[]).find(function(item){return item.Form_Serial===pack.serial;});
      if(!target)throw new Error('فورم پیدا نشد.');
      target.Status='ارسال برای بررسی';
      save(current);
      return {ok:true};
    }
    if(name==='workflowHubCancelPreparedFieldForm'){
      var store=load();
      var hit=(store.forms||[]).find(function(item){return item.Form_Serial===args[0];});
      if(hit)hit.Status='لغو شده';
      save(store);
      return {ok:true};
    }
    if(name==='workflowHubAuthorityDossier'){
      var auth=(load().authorities||[]).find(function(item){return item.Authority_ID===args[0];});
      if(!auth)throw new Error('مرجع پیدا نشد.');
      return {authority:auth,canUpdate:userOf(load()).manager,instructions:[{Clause_No:'۱',Subject:auth.Subject,Responsible_Unit:auth.Responsible_Unit,Deadline:isoShift(7),Status:auth.Status,Reply_Reference:'',Missing_Documents:'',Corrective_Action:'',Evidence_Note:'',Manager_Closure_Note:''}]};
    }
    if(name==='workflowHubUpdateAuthorityInstruction')return {ok:true};
    if(name==='workflowHubCreateAuthorityBundle'){
      var made=load();
      var spec=args[0]||{};
      made.authorities=made.authorities||[];
      made.authorities.unshift({Authority_ID:nextSerial(made,'ATH'),Source_Type:spec.type||'decision',Official_Number:spec.number||'',Subject:spec.subject||'مرجع تازه',Responsible_Unit:spec.unit||'',Status:'ثبت شد',Details:spec.details||''});
      save(made);
      return {ok:true};
    }
    if(name==='workflowHubCreateCapa')return {ok:true};
    if(name==='workflowHubPublicPoster')return {qr:matrix(),nahia:String(args[0]||''),enabled:!!load().publicEnabled};
    if(name==='workflowHubSetPublicPortalEnabled'){
      var flip=load();
      flip.publicEnabled=!!args[0];
      save(flip);
      return {enabled:flip.publicEnabled};
    }
    throw new Error('این عمل در پیش‌نمایش دفتر فعال نیست: '+name);
  }

  var pending={ok:function(){},fail:function(){}};
  var run=new Proxy({},{
    get:function(_t,prop){
      if(prop==='withSuccessHandler')return function(fn){pending.ok=fn||function(){};return run;};
      if(prop==='withFailureHandler')return function(fn){pending.fail=fn||function(){};return run;};
      return function(){
        var ok=pending.ok, fail=pending.fail, args=[].slice.call(arguments);
        pending={ok:function(){},fail:function(){}};
        Promise.resolve().then(function(){
          try{ok(dispatch(String(prop),args));}
          catch(err){fail({message:err&&err.message||String(err)});}
        });
      };
    }
  });
  window.google={script:{run:run,url:{getLocation:function(cb){cb({parameter:Object.fromEntries(new URLSearchParams(location.search))});}}}};

  function banner(){
    var bar=document.createElement('div');
    bar.className='notice info';
    bar.style.margin='10px 16px 0';
    bar.appendChild(document.createTextNode('پیش‌نمایش دفتر روی همین دستگاه است. برگه زنده گوگل و پروژه اسکریپت عوض نشده‌اند. '));
    [['ADMIN','نگاه آمر'],['USER','نگاه کارشناس'],['MAYOR','نگاه رهبری']].forEach(function(pair){
      var b=document.createElement('button');
      b.type='button';
      b.textContent=pair[1];
      b.style.marginInlineStart='6px';
      b.addEventListener('click',function(){
        var data=load();
        data.role=pair[0];
        save(data);
        location.reload();
      });
      bar.appendChild(b);
    });
    document.body.insertBefore(bar, document.body.firstChild);
  }
  if(document.body)banner();else document.addEventListener('DOMContentLoaded',banner);
})();
