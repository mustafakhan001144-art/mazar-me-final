import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../server/MazarOrganization.gs', import.meta.url), 'utf8');
const workflows = readFileSync(new URL('../server/WorkflowHubServer.gs', import.meta.url), 'utf8');

function fixture() {
  const unit = {Org_ID:'O',Canonical_Unit_ID:'U',Name_Dari:'Unit',Responsibilities_JSON:'[]'};
  const employee = {Employee_ID:'E',Position_ID:'P',Org_ID:'O',Email:'worker@example.test'};
  const position = {Position_ID:'P',Org_ID:'O',Responsibilities:'Shared position duty'};
  const register = {
    MZ_Org_Units:[unit],
    MZ_Org_Employees:[employee],
    MZ_Org_Positions:[position],
    MZ_Org_Indicators:['employee','department'].flatMap(type=>[{
      Indicator_ID:type+'-1',Target_Type:type,Active:'TRUE',Approval_Status:'approved',Weight_Pct:'60'
    },{
      Indicator_ID:type+'-2',Target_Type:type,Active:'TRUE',Approval_Status:'approved',Weight_Pct:'40'
    }]),
    MZ_Org_Evaluations:[],
    MZ_Org_Evaluation_Scores:[],
    MZ_Org_Audit:[],
    MZ_Org_Responsibility_Links:[
      {Record_ID:'R1',Responsibility_ID:'Q1',Org_ID:'O',Official_Wording:'Unit duty',Required_Data:'Monthly report',Status:'recorded'},
      {Record_ID:'R2',Responsibility_ID:'Q2',Org_ID:'O',Employee_ID:'E',Required_Data:'Employee log',Status:'incomplete'}
    ]
  };
  const tables = Object.keys(register);
  const sheets = tables.map((name,id)=>({getName:()=>name,getSheetId:()=>id}));
  const book = {getSheetByName:name=>sheets[tables.indexOf(name)]};
  const ctx = {config:{book:'test'},now:{now:'2026-12-07T12:00:00Z',today:'2026-12-07'},
    user:{id:'manager',role:'admin',active:'yes'},db:{
      units:[{id:'U',active:'yes'}],
      users:[{id:'manager',active:'yes'},{id:'worker',unit:'U',email:employee.Email,active:'yes'}],
      projects:[{id:'project',unit:'U',state:'open'},{id:'foreign',unit:'X',state:'open'}],
      letters:[{id:'letter',unit:'U',state:'open'},{id:'draft',unit:'U',state:'draft'}],
      files:[{id:'proof',kind:'inspections',record:'visit',driveId:'file'},
        {id:'other-proof',kind:'inspections',record:'foreign-visit',driveId:'file'},
        {id:'manager-proof',kind:'inspections',record:'manager-visit',driveId:'file'}],
      inspections:[{id:'visit',project:'project',unit:'U',owner:'worker',state:'open',date:'2026-12-01'},
        {id:'foreign-visit',unit:'X',state:'open',date:'2026-12-01'},
        {id:'manager-visit',unit:'U',owner:'manager',state:'open',date:'2026-12-01'}],
      findings:[],tasks:[]
    }};
  let seq=0;
  const batches=[];
  const env = vm.createContext({
    SpreadsheetApp:{openById:()=>book}, locked_:callback=>callback(),
    check_:(value,code,message)=>{if(!value)throw Object.assign(new Error(message),{code});},
    isManager_:user=>user.role==='admin', getRow_:(db,kind,id)=>db[kind]?.find(r=>r.id===id),
    readable_:(_db,user,_kind,row)=>!row.private||user.role==='admin',
    writable_:(_db,user)=>['admin','expert'].includes(user.role),
    parseDate_:date=>/^\d{4}-\d\d-\d\d$/.test(date)?date:'',
    uuid_:prefix=>prefix+'-'+(++seq),
    digest_:value=>createHash('sha256').update(value).digest('hex'),
    terminal_:row=>row.state==='verified', taskState_:(_db,row)=>row.state,
    mzStaffEnvironment_:(_ctx,changes)=>({changes}), batch_:(_config,_indexes,changes)=>batches.push(changes),
    mutation_:(e,db,_user,command)=>{
      const row={id:command.kind+'-'+(++seq),state:'open',...command.data};
      db[command.kind].push(row);
      e.changes.push({row,kind:command.kind});
      if(command.kind==='findings')db.tasks.push({id:'task-'+seq,unit:row.unit,sourceKind:'findings',sourceId:row.id,state:'open'});
      return {row};
    }
  });
  vm.runInContext(workflows+'\n'+source,env);
  env.workflowHubContext_=()=>ctx;
  env.mazarOrgRows_=(_book,name)=>register[name];
  env.mazarOrgSheet_=(_book,name)=>book.getSheetByName(name);
  env.mazarOrgColumns_=(_sheet,headers)=>headers.includes('Evaluation_ID')&&headers.includes('Evaluator_ID')?
    [...headers,'Employee_ID']:headers;
  env.mazarOrgLinkRows_=()=>register.MZ_Org_Responsibility_Links;
  const headers=vm.runInContext('MZ_ORG_TABLES_',env);
  env.Sheets={Spreadsheets:{batchUpdate:({requests})=>{
    batches.push(requests);
    requests.forEach(request=>{
      const write=request.appendCells||request.updateCells;
      const name=tables[write.sheetId??write.start.sheetId];
      const columns=name==='MZ_Org_Evaluations'?[...headers[name],'Employee_ID']:headers[name];
      write.rows.forEach((record,i)=>{
        const row=Object.fromEntries(columns.map((key,j)=>[key,record.values[j]?.userEnteredValue?.stringValue||'']));
        const index=write.start?write.start.rowIndex-1+i:register[name].length;
        register[name][index]={...row,_row:index+2};
      });
    });
  }}};
  return {env,ctx,unit,register,batches,book};
}

