import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const source=readFileSync(new URL('../StaffWorkflow.gs',import.meta.url),'utf8');
function install(role='expert'){
 const forms=[],answers=[],requests=[],audits=[],calls=[];let seq=0;
 const db={units:[{id:'u1',name:'ناحیه 4',type:'district',active:'yes'}],users:[{id:'e1',name:'Expert',unit:'u1',active:'yes'}],projects:[{id:'p1',name:'Road',unit:'u1',location:'Road site',state:'open'}],inspections:[],findings:[],tasks:[],checks:[],commands:[]};
 const ctx={config:{book:'book',mode:'live'},db,indexes:{},user:{id:'e1',role,unit:'u1'},now:{today:'2026-11-28',now:'2026-11-28T12:00:00Z'}};
 const env={console,locked_:fn=>fn(),workflowHubContext_:()=>ctx,workflowHubStaff_:c=>{if(c.user.role==='leadership'||c.user.role==='anonymous')throw Error('access');},workflowHubManager_:c=>{if(c.user.role!=='admin')throw Error('access');},isManager_:u=>u.role==='admin',SpreadsheetApp:{openById:()=>({})},workflowHubAssertReady_:()=>{},workflowHubSettings_:()=>({}),workflowHubText_:(v,n=4000)=>String(v||'').trim().slice(0,n),check_:(v,code,msg)=>{if(!v)throw Object.assign(Error(msg),{code});},ascii_:v=>String(v),parseDate_:v=>{assert.match(v,/^\d{4}-\d\d-\d\d$/);return v;},readable_:()=>true,writable_:()=>true,getRow_:(db,k,id)=>db[k].find(r=>r.id===id),terminal_:r=>['verified','archived'].includes(r.state),taskState_:(db,t)=>t.state,workflowHubRows_:(b,k)=>k==='Inspection_Forms_Master'?forms:k==='Inspection_Answers'?answers:[],workflowHubFind_:(b,k,col,id)=>forms.find(r=>r[col]===id),workflowHubFormSerial_:v=>v.trim().toUpperCase(),workflowHubCanCompleteForm_:(c,f)=>c.user.role==='admin'||f.Assigned_To===c.user.id,workflowHubFormTemplate_:f=>JSON.parse(f.Questions_JSON),workflowHubNextId_:()=>`FRM-${++seq}`,workflowHubSafeInternalUrl_:q=>'https://script.test/exec?'+q,fieldFormQr_:()=>[[1]],digest_:v=>createHash('sha256').update(v).digest('hex'),uuid_:t=>t+'-'+(++seq),workflowHubFormWrite_:(b,rs,k,rows,start)=>rs.push({k,rows,start}),batchRequests_:(c,i,changes)=>[{changes}],Sheets:{Spreadsheets:{batchUpdate:({requests:rs})=>{requests.push(rs);for(const r of rs){if(r.k==='Inspection_Forms_Master'){if(r.start==null)forms.push(...r.rows);else forms[r.start-1]=r.rows[0];forms.forEach((f,i)=>f._row=i+2);}if(r.k==='Inspection_Answers')answers.push(...r.rows);if(r.k==='System_Audit_Log')audits.push(...r.rows);}return {};}}},mutation_:(e,db,u,input)=>{calls.push(input);const k=input.kind,row={id:k+'-'+(++seq),rev:1,state:'open',...input.data,snapshot:{}};db[k].push(row);e.commit([{kind:k,row}]);return {row};},batch_:(config,indexes,changes)=>requests.push([{changes}])};
 vm.createContext(env);vm.runInContext(source,env);return {env,db,forms,answers,requests,calls,ctx};
}
test('five categories, section selection and immutable question order',()=>{
 const {env,forms}=install();assert.equal(env.mzStaffTemplates_().length,5);
 const t=env.mzStaffTemplates_().find(t=>t.id==='services');
 const ids=t.questions.filter(q=>q.variants&&q.variants.includes('building')).map(q=>q.id);
 const result=env.mazarStaffPrepare({category:'services',variant:'building',location:'District 4 building',entity:'u1',questionIds:ids,requestId:'request-1234567890',date:'2026-11-28'});
 const saved=JSON.parse(forms[0].Questions_JSON);assert.deepEqual(saved.questions.map(q=>q.id),Array.from(ids));assert.equal(saved.questions.length,5);assert.equal(result.serial,forms[0].Form_Serial);assert.match(forms[0].QR_Target,/staffForm=/);
});
test('prepare retries return the same serial and reject changed request payload',()=>{
 const {env,forms}=install();const input={category:'district',entity:'u1',questionIds:['d-plan'],requestId:'request-1234567890',date:'2026-11-28'};
 const a=env.mazarStaffPrepare(input),b=env.mazarStaffPrepare(input);assert.equal(a.serial,b.serial);assert.equal(forms.length,1);assert.throws(()=>env.mazarStaffPrepare({...input,period:'changed'}));
});
test('automatic scoring excludes NA and retains uncapped planned/actual figures',()=>{
 const {env}=install();const qs=[{id:'a',max:5,type:'yesno',text:'Safety'},{id:'b',max:5,type:'metric',text:'Delivery'},{id:'c',max:5,type:'yesno',text:'Permit'}];
 const r=env.mzStaffAnalyse_(qs,[{questionId:'a',value:0},{questionId:'b',planned:10,actual:5},{questionId:'c',na:true}]);assert.equal(r.percent,25);assert.equal(r.max,10);assert.equal(r.proposals.length,2);assert.ok(r.proposals.every(p=>p.verified===false));
 const over=env.mzStaffAnalyse_([qs[1]],[{questionId:'b',planned:10,actual:15}]);assert.equal(over.percent,100);assert.equal(over.answers[0].answer.actual,15);
});
test('zero denominator, missing answers, duplicates and forged scores fail',()=>{
 const {env}=install();const qs=[{id:'a',max:5,type:'metric'}];
 for(const a of [[],[{questionId:'a',planned:0,actual:1}],[{questionId:'a',planned:'',actual:1}],[{questionId:'x',planned:2,actual:1}]])assert.throws(()=>env.mzStaffAnalyse_(qs,a));
 assert.throws(()=>env.mzStaffAnalyse_([{id:'a',max:5,type:'yesno'}],[{questionId:'a',value:4}]));
 const r=env.mzStaffAnalyse_(qs,[{questionId:'a',na:true}]);assert.equal(r.percent,null);
});
test('one transaction links form, answers, score snapshot and canonical inspection',()=>{
 const {env,db,forms,requests,calls}=install();const f=env.mazarStaffPrepare({category:'district',entity:'u1',questionIds:['d-plan'],requestId:'request-1234567890',date:'2026-11-28'});
 const r=env.mazarStaffSubmit({serial:f.serial,date:'2026-11-28',answers:[{questionId:'d-plan',planned:10,actual:8}]});assert.equal(r.percent,80);assert.equal(requests.length,2);const rs=requests[1];assert.ok(rs.some(r=>r.k==='Inspection_Answers'));assert.ok(rs.some(r=>r.k==='Inspection_Forms_Master'));const staged=rs.find(r=>r.changes).changes[0].row;assert.equal(staged.snapshot.staffForm.percent,80);assert.equal(forms[0].Inspection_Record_ID,db.inspections[0].id);assert.equal(calls[0].intent,'open');
 const replay=env.mazarStaffSubmit({serial:f.serial});assert.equal(replay.replayed,true);assert.equal(calls.length,1);assert.equal(requests.length,2);
});
test('task folding uses source identity, preserving unrelated tasks with identical names',()=>{
 const {env,ctx,db}=install();db.tasks.push({id:'t1',sourceKind:'findings',sourceId:'f1',created:'1',state:'open',name:'same'},{id:'t2',sourceKind:'findings',sourceId:'f1',created:'2',state:'open',name:'same'},{id:'t3',sourceKind:'findings',sourceId:'f2',created:'1',state:'open',name:'same'});assert.deepEqual(Array.from(env.mzStaffTaskRows_(ctx),t=>t.id),['t1','t3']);
});
for(const role of ['expert','department','leadership','anonymous'])test(`manager-only operations denied for ${role}`,()=>{
 const {env,calls}=install(role);assert.throws(()=>env.mazarStaffSaveTemplates([]));assert.throws(()=>env.mazarStaffIssue({}));assert.throws(()=>env.mazarStaffClose({}));assert.equal(calls.length,0);
});
test('follow-up appends canonical history rather than editing the original finding',()=>{
 const {env,db,calls}=install();db.tasks.push({id:'t1',rev:2,state:'open'});env.mazarStaffFollow({id:'t1',rev:2,notes:'work',result:'rechecked',requestId:'request-1234567890'});assert.equal(calls[0].kind,'checks');assert.equal(calls[0].id,undefined);assert.equal(calls[0].data.stage,'progress');assert.throws(()=>env.mazarStaffFollow({id:'t1',rev:1,notes:'stale'}));
});
test('all modified browser scripts and server parse',()=>{
 new vm.Script(source);
 for(const name of ['StaffWorkflow.html','UnifiedCenter.html','Workflow.html']){const html=readFileSync(new URL('../'+name,import.meta.url),'utf8');for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){const attrs=match[1]||'',body=match[2]||'';if(attrs.includes('application/json'))continue;if(!body.includes('<?'))new vm.Script(body);}}
});


