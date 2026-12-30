import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import crypto from 'node:crypto';
import vm from 'node:vm';
import {patchLaw} from './overlay.mjs';
const source=readFileSync(new URL('./server.txt',import.meta.url),'utf8');
const panel=readFileSync(new URL('./panel.html',import.meta.url),'utf8');
const cols=['Law_ID','Document_Type','Official_Number','Issue_Date','Issuer','Title','Source_URLs','Source_Pages','Source_Review','Legal_Status','Review_Note'];
const ccols=['Clause_ID','Law_ID','Clause_Label','Original_Text','Reading_Status','Summary','Proposed_Scope','Proposed_Unit','Proposed_Task','Evidence_Required','Source_URL','Page_Reference','Notes'];
const acols=['Action_ID','Clause_ID','Kind','Occurred_At','Actor_ID','Note','Reference','Due_Date','Evidence_URL','Prior_Action_ID','Request_ID','Scope','Responsible_Unit','Task_ID'];
const doc='https://drive.google.com/file/d/SyntheticDecree/view';
class Sheet{
 constructor(rows){this.rows=structuredClone(rows);}
 getLastRow(){return this.rows.length;}getLastColumn(){return this.rows[0].length;}
 getRange(row,col,height,width){const sh=this;return {getDisplayValues(){return Array.from({length:height},(_,i)=>Array.from({length:width},(_,j)=>String(sh.rows[row+i-1]?.[col+j-1]??'')));},setNumberFormat(){return this;},setValues(values){assert.equal(row,sh.rows.length+1);assert.equal(col,1);assert.equal(width,14);assert.equal(height,1);sh.rows.push(values[0].map(v=>v.startsWith("'")?v.slice(1):v));return this;}};}
}
function runtime({force='UNVERIFIED',sourceReview='SOURCE_REVIEWED',reading='VERIFIED_TEXT',missing=false}={}){
 let role='admin',active='yes',locked=false,today='2026-12-30',reads=0,locks=0;
 const vals=new Map(),props={getProperty:k=>vals.get(k)||null,setProperty:(k,v)=>vals.set(k,v),setProperties:o=>Object.entries(o).forEach(([k,v])=>vals.set(k,v))};
 const law=new Sheet([cols,['LAW-01','decree','14','1445/1/1','Authority','Synthetic decree <img src=x onerror=x>',doc,'p. 1',sourceReview,force,'Synthetic source reviewed']]);
 const clauses=new Sheet([ccols,['LAW-01-C1','LAW-01','1','Exact synthetic text',reading,'Synthetic clause','Office records only','U01','collect records','signed evidence',doc,'p.1',''],['LAW-01-C2','LAW-01','2','', 'UNREADABLE','Unclear','','','','','','p.2','Require source']]);
 const actions=new Sheet([acols]);
 const tables={MZ_Law_Register:law,MZ_Law_Clauses:clauses,MZ_Law_Actions:actions};
 if(missing)delete tables.MZ_Law_Register;
 const book={getSheetByName(n){reads++;return tables[n]||null;}};
 const ctx=vm.createContext({unCheck_:(v,c)=>{if(!v)throw Object.assign(Error(c),{unity:c});},unContext_:()=>({book,props,prefix:'test.',today,admin:role==='admin',user:{id:role==='admin'?'ADMIN':'EXPERT',role,active},db:{units:[{id:'U01',name:'Office 1',state:'open'},{id:'U02',name:'Office 2',state:'open'}],tasks:[{id:'TSK-01',name:'office review',unit:'U01',owner:'EXPERT',state:'open'},{id:'TSK-02',name:'other office',unit:'U02',state:'open'},{id:'TSK-03',name:'draft task',unit:'U01',state:'draft'}]}}),unAdmin_:u=>u.role==='admin'&&u.active==='yes',unSha_:s=>crypto.createHash('sha256').update(s).digest('hex'),unMac_:(s,k)=>crypto.createHmac('sha256',k).update(s).digest('hex'),unDate_:d=>/^\d{4}-\d\d-\d\d$/.test(d)&&!Number.isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d,Utilities:{getUuid:()=>crypto.randomUUID()},SpreadsheetApp:{flush(){}},LockService:{getScriptLock:()=>({tryLock(){locks++;if(locked)return false;locked=true;return true;},releaseLock(){locked=false;}})}});
 vm.runInContext(source+'\n;globalThis.testRPC=mzLawRegisterRpc_;',ctx);
 const call=q=>JSON.parse(JSON.stringify(ctx.testRPC(q)));
 const list=()=>call({op:'urbanLawList'}),init=()=>call({op:'urbanLawConfigure'}),detail=(id='LAW-01-C1')=>call({op:'urbanLawClause',clauseId:id});
 const action=(a={})=>({op:'urbanLawAction',clauseId:'LAW-01-C1',kind:'reply',note:'official reply',reference:'No. 1',due:'',evidenceUrl:'',prior:'',expected:'',requestId:crypto.randomUUID(),scope:'',unit:'',taskId:'',...a});
 return {call,list,init,detail,action,law,clauses,actions,vals,tables,role:r=>role=r,active:a=>active=a,today:d=>today=d,reads:()=>reads,locks:()=>locks};
}
test('private roles, missing source, header-only source, read-only list without lock, manager setup',()=>{
 const r=runtime();r.role('department');assert.equal(r.list().code,'ACCESS');assert.equal(r.reads(),0);assert.equal(r.locks(),0);
 r.role('expert');assert.equal(r.init().code,'ACCESS');assert.equal(r.list().value.configured,false);
 r.active('no');assert.equal(r.list().code,'ACCESS');r.active('yes');r.role('admin');assert.equal(r.init().ok,true);
 const keys=[...r.vals.keys()];assert.equal(keys.length,2);assert.equal(r.init().ok,true);assert.deepEqual([...r.vals.keys()],keys);
 const locks=r.locks();assert.equal(r.list().value.documentCount,1);assert.equal(r.locks(),locks);
 assert.equal(runtime({missing:true}).list().value.available,false);
 const empty=runtime();empty.law.rows.splice(1);empty.clauses.rows.splice(1);const v=empty.list().value;assert.equal(v.documentCount,0);assert.equal(v.summary.total,0);
});
test('unconfirmed force and unreadable text cannot become application tasks or closure; no source modifications',()=>{
 const r=runtime();r.init();
 assert.equal(r.list().value.summary.byStatus.SOURCE_OR_LEGAL_REVIEW_PENDING,2);
 let a=r.action({kind:'review_applicable',scope:'Office documents',unit:'U01',evidenceUrl:doc});
 assert.equal(r.call(a).code,'LAW_SOURCE_REVIEW');
 const before=JSON.stringify([r.law.rows,r.clauses.rows]);
 r.role('expert');const f=r.action({kind:'followup',note:'=literal formula',reference:'',due:'2026-12-30'});
 let x=r.call(f);assert.equal(x.ok,true);let id=x.value.actionId;assert.equal(r.actions.rows[1][5],'=literal formula');
 assert.equal(r.call(f).value.replayed,true);assert.equal(r.actions.rows.length,2);
 assert.equal(r.call({...f,note:'modified'}).code,'CONFLICT');
 assert.equal(r.call(r.action({kind:'followup',expected:id,due:'2027-01-01'})).code,'FOLLOWUP_EXISTS');
 assert.equal(r.list().value.summary.dueToday,1);r.today('2026-12-31');assert.equal(r.list().value.summary.overdue,1);
 const ev=r.call(r.action({kind:'evidence',expected:id,evidenceUrl:doc}));assert.equal(ev.ok,true);
 r.role('admin');assert.equal(r.call(r.action({kind:'approve_scope',reference:'',expected:ev.value.actionId,prior:ev.value.actionId})).code,'EVIDENCE_REQUIRED');
 assert.equal(r.list().value.summary.scopedApproved,0);assert.equal(JSON.stringify([r.law.rows,r.clauses.rows]),before);
});
test('source verification follow-up can have a manager-assigned municipal unit without implying legal enforcement',()=>{
 const r=runtime();r.init();r.role('expert');
 assert.equal(r.call(r.action({kind:'followup',unit:'U01',reference:''})).code,'LAW_UNIT_REQUIRED');
 r.role('admin');const f=r.call(r.action({kind:'followup',unit:'U01',reference:'',note:'Request complete original and legal applicability confirmation'}));
 assert.equal(f.ok,true);const d=r.detail().value.row;assert.equal(d.followup.unit,'U01');assert.equal(d.followup.verificationOnly,true);
 assert.equal(d.status,'SOURCE_OR_LEGAL_REVIEW_PENDING');assert.equal(r.list().value.summary.scopedApproved,0);
});
test('explicit authority evidence and manager scope review; expert cannot approve; valid linked task and source-bound closure',()=>{
 const r=runtime({force:'IN_FORCE_CONFIRMED'});r.init();
 assert.equal(r.detail().value.row.status,'SCOPE_REVIEW_PENDING');
 assert.equal(r.call(r.action({kind:'review_applicable',scope:'Office 1 only',unit:'U01',evidenceUrl:'javascript:evil'})).code,'INVALID');
 assert.equal(r.call(r.action({kind:'review_applicable',scope:'Office 1 only',unit:'fake',evidenceUrl:doc})).code,'LAW_UNIT_REQUIRED');
 r.role('expert');assert.equal(r.call(r.action({kind:'review_applicable',scope:'Office 1 only',unit:'U01',evidenceUrl:doc})).code,'ACCESS');
 r.role('admin');
 const review=r.call(r.action({kind:'review_applicable',scope:'Office 1 only',unit:'U01',evidenceUrl:doc}));assert.equal(review.ok,true);const rr=review.value.actionId;
 assert.equal(r.detail().value.row.status,'APPLICABLE_SCOPE_PENDING_EVIDENCE');
 assert.equal(r.call(r.action({kind:'link_task',reference:'',taskId:'TSK-02',expected:rr})).code,'LAW_TASK_REQUIRED');
 assert.equal(r.call(r.action({kind:'link_task',reference:'',taskId:'TSK-03',expected:rr})).code,'LAW_TASK_REQUIRED');
 const link=r.call(r.action({kind:'link_task',reference:'',taskId:'TSK-01',expected:rr}));assert.equal(link.ok,true);
 assert.equal(r.detail().value.row.taskId,'TSK-01');
 assert.equal(r.call(r.action({kind:'approve_scope',reference:'',expected:link.value.actionId,prior:rr})).code,'EVIDENCE_REQUIRED');
 r.role('expert');const ev=r.call(r.action({kind:'evidence',evidenceUrl:doc,expected:link.value.actionId}));assert.equal(ev.ok,true);
 const apr=r.action({kind:'approve_scope',reference:'',prior:ev.value.actionId,expected:ev.value.actionId});
 assert.equal(r.call(apr).code,'ACCESS');r.role('admin');const close=r.call(apr);assert.equal(close.ok,true);
 assert.equal(r.detail().value.row.status,'SCOPED_EVIDENCE_APPROVED');assert.equal(r.detail().value.row.scope,'Office 1 only');
 assert.equal(r.list().value.summary.scopedApproved,1);
 assert.equal(r.call(r.action({expected:close.value.actionId})).code,'CLOSED');
 // Editing even a source detail invalidates its prior review and verified scope, never the original log.
 r.clauses.rows[1][3]='New source wording';assert.equal(r.detail().value.row.stale,true);assert.equal(r.detail().value.row.status,'SCOPE_REVIEW_PENDING');assert.equal(r.list().value.summary.scopedApproved,0);
 assert.equal(r.detail().value.history.length,4);
 assert.equal(r.call(r.action({kind:'approve_scope',reference:'',prior:ev.value.actionId,expected:close.value.actionId})).code,'EVIDENCE_REQUIRED');
 const revised=r.call(r.action({kind:'review_applicable',scope:'New review',unit:'U01',evidenceUrl:doc,expected:close.value.actionId}));assert.equal(revised.ok,true);assert.equal(r.detail().value.row.status,'APPLICABLE_SCOPE_PENDING_EVIDENCE');
});
test('not applicable is explicit scoped review, never counted as approved execution; reopening removes prior evidence approval',()=>{
 const r=runtime({force:'IN_FORCE_CONFIRMED'});r.init();
 const na=r.call(r.action({kind:'review_not_applicable',scope:'Office review only',unit:'',evidenceUrl:doc}));assert.equal(na.ok,true);
 assert.equal(r.detail().value.row.status,'NOT_APPLICABLE_APPROVED');assert.equal(r.list().value.summary.scopedApproved,0);
 const rev=r.call(r.action({kind:'review_applicable',scope:'Office 1 only',unit:'U01',evidenceUrl:doc,expected:na.value.actionId}));assert.equal(rev.ok,true);
 const e=r.call(r.action({kind:'reply',evidenceUrl:doc,expected:rev.value.actionId}));assert.equal(e.ok,true);
 const a=r.call(r.action({kind:'approve_scope',reference:'',expected:e.value.actionId,prior:e.value.actionId}));assert.equal(a.ok,true);
 const reopen=r.call(r.action({kind:'reopen_scope',reference:'',expected:a.value.actionId,prior:a.value.actionId}));assert.equal(reopen.ok,true);assert.equal(r.detail().value.row.status,'APPLICABLE_SCOPE_PENDING_EVIDENCE');
});
test('duplicate source ids and orphan clauses fail closed; unsigned/tampered/deleted action chain fails closed',()=>{
 const d=runtime();d.law.rows.push(d.law.rows[1].slice());assert.equal(d.list().code,'LAW_SCHEMA');
 const o=runtime();o.clauses.rows[1][1]='missing-law';assert.equal(o.list().code,'LAW_SCHEMA');
 const z=runtime();z.actions.rows.push(Array(14).fill('tampered'));assert.equal(z.init().code,'LAW_ACTION_LOG');
 const r=runtime();r.init();r.call(r.action());r.actions.rows[1][5]='tampered';assert.equal(r.list().code,'LAW_ACTION_LOG');
 const x=runtime();x.init();x.call(x.action());x.actions.rows.pop();assert.equal(x.list().code,'LAW_ACTION_LOG');
 const h=runtime();h.law.rows[1][6]='javascript:evil';assert.equal(h.list().code,'LAW_SCHEMA');
});
test('server and UI syntax; no unsafe DOM injection; guarded route patch preserves other routes; idempotent patch',()=>{
 new vm.Script(source);assert.doesNotMatch(source,/\|\|=|&&=|\?\?=|\?\.|\?\?/);
 for(const m of panel.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
 assert.doesNotMatch(panel,/\.innerHTML\s*=/);assert.match(panel,/crypto\.getRandomValues/);
 const shell=`<script>/* MZ_AUDIT_ORDERS_V165 */ const nav=[[],[]];
 const pages=nav.flatMap(x=>x);
 function filter(items){return items.filter(([id])=>(!['admin','annualplan'].includes(id)||isAdmin())&&(id!=='auditorders'||mzAuditClientAllowed()))}
 function liveScreen(){return 'untouched'}
 function render(){
 if(embedded&&data&&page==='home'&&$('muicRoot')&&window.MazarUrban) {}
 document.querySelector('#muDesk[open],#muAuditOrderDialog[open]');
 }
 </script>`;
 const files={'MazarUrbanUI.html':'<script>/* MZ_AUDIT_ORDERS_V165 */</script>','MazarUrban.js':'// MZ_AUDIT_ORDERS_V165','UnityCore.js':'// MZ_AUDIT_ORDERS_V165\nfunction unityRpc(request){return "untouched";}','Asifa.html':shell,'Asips.html':shell,'Asien.html':shell};
 const patched=patchLaw(files,source,panel);
 assert.match(patched['Asifa.html'],/lawregister/);assert.match(patched['Asifa.html'],/#muLawClauseDialog\[open\]/);assert.match(patched['Asifa.html'],/return 'untouched'/);
 assert.match(patched['UnityCore.js'],/return "untouched"/);assert.equal(patchLaw(patched,source,panel),patched);
 assert.throws(()=>patchLaw({...files,'Asifa.html':files['Asifa.html'].replace('const pages=nav.flatMap','const pages=nav.map')},source,panel));
});