test('generated responsibility form inherits only the selected scope and freezes its canonical submission',()=>{
  const {env,ctx,batches}=fixture();
  const target={orgId:'O',employeeId:'E'};
  const template=env.mazarOrgResponsibilityTemplate(target);
  assert.equal(template.questions.length,3);
  assert.equal(template.questions[1].status,'incomplete');
  assert.equal(env.mazarOrgResponsibilityTemplate({orgId:'O'}).questions.length,1);
  const request={requestId:'request-001',target,revision:template.revision,date:'2026-12-02',projectId:'project',letterId:'letter',
    answers:template.questions.map(q=>({id:q.id,note:'Checked',status:'confirmed'}))};
  assert.throws(()=>env.mazarOrgSubmitResponsibilityForm({...request,projectId:'foreign'}),{code:'link'});
  assert.throws(()=>env.mazarOrgSubmitResponsibilityForm({...request,revision:'old'}),{code:'conflict'});
  const saved=env.mazarOrgSubmitResponsibilityForm(request);
  assert.equal(ctx.db.inspections.at(-1).snapshot.orgForm.letter,'letter');
  assert.equal(ctx.db.inspections.at(-1).snapshot.orgForm.target.employeeId,'E');
  assert.equal(env.mazarOrgSubmitResponsibilityForm(request).id,saved.id);
  assert.throws(()=>env.mazarOrgSubmitResponsibilityForm({...request,date:'2026-12-03'}),{code:'conflict'});
  assert.equal(batches.length,1);
});

test('canonical relations reject wrong units, draft records and mismatched attachment parents',()=>{
  const {env,ctx,unit,book}=fixture();
  assert.doesNotThrow(()=>env.mazarOrgLinkValues_(ctx,book,unit,{Letter_ID:'letter',Project_ID:'project',Inspection_ID:'visit',Evidence_ID:'proof'}));
  assert.throws(()=>env.mazarOrgLinkValues_(ctx,book,unit,{Letter_ID:'draft'}),{code:'link'});
  assert.throws(()=>env.mazarOrgLinkValues_(ctx,book,unit,{Project_ID:'foreign'}),{code:'link'});
  assert.throws(()=>env.mazarOrgLinkValues_(ctx,book,unit,{Inspection_ID:'manager-visit',Evidence_ID:'proof'}),{code:'evidence'});
});