test('cross-subtype questions are rejected',()=>{const {env}=install();assert.throws(()=>env.mazarStaffPrepare({category:'services',variant:'building',entity:'u1',location:'Building',questionIds:['s-clean'],requestId:'request-1234567890',date:'2026-11-28'}));});
test('measurements record source and difference without performance scoring',()=>{const {env}=install(),r=env.mzStaffAnalyse_([{id:'m',text:'Width',max:5,type:'measurement',unit:'m'}],[{questionId:'m',planned:5,actual:4.8,reference:'Drawing 4'}]);assert.equal(r.percent,null);assert.equal(r.max,0);assert.equal(r.answers[0].answer.difference,-0.2);assert.equal(r.proposals[0].verified,false);});
test('physical document copies retain reference and format',()=>{const {env}=install(),q=[{id:'d',text:'Permit',type:'document',max:5}],r=env.mzStaffAnalyse_(q,[{questionId:'d',documentStatus:'copied',reference:'Permit 12',copies:'paper'}]);assert.equal(r.percent,null);assert.equal(r.answers[0].answer.copies,'paper');assert.throws(()=>env.mzStaffAnalyse_(q,[{questionId:'d',documentStatus:'copied',copies:'paper'}]));});
test('unverified answers do not count as failed compliance',()=>{const {env}=install(),r=env.mzStaffAnalyse_([{id:'c',type:'check',max:5,text:'Quality'},{id:'m',type:'metric',max:5,text:'Progress'}],[{questionId:'c',unverified:true},{questionId:'m',planned:10,actual:8}]);assert.equal(r.percent,80);assert.equal(r.unverified,1);assert.equal(r.proposals[0].type,'verificationGap');});
test('manager can add custom form types and remove defaults',()=>{const {env}=install(),c=env.mzStaffValidateTemplates_([{id:'custom',name:'Custom',entityType:'unit',variants:[],questions:[{id:'x',section:'A',text:'Question',type:'check',max:10}]}]);assert.equal(c.length,1);assert.equal(c[0].id,'custom');});
test('question edits ordering and deletion never rewrite printed snapshots',()=>{const {env,forms}=install();env.mazarStaffPrepare({category:'district',entity:'u1',questionIds:['d-plan','d-doc'],requestId:'request-1234567890',date:'2026-11-28'});const before=forms[0].Questions_JSON,t=env.mzStaffTemplates_();t[1].questions.reverse();t[1].questions.splice(1,1);t[1].questions.push({id:'new',section:'New',text:'New question',type:'number',max:5});env.mzStaffValidateTemplates_(t);assert.equal(forms[0].Questions_JSON,before);});
test('template writes require current catalogue revision',()=>{const {env,requests}=install('admin');assert.throws(()=>env.mazarStaffSaveTemplates({templates:env.mzStaffTemplates_(),rev:'stale'}));assert.equal(requests.length,0);const rev=env.digest_(JSON.stringify(env.mzStaffCatalogue_({})));env.mazarStaffSaveTemplates({templates:env.mzStaffTemplates_(),rev});assert.equal(requests.length,1);assert.equal(JSON.parse(requests[0].find(r=>r.k==='System_Settings').rows[0].Setting_Value).version,2);});
test('measured reference values and custom quantity units require evidence',()=>{const {env}=install();assert.throws(()=>env.mzStaffAnalyse_([{id:'m',type:'measurement',max:5}],[{questionId:'m',planned:2,actual:2}]));assert.throws(()=>env.mzStaffAnalyse_([{id:'m',type:'metric',max:5,unit:'واحد کار'}],[{questionId:'m',planned:2,actual:2}]));});
test('partial compliance is weighted and pure figures are excluded',()=>{const {env}=install(),r=env.mzStaffAnalyse_([{id:'c',type:'check',max:10},{id:'n',type:'number',max:5}],[{questionId:'c',value:5},{questionId:'n',value:0}]);assert.equal(r.percent,50);assert.equal(r.max,10);assert.equal(r.answers[1].answer.value,0);assert.equal(r.answers[1].score,null);});
test('legacy catalogue custom wording survives read-only migration',()=>{const {env}=install(),old=[{id:'project',questions:[{id:'p-quality',text:'Manager custom quality question',section:'کیفیت',type:'yesno',max:5}]}];env.workflowHubSettings_=()=>({Staff_Workflow_Templates:JSON.stringify(old)});const catalogue=env.mzStaffCatalogue_({});assert.equal(catalogue.find(t=>t.id==='project').questions.find(q=>q.id==='p-quality').text,'Manager custom quality question');});


