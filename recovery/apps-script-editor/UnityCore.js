/** UNITY NEXT. Only unityRpc and the manager-only diagnostic are public.
 * Original registers remain authoritative. Workflow revisions are signed events
 * in System_Audit_Log, never replacements for official source rows or QR data.
 */
const UN_KINDS_ = ['projects','tasks','inspections','findings','letters','complaints','violations'];
const UN_OPS_ = ['assign','start','submit','review','return','approve','reject','follow','finish'];
const UN_AUDIT_ = ['Audit_ID','Timestamp','Actor','Action','Record_Type','Record_ID','Details_JSON'];
const UN_FILES_ = ['id','kind','record','name','mime','size','driveId','at','by'];
const UN_TAG_ = 'unity.v1.';
const UN_CLOSE_ = ['verified','archived','cancelled','canceled','closed','done','completed','deleted','rejected'];
function unCheck_(ok,code){if(!ok)throw Object.assign(new Error('UNITY_'+code),{unity:code});}
function unTxt_(x){return String(x==null?'':x).trim();}
function unFlag_(x){return /^(yes|true|1)$/i.test(unTxt_(x));}
function unDemo_(id){return /demo|(?:^|[-_])(?:sample|preview|smoke|test)(?:[-_]|$)/i.test(String(id));}
function unDate_(s){if(!/^\d{4}-\d\d-\d\d$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===s;}
function unHex_(bytes){return bytes.map(n=>('0'+(n&255).toString(16)).slice(-2)).join('');}
function unSha_(x){return unHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,x));}
function unMac_(s,k){return unHex_(Utilities.computeHmacSha256Signature(s,k,Utilities.Charset.UTF_8));}
function unKey_(kind,id){return kind+'|'+id;}
function unSet_(a){return [...new Set(a.filter(Boolean))];}
function unMap_(rows,key){
  const m=new Map();
  rows.forEach(x=>{const id=unTxt_(x[key]);unCheck_(id&&!m.has(id),'SCHEMA');m.set(id,x);});return m;
}
function unRead_(book,name,required,exact){
  const sh=book.getSheetByName(name);unCheck_(sh,'SCHEMA');
  const all=sh.getDataRange().getDisplayValues(),head=all.shift()||[];
  unCheck_(required.every(x=>head.includes(x)&&head.indexOf(x)===head.lastIndexOf(x))&&
    (!exact||JSON.stringify(head)===JSON.stringify(required)),'SCHEMA');
  return all.filter(r=>r.some(Boolean)).map(r=>Object.fromEntries(head.map((h,i)=>[h,r[i]||''])));
}
function unIdentity_(ctx){
  // The verified staff email is assigned ONLY inside mazarVerifiedStaffCall
  // after its existing session validation. Never accept an email in a request.
  const oauth=typeof mzVerifiedStaffEmail_==='string'?mzVerifiedStaffEmail_:'';
  const email=unTxt_(oauth||Session.getActiveUser().getEmail()).toLowerCase();
  const matches=ctx.db.users.filter(u=>unTxt_(u.email).toLowerCase()===email);
  unCheck_(email&&matches.length===1&&matches[0].id===ctx.user.id&&matches[0].role===ctx.user.role&&
    matches[0].active==='yes'&&ctx.user.active==='yes'&&['admin','expert','department','leadership'].includes(ctx.user.role),'ACCESS');
  unCheck_(!oauth||['expert','department'].includes(ctx.user.role),'ACCESS');
  return matches[0];
}
function unAdmin_(u){return u.role==='admin'&&u.active==='yes'&&isManager_(u);}
function unExpiry_(due,today,done){
  if(done)return 'closed';
  if(!unDate_(due))return 'undated';
  return due<today?'overdue':due===today?'today':'scheduled';
}
function unDistrict_(v){
  let t=unTxt_(v).replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15));
  const m=/^(?:MZ-NAHIA-|U08-|N)(0?[1-9]|1[0-2])$/i.exec(t);
  return m?'N'+m[1].padStart(2,'0'):'';
}
function unContext_(){
  const ctx=workflowHubContext_();ctx.user=unIdentity_(ctx);
  for(const kind of [...UN_KINDS_,'files','users','units'])unCheck_(Array.isArray(ctx.db[kind]),'SCHEMA');
  ctx.book=SpreadsheetApp.openById(ctx.config.book);
  ctx.today=Utilities.formatDate(new Date(),'Asia/Kabul','yyyy-MM-dd');
  ctx.at=new Date().toISOString();ctx.admin=unAdmin_(ctx.user);
  ctx.staff=ctx.db.users.filter(u=>u.active==='yes');
  ctx.accounts=unMap_(ctx.staff,'id');
  ctx.props=PropertiesService.getScriptProperties();
  ctx.prefix='un1.'+unSha_(ctx.config.book).slice(0,16)+'.';
  return unJournal_(ctx);
}
function unJournal_(ctx){
  ctx.secret=ctx.props.getProperty(ctx.prefix+'key');
  ctx.anchor=ctx.props.getProperty(ctx.prefix+'anchor');
  ctx.events=[];ctx.requests=new Map();ctx.byRecord=new Map();ctx.preferences=new Map();ctx.head='ROOT';
  const journal=unRead_(ctx.book,'System_Audit_Log',UN_AUDIT_,true);
  let anchored=!ctx.anchor;
  journal.filter(r=>r.Action.startsWith(UN_TAG_)||r.Audit_ID.startsWith('UN1-')).forEach(r=>{
    unCheck_(ctx.secret,'AUDIT');
    let v;try{v=JSON.parse(r.Details_JSON);}catch(_){unCheck_(false,'AUDIT');}
    const e=v.event;
    unCheck_(e&&e.prev===ctx.head&&e.seq===ctx.events.length+1&&r.Audit_ID===e.id&&r.Timestamp===e.at&&
      r.Actor===e.by&&r.Record_Type===e.kind&&r.Record_ID===e.record&&r.Action===UN_TAG_+e.op&&
      unMac_(JSON.stringify(e),ctx.secret)===v.mac,'AUDIT');
    ctx.head=v.mac;if(ctx.anchor===ctx.head)anchored=true;
    const key=unKey_(e.kind,e.record),list=ctx.byRecord.get(key)||[];
    list.push(e);ctx.byRecord.set(key,list);ctx.events.push(e);
    unCheck_(!ctx.requests.has(e.request),'AUDIT');ctx.requests.set(e.request,e);
    if(e.op==='preferences')ctx.preferences.set(e.by,e.prefs);
  });
  unCheck_(anchored&&(!ctx.anchor||ctx.secret),'AUDIT');
  return ctx;
}
function unPrefs_(x){
  unCheck_(x&&['fa','ps','en'].includes(x.lang)&&['regular','compact'].includes(x.density)&&
    ['home','districts','kpi','daily','profile'].includes(x.start),'INVALID');
  return {lang:x.lang,density:x.density,start:x.start};
}
function unCan_(ctx,u,k,r){
  return !!u&&u.active==='yes'&&!unDemo_(r.id)&&r.state!=='deleted'&&readable_(ctx.db,u,k,r);
}
function unAllowed_(u,last,terminal){
  if(!u||terminal||u.active!=='yes')return [];
  const admin=unAdmin_(u);
  if(!last)return admin?['assign']:[];
  if(admin&&last.phase==='reviewed'&&u.id!==last.reviewer&&u.id!==last.owner)return ['approve','reject'];
  if(admin&&last.phase==='followed')return ['finish'];
  if(admin&&['assigned','executing','rework'].includes(last.phase))return ['assign'];
  if(u.role!=='expert')return [];
  if(u.id===last.owner&&last.phase==='approved')return ['follow'];
  if(u.id===last.owner&&['assigned','rework'].includes(last.phase))return ['start'];
  if(u.id===last.owner&&last.phase==='executing')return ['submit'];
  if(u.id===last.reviewer&&u.id!==last.owner&&last.phase==='submitted')return ['review','return'];
  return [];
}
function unRecords_(ctx){
  const m=new Map();
  for(const k of UN_KINDS_){
    const table=unMap_(ctx.db[k],'id');
    for(const [id,r] of table){
      if(!unCan_(ctx,ctx.user,k,r))continue;
      const ref=unKey_(k,id),log=ctx.byRecord.get(ref)||[],last=log[log.length-1]||null;
      const rev=unTxt_(r.rev),terminal=UN_CLOSE_.includes(r.state)||r.state==='draft';
      const changed=!!last&&last.sourceRev!==rev;
      const phase=changed?'changed':last?.phase||'unassigned';
      const due=last?.due||r.extended||r.due||'';
      const allowed=unAllowed_(ctx.user,last,terminal||changed);
      if(changed&&ctx.admin&&!terminal)allowed.push('assign');
      const out={k,id,rev,version:log.length,phase,due,allowed,mayEdit:canEditRecord_(ctx.db,ctx.user,k,r),
        sla:unExpiry_(due,ctx.today,UN_CLOSE_.includes(r.state)||phase==='finished'),
        state:r.state,title:unTxt_(r.name||r.subject||id).slice(0,320),serial:unTxt_(r.serial||id),
        units:[],districts:[],keys:[],evaluations:[],related:[],layers:[],evidence:[],
        unit:unTxt_(r.unit),owner:last?.owner||'',reviewer:last?.reviewer||''};
      m.set(ref,{out,r,log,last,terminal});
    }
  }
  return m;
}
function unGeo_(g){
  if(!g||!['Point','LineString','Polygon'].includes(g.type))return null;
  let n=0;
  const point=p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90&&++n<=2500;
  const line=p=>Array.isArray(p)&&p.length>=2&&p.every(point);
  const c=g.coordinates;
  if(g.type==='Point'?point(c):g.type==='LineString'?line(c):Array.isArray(c)&&c.length&&c.every(r=>line(r)&&r.length>=4&&r[0][0]===r[r.length-1][0]&&r[0][1]===r[r.length-1][1]))return {type:g.type,coordinates:c};
  return null;
}
function unGraph_(ctx,records){
  const read=(s,a)=>unRead_(ctx.book,s,a.split(' '),false);
  const org=read('MZ_Org_Units','Org_ID Parent_ID Unit_Type Name_Dari Name_English Nahia_ID Active Canonical_Unit_ID').filter(x=>unFlag_(x.Active));
  const ind=read('MZ_Org_Indicators','Indicator_ID Target_Type Name_Dari Name_English Description Weight_Pct Active Approval_Status').filter(x=>unFlag_(x.Active));
  const links=read('MZ_Org_Responsibility_Links','Record_ID Org_ID KPI Evaluation_ID Letter_ID Project_ID Inspection_ID Finding_ID Followup_ID Status');
  const evals=read('MZ_Org_Evaluations','Evaluation_ID Org_ID Status Evaluation_Type Title');
  const scores=read('MZ_Org_Evaluation_Scores','Evaluation_ID Indicator_ID');
  const gis=read('MZ_GIS_Features','Feature_ID Geometry_JSON Related_Kind Related_ID Nahia_ID State');
  const units=ctx.db.units.filter(u=>u.active!=='no'&&u.state!=='deleted');
  const canonical=unMap_(units,'id'),byOrg=unMap_(org,'Org_ID'),byKpi=unMap_(ind,'Indicator_ID');
  const byEval=unMap_(evals,'Evaluation_ID'),alias=new Map(),zones=new Map();
  const conflicts=[],unknown=new Set(),titleLinks=new Map();
  const rawMapping=ctx.props.getProperty('UNITY_REVIEWED_LINKS_V1');
  let mapping={};
  if(rawMapping){try{mapping=JSON.parse(rawMapping);}catch(_){unCheck_(false,'LINK');}}
  unCheck_(mapping&&typeof mapping==='object'&&!Array.isArray(mapping),'LINK');
  const confirmed=new Map(Object.entries(mapping.units||{}));
  const linkKeys=new Map(Object.entries(mapping.responsibilities||{}));
  for(const [id,orgId] of confirmed){
    unCheck_(canonical.has(id)&&byOrg.has(orgId)&&!unDistrict_(id)&&byOrg.get(orgId).Unit_Type!=='district','LINK');
  }
  for(const [id,keys] of linkKeys){
    unCheck_(links.some(x=>x.Record_ID===id)&&Array.isArray(keys)&&keys.length&&keys.every(k=>byKpi.has(k)),'LINK');
  }
  const offices=org.map(x=>{
    const z=x.Unit_Type==='district'?unDistrict_(x.Org_ID):'';
    if(z){unCheck_(!zones.has(z),'SCHEMA');zones.set(z,x.Org_ID);}
    const key=x.Canonical_Unit_ID||(z?'U08-'+z.slice(1):x.Org_ID);
    if(canonical.has(key)&&(!z||unDistrict_(key)===z)&&!alias.has(key))alias.set(key,x.Org_ID);
    else if(x.Canonical_Unit_ID)conflicts.push(x.Org_ID);
    return {id:x.Org_ID,parent:x.Parent_ID,fa:x.Name_Dari,en:x.Name_English,type:x.Unit_Type,z};
  });
  for(const [id,orgId] of confirmed){unCheck_(!alias.has(id)||alias.get(id)===orgId,'LINK');alias.set(id,orgId);}
  // An exact unique title is only a browsing aid. Never authorize or preselect assignments by title.
  for(const u of units){
    if(!u.name||alias.has(u.id)||units.filter(v=>v.name===u.name).length!==1)continue;
    const matches=org.filter(x=>x.Name_Dari===u.name&&!x.Canonical_Unit_ID&&x.Unit_Type!=='district');
    if(matches.length===1&&!Array.from(alias.values()).includes(matches[0].Org_ID))titleLinks.set(u.id,matches[0].Org_ID);
  }
  const indicators=ind.map(i=>({id:i.Indicator_ID,type:i.Target_Type,fa:i.Name_Dari,en:i.Name_English,
    weight:/^\d+(\.\d+)?$/.test(i.Weight_Pct)?Number(i.Weight_Pct):null,status:i.Approval_Status,description:i.Description}));
  const add=(a,v)=>{if(v&&!a.includes(v))a.push(v);};
  const area=(o,v)=>{
    const id=unTxt_(v),z=unDistrict_(id);
    if(z&&zones.has(z)){add(o.districts,z);add(o.units,zones.get(z));}
    if(alias.has(id))add(o.units,alias.get(id));
    if(byOrg.has(id))add(o.units,id);
  };
  const attach=(o,e)=>{
    if(!byEval.has(e))return;
    add(o.evaluations,e);area(o,byEval.get(e).Org_ID);
    for(const sc of scores)if(sc.Evaluation_ID===e&&byKpi.has(sc.Indicator_ID))add(o.keys,sc.Indicator_ID);
  };
  for(const {r,out:o,last} of records.values()){
    for(const v of [r.unit,r.district,r.nahiaId,r.districtId,...(Array.isArray(r.districts)?r.districts:[]),...(o.k==='projects'?projectDistrictIds_(r):[])])area(o,v);
    if(o.k==='letters'&&o.unit==='ALL-DISTRICTS')zones.forEach((id,z)=>area(o,z));
    else if(o.unit&&!alias.has(o.unit)&&!byOrg.has(o.unit)){
      unknown.add(o.unit);
      if(titleLinks.has(o.unit))o.titleLink=titleLinks.get(o.unit);
    }
    if(o.unit)add(o.units,o.unit);
    if(last?.org&&byOrg.has(last.org))area(o,last.org);
    if(last?.kpi&&byKpi.has(last.kpi))add(o.keys,last.kpi);
    const corr=r.snapshot?.orgCorrection||{};
    if(byKpi.has(corr.indicatorId||corr.indicator))add(o.keys,corr.indicatorId||corr.indicator);
    attach(o,corr.evaluationId||corr.evaluation);
    const lat=r.latitude??r.snapshot?.metrics?.latitude??r.snapshot?.latitude,lng=r.longitude??r.snapshot?.metrics?.longitude??r.snapshot?.longitude;
    if(unTxt_(lat)&&unTxt_(lng)){
      const g=unGeo_({type:'Point',coordinates:[Number(lng),Number(lat)]});if(g)o.layers.push(g);
    }
    for(const [kind,id] of [['projects',o.k==='findings'?projectOf_(ctx.db,o.k,r):r.project],['inspections',r.inspection],[r.sourceKind,r.sourceId]]){
      const other=records.get(unKey_(kind,id));
      if(other&&other.out!==o){add(o.related,unKey_(kind,id));add(other.out.related,unKey_(o.k,o.id));}
    }
  }
  let unresolvedKpi=0,orphanGeo=0;
  for(const link of links){
    if(/^(deleted|inactive|cancelled)$/i.test(link.Status))continue;
    if(link.KPI&&!byKpi.has(link.KPI)&&!linkKeys.has(link.Record_ID))unresolvedKpi++;
    for(const [field,k] of Object.entries({Project_ID:'projects',Inspection_ID:'inspections',Finding_ID:'findings',Letter_ID:'letters',Followup_ID:'tasks'})){
      const item=records.get(unKey_(k,link[field]));if(!item)continue;
      const o=item.out;if(byOrg.has(link.Org_ID))area(o,link.Org_ID);
      if(byKpi.has(link.KPI))add(o.keys,link.KPI);else for(const id of linkKeys.get(link.Record_ID)||[])add(o.keys,id);
      attach(o,link.Evaluation_ID);
    }
  }
  for(const f of gis){
    if(!/^verified$/i.test(f.State))continue;
    const o=records.get(unKey_(f.Related_Kind,f.Related_ID))?.out;
    let g;try{g=unGeo_(JSON.parse(f.Geometry_JSON));}catch(_){}
    if(!o||!g){orphanGeo++;continue;}
    area(o,f.Nahia_ID);o.layers.push(g);
  }
  // Each child inherits explicit location only from a readable parent. No spatial guessing.
  for(let depth=0;depth<records.size;depth++){
    let changed=false;
    for(const {r,out:o} of records.values()){
      for(const [k,id] of [['projects',o.k==='findings'?projectOf_(ctx.db,o.k,r):r.project],['inspections',r.inspection],[r.sourceKind,r.sourceId]]){
        const p=records.get(unKey_(k,id))?.out;
        if(p&&!o.districts.length&&p.districts.length){p.districts.forEach(z=>area(o,z));changed=true;}
      }
    }
    if(!changed)break;
  }
  for(const f of ctx.db.files){
    const o=records.get(unKey_(f.kind,f.record))?.out;
    if(o&&f.driveId)o.evidence.push({id:f.id,name:unTxt_(f.name).slice(0,150),size:Number(f.size)||0});
  }
  const relatedEval=new Set([...records.values()].flatMap(x=>x.out.evaluations));
  const evaluations=evals.filter(e=>ctx.admin||relatedEval.has(e.Evaluation_ID)).map(e=>({
    id:e.Evaluation_ID,org:e.Org_ID,title:e.Title,state:e.Status,
    keys:unSet_(scores.filter(s=>s.Evaluation_ID===e.Evaluation_ID&&byKpi.has(s.Indicator_ID)).map(s=>s.Indicator_ID))
  }));
  return {offices,indicators,evaluations,operational:units.map(u=>({id:u.id,fa:u.name,org:alias.get(u.id)||''})),
    quality:{explicit:org.filter(x=>!!x.Canonical_Unit_ID).length,unmapped:unknown.size,titleMatches:[...unknown].filter(k=>titleLinks.has(k)).length,conflicts:conflicts.length,unresolvedKpi,orphanGeo,districts:zones.size}};
}