test('employee and department scores require attributable evidence and corrections reuse their canonical task',()=>{
  const {env,ctx,register,batches}=fixture();
  const draft={orgId:'O',employeeId:'E',from:'2026-12-01',to:'2026-12-05',
    scores:[{indicatorId:'employee-1',score:'50',evidence:'proof',finding:'Gap',action:'Correct',dueDate:'2026-12-10'},
      {indicatorId:'employee-2',score:'0',evidence:'proof'}]};
  assert.throws(()=>env.mazarOrgSaveEvaluation({...draft,scores:[{...draft.scores[0],evidence:'manager-proof'}]}),{code:'evidence'});
  assert.throws(()=>env.mazarOrgSaveEvaluation({...draft,to:'2026-11-01'}),{code:'date'});
  assert.equal(batches.length,0);
  const saved=env.mazarOrgSaveEvaluation(draft);
  assert.equal(saved.score,'30.00');
  assert.equal(register.MZ_Org_Evaluations[0].Employee_ID,'E');
  assert.equal(batches[0].length,3);
  assert.throws(()=>env.mazarOrgIssueCorrection(saved.id,'employee-1','worker'),{code:'action'});
  ctx.db.files[0].driveId='';
  assert.throws(()=>env.mazarOrgApproveEvaluation(saved.id),{code:'evidence'});
  ctx.db.files[0].driveId='file';
  assert.equal(env.mazarOrgApproveEvaluation(saved.id).score,'30.00');
  const correction=env.mazarOrgIssueCorrection(saved.id,'employee-1','worker');
  assert.equal(env.mazarOrgIssueCorrection(saved.id,'employee-1','worker').taskId,correction.taskId);
  assert.equal(ctx.db.tasks.length,1);
  ctx.db.tasks[0].state='verified';
  assert.equal(env.mazarOrgEvaluationCorrections(saved.id)[0].state,'verified');
  const department=env.mazarOrgSaveEvaluation({...draft,employeeId:'',scores:[
    {indicatorId:'department-1',score:100,evidence:'manager-proof'},{indicatorId:'department-2',score:50,evidence:'proof'}]});
  assert.equal(department.score,'80.00');
});

test('organization browser RPC preserves every positional argument',async()=>{
  const page=readFileSync(new URL('../OrganizationChart.html',import.meta.url),'utf8');
  const calls=[];
  const run={withSuccessHandler(callback){this.callback=callback;return this;},withFailureHandler(){return this;},
    mazarOrgProfileLinks(...args){calls.push(args);this.callback({ready:true});},
    mazarOrgIssueCorrection(...args){calls.push(args);this.callback({id:'task'});}};
  const google={script:{run}};
  const env=vm.createContext({window:{google},google});
  vm.runInContext(page.slice(page.indexOf('function api('),page.indexOf('\nfunction toast(')),env);
  await env.api('mazarOrgProfileLinks','unit','position','employee');
  await env.api('mazarOrgIssueCorrection','evaluation','indicator','assignee');
  assert.deepEqual(calls,[['unit','position','employee'],['evaluation','indicator','assignee']]);
});

test('completion dashboard requires manager access and distinguishes missing names from unknown staffing',()=>{
  const {env,ctx,unit}=fixture();
  const row=env.mazarOrgCompletionRows_([unit],
    [{Position_ID:'P',Org_ID:'O',Approved_Count:'3'}, {Position_ID:'Q',Org_ID:'O',Approved_Count:''}],
    [{Employee_ID:'E',Position_ID:'P',Org_ID:'O',Job_Description:'Recorded'}],
    [{Org_ID:'O',Official_Wording:'Duty',Required_Data:'Report'}],ctx.db.units)[0];
  assert.equal(row.missingEmployees,2);
  assert.equal(row.unknownStaffing,true);
  assert.equal(row.missingResponsibilities,2);
  assert.equal(row.missingDocuments,1);
  ctx.user.role='expert';
  assert.throws(()=>env.mazarOrgCompletion(),{code:'access'});
});

test('official and operational charts place personnel under independent reporting lines',()=>{
  const page=readFileSync(new URL('../OrganizationChart.html',import.meta.url),'utf8');
  const env=vm.createContext({});
  vm.runInContext(page.slice(page.indexOf('function orgChartForest('),page.indexOf('function chartLabel(')),env);
  const units=[{Org_ID:'A'},{Org_ID:'B',Parent_ID:'A'}];
  const posts=[{Position_ID:'P',Org_ID:'A'},{Position_ID:'Q',Org_ID:'B',Reports_To_Position_ID:'P'}];
  const people=[{Employee_ID:'X',Org_ID:'A',Position_ID:'P'},
    {Employee_ID:'Y',Org_ID:'B',Position_ID:'Q',Supervisor_Employee_ID:'X'}];
  const parent=(tree,key)=>{
    for(const node of tree){
      if(node.children.some(child=>child.key===key))return node.key;
      const found=parent(node.children,key);
      if(found)return found;
    }
  };
  assert.equal(parent(env.orgChartForest(units,posts,people,'official'),'position:Q'),'position:P');
  assert.equal(parent(env.orgChartForest(units,posts,people,'official'),'employee:Y'),'position:Q');
  assert.equal(parent(env.orgChartForest(units,posts,people,'operational'),'employee:Y'),'employee:X');
  people[0].Supervisor_Employee_ID='Y';
  assert.equal(parent(env.orgChartForest(units,posts,people,'operational'),'employee:Y'),'unit:B');
});