const CLIENT_HTML=readFileSync(new URL('../StaffWorkflow.html',import.meta.url),'utf8');
const CLIENT_SCRIPT=[...CLIENT_HTML.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)][0][1];
const CLIENT_CATALOGUE=install().env.mzStaffTemplates_();
function installClient(manager=true,visit=null){
 class Node{
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.attrs={};this.value='';this.textContent='';this.checked=false;this.hidden=false;this.files=[];}
  append(...nodes){for(const n of nodes){if(n.parent)n.remove();this.children.push(n);n.parent=this;}}
  replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes);}
  setAttribute(k,v){this.attrs[k]=String(v);if(k==='class')this.className=v;}
  remove(){if(this.parent){const p=this.parent;p.children=p.children.filter(n=>n!==this);this.parent=null;}}
  get firstChild(){return this.children[0]||null;}
  querySelector(s){return this.walk().find(n=>s==='[data-mz-settings]'&&n.attrs['data-mz-settings']!=null)||null;}
  walk(){return this.children.flatMap(n=>[n,...n.walk()]);}
 }
 const body=new Node('body'),document={body,readyState:'loading',createElement:tag=>new Node(tag),addEventListener(){},getElementById(){return null;}},calls=[],window={addEventListener(){},crypto:null};
 const catalogue=JSON.parse(JSON.stringify(CLIENT_CATALOGUE));let revision='rev1';
 const bootstrap=()=>({user:{id:'e1',manager},templates:catalogue,templatesRev:revision,units:[{id:'u1',name:'District 4',type:'district'}],projects:[],employees:[],forms:[],tasks:[],today:'2026-11-29'});
 const proxy=()=>{let success,chain;const target={withSuccessHandler(fn){success=fn;return chain;},withFailureHandler(){return chain;}};chain=new Proxy(target,{get(obj,key){if(key in obj)return typeof obj[key]==='function'?obj[key].bind(obj):obj[key];return arg=>{calls.push({name:key,arg:arg==null?arg:JSON.parse(JSON.stringify(arg))});if(key==='mazarStaffSaveTemplates'){revision='rev2';success({ok:true});}else if(key==='mazarStaffForm'&&visit)success(visit);else success(bootstrap());};}});return chain;};
 const google={script:{run:proxy()}};window.google=google;
 new Function('window','document','google','location','confirm',CLIENT_SCRIPT)(window,document,google,{search:''},()=>true);
 return {api:window.MZSTAFF,body,calls,buttons:label=>body.walk().filter(n=>n.tagName==='BUTTON'&&n.textContent===label)};
}
test('manager editor can create add copy reorder delete and save',async()=>{
 const x=installClient(true);await x.api.open('settings');assert.equal(x.buttons('ساخت فورم جدید').length,1);
 x.buttons('ساخت فورم جدید')[0].onclick();x.buttons('افزودن سوال')[0].onclick();
 const text=x.body.walk().find(n=>n.tagName==='INPUT'&&n.value==='سوال جدید');assert.ok(text);text.value='Updated field question';text.oninput();
 x.buttons('پایین')[0].onclick();x.buttons('کاپی سوال')[0].onclick();x.buttons('حذف سوال')[0].onclick();
 await x.buttons('ذخیره تمام تنظیمات')[0].onclick();const saved=x.calls.find(c=>c.name==='mazarStaffSaveTemplates');assert.ok(saved);assert.equal(saved.arg.rev,'rev1');assert.ok(saved.arg.templates.some(t=>t.name==='فورم جدید'));assert.ok(saved.arg.templates.some(t=>t.questions.some(q=>q.text==='Updated field question')));
});
test('staff cannot open template authoring controls',async()=>{const x=installClient(false);await x.api.open('settings');assert.equal(x.buttons('ساخت فورم جدید').length,0);assert.equal(x.calls.some(c=>c.name==='mazarStaffSaveTemplates'),false);});