function unMirror_(ctx,event,mac){
  // Ledger is canonical if a property write is interrupted after Sheets commits.
  const p={};p[ctx.prefix+'anchor']=mac;
  if(event.op==='preferences')p[ctx.prefix+'prefs.'+unSha_(event.by)]=JSON.stringify(event.prefs);
  ctx.props.setProperties(p,false);
}
function unCommit_(ctx,e,requests){
  if(!ctx.secret){
    unCheck_(!ctx.events.length&&!ctx.anchor,'AUDIT');
    ctx.secret=Utilities.getUuid()+Utilities.getUuid();
    ctx.props.setProperty(ctx.prefix+'key',ctx.secret);
  }
  e.id='UN1-'+Utilities.getUuid();e.by=ctx.user.id;e.at=ctx.at;
  e.seq=ctx.events.length+1;e.prev=ctx.head;
  const mac=unMac_(JSON.stringify(e),ctx.secret);
  const signed={Audit_ID:e.id,Timestamp:e.at,Actor:e.by,Action:UN_TAG_+e.op,Record_Type:e.kind,Record_ID:e.record,Details_JSON:JSON.stringify({event:e,mac})};
  workflowHubSheetWrite_(requests,ctx.book.getSheetByName('System_Audit_Log'),UN_AUDIT_,[signed]);
  try{Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);}
  catch(_){unCheck_(false,'UNCERTAIN');}
  // A failed response may follow a successful batch. The same request ID is safe to retry.
  try{unMirror_(ctx,e,mac);}catch(_){unCheck_(false,'UNCERTAIN');}
  return {committed:true,event:e.id,phase:e.phase||'',prefs:e.prefs||null};
}
function unExisting_(ctx,item,id){
  const fs=ctx.db.files.filter(f=>f.id===id&&f.kind===item.out.k&&f.record===item.out.id&&f.driveId);
  unCheck_(fs.length===1,'EVIDENCE');
  let f;try{f=DriveApp.getFileById(fs[0].driveId);unCheck_(!f.isTrashed()&&f.getSize()<=10000000,'EVIDENCE');
    return {id,digest:unSha_(f.getBlob().getBytes())};}catch(_){unCheck_(false,'EVIDENCE');}
}
function unUpload_(ctx,item,data,requests,request){
  unCheck_(data&&['application/pdf','image/jpeg','image/png'].includes(data.mime)&&typeof data.base64==='string'&&
    data.base64.length<=4000000&&/^[a-zA-Z0-9+/]+=*$/.test(data.base64),'EVIDENCE');
  const bytes=Utilities.base64Decode(data.base64);
  const signature={'application/pdf':'255044462d','image/jpeg':'ffd8ff','image/png':'89504e470d0a1a0a'}[data.mime];
  unCheck_(bytes.length>16&&bytes.length<=3000000&&unHex_(bytes.slice(0,8)).startsWith(signature),'EVIDENCE');
  const digest=unSha_(bytes),id='UNF-'+unSha_(request+digest).slice(0,32);
  const fileName=id+({'application/pdf':'.pdf','image/jpeg':'.jpg','image/png':'.png'}[data.mime]);
  const folder=DriveApp.getFolderById(ctx.config.evidence);
  unCheck_(folder&&!folder.isTrashed()&&folder.getSharingAccess()===DriveApp.Access.PRIVATE,'FOLDER');
  const entries=folder.getFilesByName(fileName);
  // Recover a private staged file from an interrupted batch. Never delete a file on an ambiguous timeout.
  const file=entries.hasNext()?entries.next():folder.createFile(Utilities.newBlob(bytes,data.mime,fileName));
  unCheck_(!entries.hasNext()&&!file.isTrashed()&&file.getSharingAccess()===DriveApp.Access.PRIVATE&&
    file.getSize()===bytes.length&&unSha_(file.getBlob().getBytes())===digest,'EVIDENCE');
  const row={id,kind:item.out.k,record:item.out.id,name:fileName,mime:data.mime,size:bytes.length,driveId:file.getId(),at:ctx.at,by:ctx.user.id};
  workflowHubSheetWrite_(requests,ctx.book.getSheetByName('files'),UN_FILES_,[row]);
  return {id,digest};
}
function unAction_(ctx,q){
  unCheck_(UN_OPS_.includes(q.op)||q.op==='preferences','INVALID');
  unCheck_(typeof q.request==='string'&&/^[A-Za-z0-9_-]{24,90}$/.test(q.request),'INVALID');
  const request=unSha_(ctx.user.id+'|'+q.request),fingerprint=unSha_(JSON.stringify(q));
  const prior=ctx.requests.get(request);
  if(prior){
    unCheck_(prior.by===ctx.user.id&&prior.fingerprint===fingerprint,'CONFLICT');
    // Reconcile a delayed mirror without moving a later head or preference backwards.
    unMirror_(ctx,{...prior,prefs:ctx.preferences.get(ctx.user.id)},ctx.head);
    return {committed:true,event:prior.id,replayed:true,phase:prior.phase||'',prefs:prior.prefs||null};
  }
  const req=[],e={op:q.op,request,fingerprint};
  if(q.op==='preferences'){
    const prev=ctx.preferences.get(ctx.user.id)||null;
    unCheck_(q.prefRev===unSha_(JSON.stringify(prev)),'CONFLICT');
    return unCommit_(ctx,{...e,kind:'profile',record:ctx.user.id,prefs:unPrefs_(q.prefs)},req);
  }
  unCheck_(UN_KINDS_.includes(q.kind)&&typeof q.id==='string'&&!unDemo_(q.id),'ACCESS');
  const records=unRecords_(ctx),item=records.get(unKey_(q.kind,q.id));
  unCheck_(item,'ACCESS');
  const {out:o,last,r}=item;
  unCheck_(o.rev&&o.rev===q.rev&&Number.isInteger(q.version)&&q.version===o.version,'CONFLICT');
  unCheck_(o.allowed.includes(q.op),'ACCESS');
  const note=unTxt_(q.note);unCheck_(note.length>0&&note.length<=1600,'NOTE');
  const next={assign:'assigned',start:'executing',submit:'submitted',review:'reviewed',return:'rework',reject:'rework',approve:'approved',follow:'followed',finish:'finished'}[q.op];
  Object.assign(e,{kind:q.kind,record:q.id,sourceRev:o.rev,version:q.version+1,note,
    phase:next,owner:last?.owner||'',reviewer:last?.reviewer||'',org:last?.org||'',kpi:last?.kpi||'',due:last?.due||'',proof:last?.proof||null});
  if(q.op==='assign'){
    const graph=unGraph_(ctx,records);
    unCheck_(unDate_(q.due)&&q.due>=ctx.today,'DATE');
    unCheck_(q.owner!==q.reviewer&&[q.owner,q.reviewer].every(id=>{
      const u=ctx.accounts.get(id);return u&&u.role==='expert'&&unCan_(ctx,u,q.kind,r);
    }),'ASSIGNEE');
    const org=graph.offices.find(x=>x.id===q.org);
    unCheck_(org&&(!org.z||!o.districts.length||o.districts.includes(org.z)),'LINK');
    unCheck_(!q.kpi||graph.indicators.some(i=>i.id===q.kpi&&(i.type!=='district'||org.z)),'LINK');
    Object.assign(e,{owner:q.owner,reviewer:q.reviewer,due:q.due,org:q.org,kpi:q.kpi||'',proof:null});
  }
  if(q.op==='submit'||q.op==='follow'){
    unCheck_(!!q.upload!==!!q.file,'EVIDENCE');
    if(q.upload)unCheck_(JSON.stringify(ctx.book.getSheetByName('files').getRange(1,1,1,UN_FILES_.length).getDisplayValues()[0])===JSON.stringify(UN_FILES_),'SCHEMA');
    e.proof=q.upload?unUpload_(ctx,item,q.upload,req,request):unExisting_(ctx,item,q.file);
  }
  if(['review','approve','finish'].includes(q.op)){
    unCheck_(e.proof&&unExisting_(ctx,item,e.proof.id).digest===e.proof.digest,'EVIDENCE');
  }
  if(['return','reject','start'].includes(q.op))e.proof=null;
  return unCommit_(ctx,e,req);
}
function unFetch_(ctx,q){
  if(q.op==='authority')return unAuthority_(ctx);
  const records=unRecords_(ctx);
  if(q.op==='history'||q.op==='file'){
    const item=records.get(unKey_(q.kind,q.id));
    unCheck_(item,'ACCESS');
    if(q.op==='file'){
      const f=ctx.db.files.find(x=>x.kind===q.kind&&x.record===q.id&&x.id===q.file&&x.driveId);
      unCheck_(f&&['application/pdf','image/jpeg','image/png'].includes(f.mime),'EVIDENCE');
      const file=DriveApp.getFileById(f.driveId);unCheck_(!file.isTrashed()&&file.getSize()<=3000000,'EVIDENCE');
      const bytes=file.getBlob().getBytes();
      const proof=item.log.slice().reverse().find(x=>x.proof?.id===f.id)?.proof;
      unCheck_(!proof||unSha_(bytes)===proof.digest,'EVIDENCE');
      return {base64:Utilities.base64Encode(bytes),mime:f.mime};
    }
    return {history:item.log.map(e=>({at:e.at,op:e.op,actor:ctx.accounts.get(e.by)?.name||e.by,note:e.note,proof:e.proof?.id||'',phase:e.phase,owner:e.owner,reviewer:e.reviewer,org:e.org,kpi:e.kpi,due:e.due,version:e.version,sourceRev:e.sourceRev})),
      candidates:ctx.admin?ctx.staff.filter(u=>u.role==='expert'&&unCan_(ctx,u,q.kind,item.r)).map(u=>({id:u.id,name:u.name})):[]};
  }
  unCheck_(q.op==='load','INVALID');
  const g=unGraph_(ctx,records);
  const registered=ctx.admin?ctx.staff.reduce((a,u)=>{a[u.role]=(a[u.role]||0)+1;return a;},{}):null;
  const latest=ctx.preferences.get(ctx.user.id)||null;
  const stored=ctx.props.getProperty(ctx.prefix+'prefs.'+unSha_(ctx.user.id));
  const prefs=stored&&stored===JSON.stringify(latest)?JSON.parse(stored):latest;
  const result={...g,at:ctx.at,today:ctx.today,roles:registered,admin:ctx.admin,account:{id:ctx.user.id,name:ctx.user.name,email:ctx.user.email,role:ctx.user.role,unit:ctx.user.unit||''},
    records:[...records.values()].map(x=>x.out),prefs,prefRev:unSha_(JSON.stringify(latest))};
  if(internal_(ctx.user))result.executive=unityExecutive_(ctx);
  if(ctx.admin){
    const pending=ctx.events.filter(e=>e.op==='observations').flatMap(e=>e.items)
      .filter(i=>!ctx.byRecord.has(unKey_('observation',i.key)));
    result.alerts={pending:pending.length,gaps:pending.filter(i=>i.priceGap||i.progressGap||!i.matched).length,
      failures:unityJobs_(ctx).filter(j=>j.enabled&&j.error).length};
  }
  if(ctx.user.role==='leadership')result.approved=unityVisible_(ctx,'reports').map(r=>({id:r.id,title:r.name,from:r.from,to:r.to}));
  if(internal_(ctx.user))result.districtBoard=unityDistrictData_(ctx,records);
  if(!ctx.admin)delete result.quality;
  unCheck_(JSON.stringify(result).length<4800000,'SIZE');
  return result;
}
function unRun_(q){
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(12000))return {ok:false,code:'BUSY'};
  try{
    const ctx=unContext_();
    const value=q.op==='diagnose'?unDiagnostics_(ctx):q.op==='language'?{lang:ctx.preferences.get(ctx.user.id)?.lang||'fa'}:
      ['load','file','history','authority'].includes(q.op)?unFetch_(ctx,q):unAction_(ctx,q);
    return {ok:true,value};
  }catch(e){
    return {ok:false,code:e.unity||(['access','auth','session'].includes(e.code)?'ACCESS':'SERVICE')};
  }finally{lock.releaseLock();}
}
function unityRpc(request){
  if(!request||typeof request!=='object'||Array.isArray(request)||typeof request.op!=='string'||
     !['load','history','file','preferences','language','authority',...UN_OPS_].includes(request.op)||JSON.stringify(request).length>4010000)return {ok:false,code:'INVALID'};
  return unRun_(request);
}
function runPreLaunchDiagnostics(){
  const result=unRun_({op:'diagnose'});
  if(!result.ok)throw Error('UNITY_'+result.code);
  console.log(JSON.stringify(result.value));
  return result.value;
}
function unDiagnostics_(ctx){
  unCheck_(ctx.admin,'ACCESS');
  const graph=unFetch_(ctx,{op:'load'}),tests=[];
  function check(id,pass,detail){tests.push({id,pass:!!pass,detail:detail??null});}
  check('registers',UN_KINDS_.every(k=>ctx.book.getSheetByName(k)&&Array.isArray(ctx.db[k])),UN_KINDS_.length);
  check('register schema',UN_KINDS_.every(k=>{const h=ctx.book.getSheetByName(k).getRange(1,1,1,3).getDisplayValues()[0];return h.join('|')==='id|state|rev'}));
  check('roles',graph.roles.admin===1&&graph.roles.expert>=2&&ctx.staff.every(u=>u.email)&&
    new Set(ctx.staff.map(u=>unTxt_(u.email).toLowerCase())).size===ctx.staff.length);
  const experts=ctx.staff.filter(u=>u.role==='expert'),a=experts[0],b=experts[1],admin=ctx.user;
  const state={owner:a?.id,reviewer:b?.id,phase:'submitted'};
  check('separation',a&&b&&unAllowed_(a,state,false).length===0&&unAllowed_(b,state,false).includes('review')&&
    unAllowed_(admin,state,false).length===0&&unAllowed_(admin,{...state,phase:'reviewed'},false).includes('approve')&&
    unAllowed_({...admin,active:'no'},null,false).length===0&&!unAllowed_(a,null,false).includes('assign'));
  check('organization',graph.offices.length===35,graph.offices.length);
  check('districts',graph.quality.districts===12&&Array.from({length:12},(_,i)=>'N'+String(i+1).padStart(2,'0')).every(z=>
    graph.offices.some(o=>o.z===z)&&graph.operational.some(u=>unDistrict_(u.id)===z&&u.org)));
  check('indicators',graph.indicators.length===16&&['department','district','employee'].every(k=>
    graph.indicators.filter(i=>i.type===k).reduce((n,i)=>n+i.weight,0)===100),graph.indicators.length);
  check('no demo',graph.records.every(o=>!unDemo_(o.id)),ctx.db.letters.filter(r=>unDemo_(r.id)).length);
  const refs=new Set(graph.records.map(o=>unKey_(o.k,o.id)));
  check('cross links',graph.records.every(o=>o.related.every(k=>refs.has(k))&&o.keys.every(k=>graph.indicators.some(i=>i.id===k))&&
    o.districts.every(z=>graph.offices.some(u=>u.z===z))));
  check('source mapping',!graph.quality.conflicts&&!graph.quality.unmapped&&!graph.quality.unresolvedKpi&&!graph.quality.orphanGeo,graph.quality);
  check('record revisions',graph.records.every(o=>o.rev&&o.phase!=='changed'));
  check('signed ledger',!ctx.events.length||ctx.head===ctx.anchor,ctx.events.length);
  check('atomic service',typeof Sheets!=='undefined'&&typeof Sheets.Spreadsheets?.batchUpdate==='function'&&typeof workflowHubSheetWrite_==='function');
  check('evidence schema',ctx.book.getSheetByName('files').getRange(1,1,1,UN_FILES_.length).getDisplayValues()[0].join('|')===UN_FILES_.join('|'));
  for(const key of ['backups','evidence']){
    let ok=false;
    try{const f=DriveApp.getFolderById(ctx.config[key]);ok=!f.isTrashed()&&f.getSharingAccess()===DriveApp.Access.PRIVATE;}catch(_){}
    check('private '+key,ok);
  }
  check('rollback configuration',typeof createBackup_==='function'&&typeof validateBackup_==='function'&&!!ctx.config.backups);
  return {ok:tests.every(t=>t.pass),checks:tests,checkedAt:ctx.at,readOnly:true,externalChecks:['versioned source comparison','signed-in staging UAT','isolated restore rehearsal']};
}