test('supervisor writes reject self-reporting, circular reporting and missing managers',()=>{
  const {env}=fixture();
  const staff=[{Employee_ID:'E',Supervisor_Employee_ID:'F'},{Employee_ID:'F'}];
  assert.doesNotThrow(()=>env.mazarOrgValidateSupervisor_(staff,'NEW','E'));
  assert.throws(()=>env.mazarOrgValidateSupervisor_(staff,'F','E'),{code:'cycle'});
  assert.throws(()=>env.mazarOrgValidateSupervisor_(staff,'E','E'),{code:'cycle'});
  staff[1].Employment_Status='archived';
  assert.throws(()=>env.mazarOrgValidateSupervisor_(staff,'NEW','E'),{code:'supervisor'});
});

test('district intake distinguishes zero from blank and treats gaps as verification prompts',()=>{
  const {env}=fixture();
  const result=env.mzDistrictSourceFlags_({Homes:'8',Sanitation_Registered:'0',High_Rises:'4',Taxed_And_Visa:'5',Shops:'12',Licenses_Q1_Q2_1405:''});
  assert.equal(result.sanitation,8);
  assert.equal(result.tax,-1);
  assert.equal(result.licensing,null);
  assert.equal(result.inconsistent,true);
  assert.ok(result.missing.includes('Reported_Violations'));
});

test('district QR intake requires an active exact-unit account or manager',()=>{
  const {env,ctx,register,book}=fixture();
  register.MZ_Org_Units.push({Org_ID:'MZ-NAHIA-02',Name_Dari:'Two',Active:'TRUE'},
    {Org_ID:'MZ-NAHIA-03',Name_Dari:'Three',Active:'TRUE'});
  ctx.db.units.push({id:'U08-02',type:'district',active:'yes'},{id:'U08-03',type:'district',active:'yes'});
  ctx.user.role='department';ctx.user.unit='U08-02';
  assert.equal(env.mzDistrictIntakeScope_(ctx,book,'02').canonical.id,'U08-02');
  assert.throws(()=>env.mzDistrictIntakeScope_(ctx,book,'03'),{code:'access'});
  assert.throws(()=>env.mzDistrictIntakeScope_(ctx,book,'13'),{code:'district'});
  ctx.user.role='admin';
  assert.equal(env.mzDistrictIntakeScope_(ctx,book,'03').manager,true);
  ctx.db.units.at(-1).active='no';
  assert.throws(()=>env.mzDistrictIntakeScope_(ctx,book,'03'),{code:'district'});
});

test('field suggestions describe checks rather than confirming violations',()=>{
 const {env}=fixture();
 const a=env.mzDistrictSourceFlags_({Response_Status:'جواب ثبت شده',Homes:'9',Sanitation_Registered:'3',
   High_Rises:'8',Taxed_And_Visa:'5',Reported_Violations:'1'});
 assert.deepEqual(Array.from(a.checks.map(item=>item.key)),['evidence','sanitation','tax','violations']);
 const unanswered=env.mzDistrictSourceFlags_({Response_Status:'جواب ثبت نشده'});
 assert.deepEqual(Array.from(unanswered.checks.map(item=>item.key)),['receipt']);
});