test('field entry preserves visit status and optional answers in the submission',async()=>{
 const serial='FRM-1405-0001';
 const visit={
  form:{Form_Serial:serial,Target_Entity:'Project',Scheduled_Date:'2026-11-29',Status:'چاپ شده'},
  unit:'Engineering',answers:[],template:{questions:[
   {id:'zero',text:'Quantity',section:'Measurements',type:'number'},
   {id:'missing',text:'Access',section:'Access',type:'check'},
   {id:'excluded',text:'Permit',section:'Access',type:'document'},
   {id:'blank',text:'Remarks',section:'Access',type:'text',optional:true}
  ]}
 };
 const client=installClient(false,visit);
 await client.api.open('entry',serial);
 const nodes=client.body.walk();
 assert.deepEqual(nodes.filter(n=>n.tagName==='H3').map(n=>n.textContent),['Measurements','Access']);
 const questions=nodes.filter(n=>n.className==='mz-staff-q');
 const status=index=>questions[index].walk().find(n=>n.tagName==='SELECT');
 const quantity=questions[0].walk().find(n=>n.attrs.type==='number');
 quantity.value='0';
 status(1).value='unverified';
 status(1).onchange();
 assert.equal(questions[1].children.find(n=>n.tagName==='DIV').hidden,true);
 status(1).value='answered';
 status(1).onchange();
 assert.equal(questions[1].children.find(n=>n.tagName==='DIV').hidden,false);
 status(1).value='unverified';
 status(1).onchange();
 status(2).value='na';
 status(2).onchange();
 await client.buttons('ثبت نهایی')[0].onclick();
 const {arg}=client.calls.find(call=>call.name==='mazarStaffSubmit');
 assert.equal(arg.serial,serial);
 assert.equal(arg.date,'2026-11-29');
 assert.equal(arg.answers[0].value,'0');
 assert.deepEqual(arg.answers.map(a=>[a.questionId,a.na,a.unverified,a.skipped===true]),[
  ['zero',false,false,false],['missing',false,true,false],['excluded',true,false,false],['blank',false,false,true]
 ]);
});

