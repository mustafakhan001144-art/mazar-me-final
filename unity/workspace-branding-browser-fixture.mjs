import {runtime} from './workspace-branding-runtime.mjs';
const c=runtime(),{db,user,now}=c.ctx;
const p={id:'P1',state:'open',rev:1,unit:'U',name:'P1 · QA',budget:100,planned:50,verified:20,reported:30,phase:'active',due:'2027-01-01'};
db.projects.push(p);
const refs=Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0'));
const live={at:now.now,today:now.today,account:user,admin:true,roles:{admin:1,expert:2},records:[],
 executive:c.unityExecutive_(c.ctx),offices:[],operational:[],indicators:[],evaluations:[],
 districtBoard:{rows:refs.map(key=>({key,name:'N'+key,values:{},quality:'—'})),statistics:[]}};
const modules=Object.fromEntries(['center','tasks','workflow','organization','section05'].map(k=>[k,c.asiModule(k)]));
const responses={unityRpc:{ok:true,value:live},unifiedCenterBootstrap:c.unifiedCenterBootstrap(),unifiedCenterDossier:c.unifiedCenterDossier('projects','P1')};
const serial='FRM-1405-0001',url=c.workflowHubSafeInternalUrl_('unified=1&staffForm='+serial);
const template=c.mzStaffTemplates_()[0];
const form={Form_Serial:serial,Form_Category:'project',Target_Entity:p.name,Responsible_Unit:p.unit,Project_Record_ID:p.id,
 Scheduled_Date:now.today,Assigned_To:user.id,Status:'چاپ شده',Location:'QA',Purpose:template.name,QR_Target:url,
 Questions_JSON:JSON.stringify({version:1,staff:{category:'project',label:template.name},questions:template.questions.slice(0,2)})};
c.mzStaffReadContext_=()=>c.ctx;c.mzIntelConfig_=()=>({});c.workflowHubSettings_=()=>({});
c.workflowHubRows_=(_,k)=>k==='Inspection_Forms_Master'?[form]:[];
responses.mazarStaffBootstrap=c.mazarStaffBootstrap();responses.mazarStaffForm=c.mazarStaffForm(serial);
responses.unityFormOutput={recorded:true};responses.mazarTaskCenter=c.mazarTaskCenter();
const parents=Array.from({length:45},(_,i)=>({Authority_ID:'QA-A'+i,Official_Number:'QA-'+i,Subject:'موضوع آزمایش '+i,Source_Type:i<16?'followup':'archive',Status:'نیازمند تثبیت',instructions:[]}));
for(let i=0;i<112;i++)parents[i%45].instructions.push({Instruction_ID:'QA-I'+i,Subject:'مورد '+i});
responses.authority={ok:true,value:{letters:parents,letterCount:45,instructionCount:112}};
process.stdout.write(JSON.stringify({shell:c.asiShell_().html,modules,responses}));