test('verification suggestions create one authorized canonical task per response and check',()=>{
  const {env,ctx,register,batches}=fixture();
  const fakeEnvironment=env.mzStaffEnvironment_;
  const staff=readFileSync(new URL('../StaffWorkflow.gs',import.meta.url),'utf8');
  vm.runInContext(staff,env);
  env.mzStaffEnvironment_=fakeEnvironment;
  register.MZ_Org_Units.push({Org_ID:'MZ-NAHIA-02',Name_Dari:'ناحیه 2',Active:'TRUE'});
  ctx.db.units.push({id:'U08-02',type:'district',active:'yes'});
  const row={District_Key:'02',Response_ID:'DISTRESP-2',Version:'2',Response_Status:'جواب ثبت شده'};
  env.mzDistrictIntakeSheet_=()=>({});
  env.mzDistrictIntakeRows_=()=>[row];
  const request={district:'02',version:'2',check:'evidence',due:'2026-12-10'};
  assert.throws(()=>env.mazarDistrictVerificationTask({...request,version:'1'}),{code:'conflict'});
  assert.throws(()=>env.mazarDistrictVerificationTask({...request,check:'forged'}),{code:'check'});
  assert.throws(()=>env.mazarDistrictVerificationTask({...request,due:'invalid'}),{code:'date'});
  const first=env.mazarDistrictVerificationTask(request);
  assert.equal(env.mazarDistrictVerificationTask(request).id,first.id);
  assert.equal(ctx.db.tasks.length,1);
  assert.equal(ctx.db.tasks[0].snapshot.districtVerification.response,'DISTRESP-2');
  assert.equal(ctx.db.tasks[0].unit,'U08-02');
  assert.equal(batches.length,1);
  ctx.user.role='department';ctx.user.unit='U08-02';
  assert.throws(()=>env.mazarDistrictVerificationTask(request),{code:'access'});
});

test('shared theme is screen-only and attached to the existing five route outputs',()=>{
  const theme=readFileSync(new URL('../MunicipalTheme.html',import.meta.url),'utf8');
  const core=readFileSync(new URL('../server/MazarProductionCore.gs',import.meta.url),'utf8');
  assert.match(theme,/@media screen/);
  assert.match(theme,/@media print/);
  for(const name of ['DistrictIntake','TaskCenter','OrganizationChart','Workflow']){
    assert.ok(core.includes("mzThemeOutput_(out('"+name+"'"),name);
  }
  assert.ok(core.includes('mzThemeOutput_(center)'));
  new vm.Script(theme.match(/<script>([\s\S]*?)<\/script>/)[1]);
});

test('district submit recovers only the exact acknowledged successor without writing again',()=>{
  const {env,ctx,register}=fixture();
  register.MZ_Org_Units.push({Org_ID:'MZ-NAHIA-02',Name_Dari:'Two',Active:'TRUE'});
  ctx.db.units.push({id:'U08-02',type:'district',active:'yes'});
  const rows=[],writes=[];
  const sheet={getSheetId:()=>100};
  env.mzDistrictIntakeSheet_=()=>sheet;
  env.mzDistrictIntakeRows_=()=>rows;
  const headers=vm.runInContext('MZ_DISTRICT_RESPONSE_HEADERS_',env);
  env.Sheets.Spreadsheets.batchUpdate=({requests})=>{
    writes.push(requests);
    const cells=requests.find(request=>request.appendCells?.sheetId===100).appendCells.rows[0].values;
    rows.push(Object.fromEntries(headers.map((key,index)=>[key,cells[index]?.userEnteredValue?.stringValue||''])));
  };
  const req={District_Key:'02',Draft_Key:env.mzDistrictDraftKey_(ctx,'02'),Version:'0',Response_Status:'جواب ثبت شده',Source:'source',Shops:'18'};
  const first=env.mazarDistrictIntakeSave(req);
  assert.equal(first.version,'1');
  assert.equal(env.mazarDistrictIntakeSave({...req,Source:' source '}).id,first.id);
  assert.equal(writes.length,1);
  assert.throws(()=>env.mazarDistrictIntakeSave({...req,Shops:'19'}),{code:'conflict'});
  const conflict=env.mazarDistrictIntakeSync({...req,Shops:'19'});
  assert.equal(conflict.conflict,true);
  assert.equal(conflict.currentVersion,'1');
  assert.equal(env.mazarDistrictIntakeSync(req).id,first.id);
  assert.equal(writes.length,1);
  ctx.user.id='other-manager';
  assert.throws(()=>env.mazarDistrictIntakeSync(req),{code:'access'});
  assert.throws(()=>env.mazarDistrictIntakeSave(req),{code:'conflict'});
  const next=env.mazarDistrictIntakeSave({...req,Version:'1',Shops:'19'});
  assert.equal(next.version,'2');
  ctx.user.id='manager';
  const retry=env.mazarDistrictIntakeSync(req);
  assert.equal(retry.id,first.id);
  assert.equal(retry.version,'1');
  assert.equal(retry.currentVersion,'2');
  assert.equal(retry.replayed,true);
  assert.equal(rows.length,2);
  assert.equal(writes.length,2);
});