test('all checklist surfaces share the same implementation',()=>{const h=readFileSync(new URL('../StaffWorkflow.html',import.meta.url),'utf8'),u=readFileSync(new URL('../UnifiedCenter.html',import.meta.url),'utf8'),w=readFileSync(new URL('../Workflow.html',import.meta.url),'utf8');assert.ok(u.includes(h));assert.ok(w.includes(h));assert.ok(u.includes("if(S.group==='checklists')return window.MZSTAFF?window.MZSTAFF.panel()"));assert.ok(w.includes("function fieldView(){return e('main',{},window.MZSTAFF?window.MZSTAFF.panel()"));assert.ok(!w.includes('questions:extra.value.split'));});
test('both QR query formats enter the unified form lookup',()=>{const u=readFileSync(new URL('../UnifiedCenter.html',import.meta.url),'utf8'),h=readFileSync(new URL('../StaffWorkflow.html',import.meta.url),'utf8');assert.ok(u.includes('(?:checklist|staffForm)'));assert.ok(u.includes("await window.MZSTAFF.open('entry',parsed.serial)"));assert.ok(h.includes("params.get('staffForm')||params.get('checklist')"));});
test('paper answers retain reference units copy type and unverified status',()=>{const h=readFileSync(new URL('../StaffWorkflow.html',import.meta.url),'utf8'),a=h.indexOf('  function answerLine('),b=h.indexOf('\n  async function printForm',a),format=new Function(h.slice(a,b)+';return answerLine;')();assert.match(format({type:'measurement',unit:'mm'},null,null),/مرجع/);assert.match(format({type:'measurement',unit:'mm'},null,null),/قابل تطبیق نیست/);assert.match(format({type:'document'},{documentStatus:'copied',reference:'Permit 12',copies:'paper'},null),/Permit 12.*کاغذی/);assert.match(format({type:'check'},{unverified:true},null),/^امکان بررسی نبود/);});
test('default visit catalogues cover measurements and procurement evidence',()=>{const t=install().env.mzStaffTemplates_();assert.ok(t.find(t=>t.id==='project').questions.some(q=>q.id==='p-thick'&&q.unit==='mm'));assert.ok(t.find(t=>t.id==='project').questions.some(q=>q.id==='c-wall'));assert.ok(t.find(t=>t.id==='services').questions.some(q=>q.id==='s-setback'));assert.ok(t.find(t=>t.id==='department').variants.some(v=>v.id==='procurement'));});

test('unit dossier lists only linked records and distinguishes outstanding forms',()=>{
 const {env,db,forms}=install();
 db.tasks.push({id:'t1',unit:'u1',name:'review'},{id:'t2',unit:'other',name:'review'});
 forms.push({Responsible_Unit:'u1',Assigned_To:'e1',Status:'چاپ شده',Form_Serial:'F1'},{Responsible_Unit:'other',Assigned_To:'e1',Status:'چاپ شده',Form_Serial:'F2'});
 const d=env.mazarDepartmentDossier('u1');
 assert.deepEqual(Array.from(d.groups.tasks,r=>r.id),['t1']);
 assert.deepEqual(Array.from(d.forms,r=>[r.serial,r.pending]),[['F1',true]]);
 env.readable_=()=>false;
 assert.equal(env.mazarDepartmentDossier('u1').groups.tasks.length,0);
});
test('department identity cannot retrieve another unit dossier',()=>{
 const {env,db}=install('department');db.units.push({id:'other'});
 assert.throws(()=>env.mazarDepartmentDossier('other'));
});

test('desk and field share an evaluation, and registration participates in form batch',()=>{
 const {env,ctx}=install(),requests=[],rows=[];
 const headers='Evaluation_ID|Unit_ID|Type_ID|From|To|Created_By|Created_At'.split('|');
 ctx.book={getSheetByName:()=>({getSheetId:()=>17,getLastRow:()=>1+rows.length,getRange:r=>({getDisplayValues:()=>r===1?[headers]:rows})})};
 const u={id:'u1'},spec={stage:'desk',from:'2026-11-01',to:'2026-11-30'};
 const desk=env.mzEvaluationLink_(ctx,u,spec,requests);assert.equal(requests.length,1);
 rows.push([desk.id]);const field=env.mzEvaluationLink_(ctx,u,{...spec,stage:'field'},requests);
 assert.equal(field.id,desk.id);assert.equal(requests.length,1);
 assert.throws(()=>env.mzEvaluationLink_(ctx,u,{...spec,to:'2026-10-01'},requests));
});

test('period evidence coverage rejects missing proof, unavailable documents and unverified scoring',()=>{
 const {env}=install();const q=[{type:'check'},{type:'document'},{type:'measurement'}];
 const results=[{answer:{reference:'visit'}},{answer:{reference:'request',documentStatus:'missing'}},{answer:{reference:'drawing',planned:null}}];
 const c=env.mzStaffEvidenceCoverage_(q,results);assert.equal(c.supported,1);assert.equal(c.complete,false);
 results[1].answer.documentStatus='reviewed';results[2].answer.planned=2;
 assert.equal(env.mzStaffEvidenceCoverage_(q,results).complete,true);
 results[0].answer.unverified=true;assert.equal(env.mzStaffEvidenceCoverage_(q,results).complete,false);
});

