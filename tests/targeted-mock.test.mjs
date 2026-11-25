import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const check=(v,m)=>{if(!v)throw Error(m);};
async function scenario(call){
 const p=(await call('unifiedCenterRecords','projects')).rows[0],old=await call('workflowHubCreateFieldForm',{category:'project',projectId:p.id}),defaults=(await call('mzMockGetTemplate','project')).questions;
 const edited=(await call('mzMockSaveTemplate',{category:'project',questions:[{...defaults[0],text:'revised',max:10},{text:'additional',max:5}]})).questions;
 check(edited[0].id===defaults[0].id,'stable ID');check((await call('workflowHubChecklistDossier',old.serial)).questions.length===defaults.length,'snapshot');
 const fresh=await call('workflowHubCreateFieldForm',{category:'project',projectId:p.id});check(fresh.questions[0].text==='revised','template');
 const f=await call('workflowHubChecklistDossier',fresh.serial);check(f.form.Project_ID===p.id&&f.form.Target_Entity===p.title,'prefill');
 const reject=async(n,...a)=>{let rejected=false;try{await call(n,...a);}catch{rejected=true;}check(rejected,n+' should reject');};
 await reject('mazarSaveFormQuestions',{serial:fresh.serial,questions:[]});await reject('workflowHubSubmitFieldForm',{serial:fresh.serial,answers:[{questionId:'unknown',score:0}]});
 await call('workflowHubSubmitFieldForm',{serial:fresh.serial,answers:[{questionId:edited[0].id,score:2}],observations:'test'});
 const rows=(await call('mzMockProjectRelated',p.id)).rows;check(rows.some(r=>r.kind==='findings'&&r.state==='draft')&&rows.some(r=>r.kind==='tasks'&&r.state==='draft'),'draft chain');
 const ins=rows.find(r=>r.kind==='inspections'),detail=await call('unifiedCenterDossier','inspections',ins.id);
 await call('unifiedCenterAction',{action:'return',kind:'inspections',id:ins.id,rev:detail.rev,note:'test'});
 await call('workflowHubSubmitFieldForm',{serial:fresh.serial,answers:[{questionId:edited[0].id,score:1}],observations:'test'});
 check((await call('mzMockProjectRelated',p.id)).rows.length===rows.length,'no duplicate');
 await call('mzMockRole','USER');await reject('mzMockSaveTemplate',{category:'project',questions:edited});await reject('unifiedCenterUpdate',{kind:'projects',id:p.id,rev:1,data:{title:'blocked'}});
 await call('mzMockRole','MAYOR');await reject('workflowHubCreateFieldForm',{category:'project',projectId:p.id});
 await call('mzMockRole','ADMIN');const before=await call('unifiedCenterDossier','projects',p.id);await call('unifiedCenterUpdate',{kind:'projects',id:p.id,rev:before.rev,data:{title:'edited',state:'archived'}});const after=await call('unifiedCenterDossier','projects',p.id);check(after.title==='edited'&&after.state===before.state,'protected fields');
}
for(const file of ['UnifiedCenter.html','Workflow.html'])test(file+' targeted mock workflow',async()=>{const html=readFileSync(new URL('../client/'+file,import.meta.url),'utf8');const at=html.indexOf("var KEY='mz-preview-office-v2-targeted-mock'");check(at>0,'mock engine');const store=new Map(),context={console,URLSearchParams,Intl,Date,Promise,location:{href:'http://localhost/client/'+file,origin:'http://localhost',search:''},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},document:{body:null,addEventListener(){}}};context.window=context;vm.createContext(context);vm.runInContext(html.slice(html.lastIndexOf('<script>',at)+8,html.indexOf('</script>',at)),context);await scenario((n,...a)=>new Promise((res,rej)=>context.google.script.run.withSuccessHandler(res).withFailureHandler(e=>rej(Error(e.message)))[n](...a)));});