// Read-only authority register: canonical sheets, no migration or writes.
function unAuthority_(ctx){
  unCheck_(ctx.admin || ctx.user.role==='expert','ACCESS');
  const parentFields=["Authority_ID","Source_Type","Official_Number","Issue_Date","Received_Date","Issuer","Signer","Subject","Details","Responsible_Unit","Owner","Letter_Record_ID","Letter_Serial","Status"];
  const instructionFields=["Instruction_ID","Authority_ID","Clause_No","Subject","Details","Responsible_Unit","Owner","Deadline","Status","Decision_Record_ID","Decision_Serial","Task_Record_ID","Reply_Reference","Missing_Documents","Corrective_Action","Evidence_Note","Manager_Closure_Note"];
  const project=(r,fields)=>Object.fromEntries(fields.map(k=>[k,r[k]||'']));
  const parents=unRead_(ctx.book,'Authority_Register',parentFields,false).map(r=>project(r,parentFields));
  const instructions=unRead_(ctx.book,'Authority_Instructions',instructionFields,false).map(r=>project(r,instructionFields));
  const ids=new Set(),instructionIds=new Set(),groups=new Map();
  for(const p of parents){
    unCheck_(p.Authority_ID&&!ids.has(p.Authority_ID),'SCHEMA');
    ids.add(p.Authority_ID);groups.set(p.Authority_ID,[]);
  }
  for(const i of instructions){
    unCheck_(i.Instruction_ID&&!instructionIds.has(i.Instruction_ID)&&ids.has(i.Authority_ID),'SCHEMA');
    instructionIds.add(i.Instruction_ID);groups.get(i.Authority_ID).push(i);
  }
  return {letters:parents.map(p=>({...p,instructions:groups.get(p.Authority_ID)})),
    letterCount:parents.length,instructionCount:instructions.length};
}