test('combined performance uses the frozen weights and identifiable comparable evidence',()=>{
  const {env}=install();
  const row=(stage,percent)=>({serial:stage,evaluation:{id:'E',stage,scope:'S',deskWeight:40,fullScope:true},evidence:{complete:true},percent});
  const desk=row('desk',0),field=row('field',82.51);
  const score=rows=>env.mzPeriodPerformance_(rows)[0].percent;
  assert.equal(score([desk,field]),49.51);
  assert.equal(score([desk]),null);
  for(const patch of [{scope:'other'},{fullScope:false},{deskWeight:30}])
    assert.equal(score([desk,{...field,evaluation:{...field.evaluation,...patch}}]),null);
  assert.equal(score([desk,{...field,evidence:{complete:false}}]),null);
  assert.equal(score([desk,field,field]),null);
});
test('policy updates reject stale writes, invalid weights and staff',()=>{
  const {env,requests}=install('admin');
  for(const weight of [0,100,'50',25.5])assert.throws(()=>env.mazarSetEvaluationWeight({weight}));
  assert.throws(()=>env.mazarSetEvaluationWeight({weight:40,previous:'20'}));
  env.mazarSetEvaluationWeight({weight:40});assert.equal(requests.length,1);
  assert.throws(()=>install().env.mazarSetEvaluationWeight({weight:40}));
});
test('submit replay detects changes to an already submitted answer',()=>{
  const {env,requests}=install();
  const {serial}=env.mazarStaffPrepare({category:'district',entity:'u1',questionIds:['d-plan'],requestId:'test-submit-retry-1'});
  const input={serial,answers:[{questionId:'d-plan',planned:2,actual:1}]};
  env.mazarStaffSubmit(input);assert.equal(env.mazarStaffSubmit(input).replayed,true);
  assert.throws(()=>env.mazarStaffSubmit({...input,notes:'changed'}));assert.equal(requests.length,2);
});
test('manager links repeated field observations only to open findings of the same unit',()=>{
  const {env,db,forms,requests}=install('admin');
  forms.push({Form_Serial:'FRM-1',Inspection_Record_ID:'v',Responsible_Unit:'u1'});
  db.inspections.push({id:'v',snapshot:{staffForm:{proposals:[{questionId:'q'}]}}});
  db.findings.push({id:'f',unit:'u2',state:'open',rev:1});
  const input={serial:'FRM-1',questionId:'q',relatedFinding:'f'};
  assert.throws(()=>env.mazarStaffIssue(input));db.findings[0].unit='u1';db.findings[0].state='archived';
  assert.throws(()=>env.mazarStaffIssue(input));db.findings[0].state='open';
  assert.equal(env.mazarStaffIssue(input).id,'f');db.findings[0]=requests[0][0].changes[0].row;
  assert.equal(env.mazarStaffIssue(input).replayed,true);assert.equal(requests.length,1);assert.equal(db.tasks.length,0);
});
test('risk queue excludes closed issues and exposes the reasons for its ordering',()=>{
  const {env,db}=install('admin');
  db.findings.push({id:'a',unit:'u1',name:'repeat',state:'open',snapshot:{relatedObservationKeys:['x','x']}},
    {id:'b',unit:'u1',state:'open',due:'2026-10-28'},{id:'c',unit:'u1',state:'open',priority:'urgent'},
    {id:'d',unit:'u1',state:'verified',priority:'urgent'});
  const risks=env.mazarMunicipalEvaluationSummary().risks;
  assert.deepEqual(Array.from(risks,r=>r.id),['c','b','a']);assert.equal(risks[2].repeats,1);
  assert.throws(()=>install().env.mazarMunicipalEvaluationSummary());
});
test('an audited selection can resolve repeated visits and expires when another form is issued',()=>{
  const {env}=install('admin');
  const row=(serial,stage,percent)=>({serial,percent,evidence:{complete:true},evaluation:{id:'E',stage,scope:'S',deskWeight:50,fullScope:true}});
  const rows=[row('d','desk',70),row('f1','field',80),row('f2','field',90)];
  const initial=env.mzPeriodPerformance_(rows)[0];assert.equal(initial.percent,null);
  const config={Evaluation_Sources_E:JSON.stringify({revision:initial.revision,desk:'d',field:'f1'})};
  assert.equal(env.mzPeriodPerformance_(rows,config)[0].percent,75);
  assert.equal(env.mzPeriodPerformance_([...rows,row('f3','field',90)],config)[0].percent,null);
  assert.equal(env.mzPeriodPerformance_([...rows,{...row('f3','field',90),cancelled:true}],config)[0].percent,75);
});
test('a missing required document can be reported without inventing a document reference',()=>{
  const {env}=install();
  const qs=[{id:'doc',type:'document',text:'Receipt',max:5,evidenceRequired:true}];
  const r=env.mzStaffAnalyse_(qs,[{questionId:'doc',documentStatus:'missing'}]);
  assert.equal(r.proposals[0].type,'documentGap');
  assert.equal(env.mzStaffEvidenceCoverage_(qs,r.answers).complete,false);
});
test('stage-specific questions and weights freeze at issuance',()=>{
  const {env,ctx,forms}=install('admin'),headers='Evaluation_ID|Unit_ID|Type_ID|From|To|Created_By|Created_At'.split('|');
  const book={getSheetByName:()=>({getSheetId:()=>17,getLastRow:()=>1,getRange:()=>({getDisplayValues:()=>[headers]})})};
  env.SpreadsheetApp.openById=()=>book;
  const t={id:'custom',name:'Custom',entityType:'district',questions:[
    {id:'a',stage:'desk',type:'check',section:'A',text:'Desk',max:5},
    {id:'b',stage:'field',type:'check',section:'B',text:'Field',max:5}]};
  let weight=30;
  env.workflowHubSettings_=()=>({Staff_Workflow_Templates:JSON.stringify({version:2,templates:[t]}),Evaluation_Desk_Weight:weight});
  const input={category:t.id,entity:'u1',questionIds:['a'],requestId:'runtime-stage-desk',evaluation:{stage:'desk',from:'2026-11-01',to:'2026-11-30'}};
  env.mazarStaffPrepare(input);weight=70;
  assert.throws(()=>env.mazarStaffPrepare({...input,questionIds:['b'],requestId:'invalid-stage-check'}));
  env.mazarStaffPrepare({...input,questionIds:['b'],requestId:'runtime-stage-field',evaluation:{...input.evaluation,stage:'field'}});
  const results=forms.map(r=>JSON.parse(r.Questions_JSON));
  assert.equal(results[0].evaluation.scope,results[1].evaluation.scope);
  assert.ok(results.every(r=>r.evaluation.deskWeight===30&&r.evaluation.fullScope));
});
test('city improvement themes count distinct departments with verified open findings',()=>{
  const {env,db,forms}=install('admin');db.units.push({id:'u2',name:'Unit 2'});
  for(const [serial,unit] of [['A','u1'],['B','u2']]){
    forms.push({Form_Serial:serial,Questions_JSON:JSON.stringify({staff:{category:'department'},questions:[{id:'q',text:'Supporting record',type:'document'}]})});
    db.findings.push({id:'f'+serial,unit,state:'open',snapshot:{staffForm:serial,staffInstructionKey:serial+'/q',managerVerifiedBy:'boss'}});
  }
  assert.equal(env.mazarMunicipalEvaluationSummary().improvements[0].departments,2);
  db.findings[1].state='verified';assert.equal(env.mazarMunicipalEvaluationSummary().improvements.length,0);
});

test('staff adds one open task and the same request does not duplicate it',()=>{
  const {env,db,calls}=install();
  const input={name:'پیگیری کانال',due:'2026-12-02',unit:'u1',requestId:'request-1234567890'};
  const a=env.mazarStaffAddTask(input);
  assert.equal(db.tasks.length,1);
  assert.equal(db.tasks[0].name,'پیگیری کانال');
  assert.equal(db.tasks[0].state,'open');
  assert.equal(calls[0].kind,'tasks');
  assert.equal(calls[0].intent,'open');
  const b=env.mazarStaffAddTask(input);
  assert.equal(b.replayed,true);
  assert.equal(b.id,a.id);
  assert.equal(db.tasks.length,1);
  assert.throws(()=>env.mazarStaffAddTask({name:'  ',due:'2026-12-02',unit:'u1',requestId:'request-2222222222'}));
  assert.throws(()=>env.mazarStaffAddTask({name:'دیگر',due:'2026-11-01',unit:'u1',requestId:'request-3333333333'}));
});
test('the daily bar shows the task list after bootstrap',()=>{
  const h=readFileSync(new URL('../StaffWorkflow.html',import.meta.url),'utf8');
  assert.match(h,/function renderTodo/);
  assert.match(h,/mazarStaffAddTask/);
  assert.match(h,/renderTodo\(bar\)/);
  const u=readFileSync(new URL('../UnifiedCenter.html',import.meta.url),'utf8');
  assert.match(u,/mazarStaffBootstrap/);
  assert.match(u,/staffPreviewAdd/);
});

test('task center shows canonical records, keeps protected source details private and derives progress',()=>{
 const {env,db}=install();
 db.tasks.push({id:'t1',state:'open',sourceKind:'projects',sourceId:'p1',unit:'u1'},{id:'draft',state:'draft'});
 db.checks.push({task:'t1',stage:'progress'});
 assert.equal(env.mazarTaskCenter().rows[0].lane,'progress');
 assert.equal(env.mazarTaskCenter().rows[0].source.id,'p1');
 env.readable_=(_db,_user,kind)=>kind!=='projects';
 const rows=env.mazarTaskCenter().rows;
 assert.equal(rows.length,1);assert.equal(rows[0].source,null);
});

test('canonical task reassignment requires manager, valid revision and active eligible assignee',()=>{
 const {env,db,ctx,requests}=install('admin');
 db.tasks.push({id:'t',rev:3,state:'open',owner:'old',unit:'u1',sourceKind:'findings',sourceId:'f'});
 db.users.push({id:'foreign',role:'department',active:'yes',unit:'elsewhere'});
 assert.throws(()=>env.mazarTaskCenterAssign({id:'t',rev:2,owner:'e1'}),{code:'conflict'});
 assert.throws(()=>env.mazarTaskCenterAssign({id:'t',rev:3,owner:'foreign'}),{code:'access'});
 assert.equal(env.mazarTaskCenterAssign({id:'t',rev:3,owner:'e1'}).rev,4);
 const changes=requests[0][0].changes;
 assert.equal(changes[0].row.sourceId,'f');assert.equal(changes[0].row.owner,'e1');
 assert.equal(changes[1].row.action,'reassignTask');
 ctx.user.role='expert';
 assert.throws(()=>env.mazarTaskCenterAssign({id:'t',rev:3,owner:'e1'}));
 assert.equal(requests.length,1);
});

test('operations health is manager-only and reports canonical task integrity',()=>{
 const {env,db,ctx}=install('admin');
 db.tasks.push({id:'missing',state:'open',unit:'none',owner:'none',sourceKind:'projects',sourceId:'missing',due:'2026-11-27'},
   {id:'verified',state:'verified',unit:'none',owner:'none'}, {id:'draft',state:'draft'});
 const report=env.mazarOperationsHealth();
 assert.equal(report.tasks.active,1);
 assert.equal(report.tasks.overdue,1);
 assert.equal(report.tasks.ownerUnavailable,1);
 assert.equal(report.tasks.missingUnit,1);
 assert.equal(report.tasks.missingSource,1);
 ctx.user.role='expert';
 assert.throws(()=>env.mazarOperationsHealth());
});

test('intelligence registry defaults off, restricts administration and never broadens project access',()=>{
  const {env,ctx,db}=install();
  const props={},cache=new Map();
  env.PropertiesService={getScriptProperties:()=>({getProperty:k=>props[k],setProperties:p=>Object.assign(props,p)})};
  env.CacheService={getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})};
  const flags={desk:true,field:true,weather:true};
  assert.equal(env.mazarStaffBootstrap().intelligence,null);
  assert.throws(()=>env.mazarIntelConfigure(flags));
  props.MZ_INTEL='1';
  assert.throws(()=>env.mazarIntelConfigure(flags));
  ctx.user.role='admin';
  assert.throws(()=>env.mazarIntelConfigure({...flags,url:'https://example.org'}));
  env.mazarIntelConfigure(flags);
  ctx.user.role='expert';
  db.projects.push({id:'secret',state:'open'});
  env.readable_=(_db,_user,_kind,p)=>p.id!=='secret';
  env.mzCoordsOf_=()=>({lat:36,lng:67});
  const result=env.mazarStaffBootstrap();
  assert.equal(result.projects.length,1);
  assert.equal(result.projects[0].point.lat,36);
  assert.throws(()=>env.mazarIntelGateway('https://example.org'));
  props.MZ_CITY_WEATHER=JSON.stringify({date:'1990-01-01',source:'test',observation:'old'});
  assert.equal(env.mazarIntelGateway('weather').status,'unavailable');
  props.MZ_CITY_WEATHER=JSON.stringify({date:ctx.now.today,source:'test',observation:'clear'});
  assert.equal(env.mazarIntelGateway('weather').status,'ok');
  delete props.MZ_CITY_WEATHER;
  assert.equal(env.mazarIntelGateway('weather').observation,'clear');
  cache.clear();
  for(let i=0;i<10;i++)env.mazarIntelGateway('weather');
  assert.equal(env.mazarIntelGateway('weather').status,'limited');
  ctx.user.role='anonymous';
  assert.throws(()=>env.mazarIntelGateway('weather'));
});

test('local defaults apply only to the designated project and respect operator overrides',()=>{
  const {env}=install();
  const properties={};
  env.PropertiesService={getScriptProperties:()=>({getProperty:key=>properties[key]??null})};
  env.ScriptApp={getScriptId:()=> 'copy'};
  assert.equal(env.mzIntelConfig_(),null);
  env.ScriptApp.getScriptId=()=> '1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww';
  assert.deepEqual({...env.mazarStaffBootstrap().intelligence},{desk:true,field:true,weather:false});
  properties.MZ_SERVICES='{"desk":false,"field":true}';
  assert.equal(env.mzIntelConfig_().desk,false);
  properties.MZ_SERVICES='broken';
  assert.equal(env.mzIntelConfig_(),null);
  properties.MZ_SERVICES='{}';
  properties.MZ_INTEL='0';
  assert.equal(env.mzIntelConfig_(),null);
});
