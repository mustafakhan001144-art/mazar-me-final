import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
const source=readFileSync(new URL('./server.txt',import.meta.url),'utf8');
const panel=readFileSync(new URL('./panel.html',import.meta.url),'utf8');
const overlay=readFileSync(new URL('./overlay.mjs',import.meta.url),'utf8');
const rawId='SYNTHETIC_AUDIT_WORKBOOK_012345';
class Sheet{
 constructor(rows){this.rows=structuredClone(rows);}
 getLastRow(){return this.rows.length;}
 getLastColumn(){return this.rows[0].length;}
 getRange(row,col,height,width){
  const self=this;return {getDisplayValues(){return Array.from({length:height},(_,i)=>Array.from({length:width},(_,j)=>String(self.rows[row-1+i]?.[col-1+j]??'')));},setNumberFormat(){return this;},setValues(values){assert.equal(row,self.rows.length+1);assert.equal(col,1);assert.equal(height,1);assert.equal(width,12);self.rows.push(values[0].map(v=>v.startsWith("'")?v.slice(1):v));return this;}};
 }
}
function runtime(){
 let role='admin',active='yes',locked=false,opens=0,now='2026-12-29';const props=new Map();
 const context={config:{book:'MASTER'},user:{id:'A',role:'admin',active:'yes'},today:now,admin:true,props:{getProperty:k=>props.get(k)||null,setProperty:(k,v)=>props.set(k,v),setProperties:p=>Object.entries(p).forEach(([k,v])=>props.set(k,v))}};
 let book={};
 const ctx=vm.createContext({unCheck_:(ok,code)=>{if(!ok)throw Object.assign(Error(code),{unity:code});},unDate_:d=>/^\d{4}-\d\d-\d\d$/.test(d)&&!Number.isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d,unAdmin_:u=>u.role==='admin'&&u.active==='yes',unContext_:()=>({...context,today:now,admin:role==='admin',user:{id:role==='admin'?'A':'E',role,active}}),unMac_:(s,k)=>crypto.createHmac('sha256',k).update(s).digest('hex'),Utilities:{getUuid:()=>crypto.randomUUID()},SpreadsheetApp:{openById(id){opens++;assert.equal(id,rawId);return book;},flush(){}},LockService:{getScriptLock:()=>({tryLock(){if(locked)return false;locked=true;return true;},releaseLock(){locked=false;}})}});
 vm.runInContext(source+'\n;globalThis.maTest={cols:MA_COLS_,log:MA_LOG_COLS_,rpc:mzAuditOrdersRpc_,orderId:maOrderId_,presentation:maPresentation_};',ctx);
 const fn=ctx.maTest;
 const digits=n=>String(n).replace(/\d/g,c=>'۰۱۲۳۴۵۶۷۸۹'[Number(c)]);
 let normal=[];
 for(const [rep,count] of [['54321',48],['6789',34]])for(let i=1;i<=count;i++){
  const group=rep==='6789'&&i===33?['اول','دوم']:[''];
  for(const part of group){let r=Array(22).fill('');r[0]=String(normal.length+1);r[1]='۱۴۰۲';r[2]=digits(i);r[3]=digits(i)+(part?' ('+part+')':'');r[4]='Synthetic <img src=x onerror=alert(1)> '+i;r[5]=normal.length===0?'تطبیق شده (طبق جوابیه)':'تطبیق نشده (فاقد سند)';r[7]='سند اجراآت تطبیقی در فولدر ارسالی یافت نشد.';r[8]='Synthetic instruction '+i;r[9]='Office';r[15]='مکتوب '+digits(rep)+' مورخ ۱۴۴۸/۲/۲۲';normal.push(r);}
 }
 const sourceSheet=new Sheet([Array.from(fn.cols),...normal]),logSheet=new Sheet([Array.from(fn.log)]);
 book={getSheetByName:n=>n==='فهرست جامع سفارشات'?sourceSheet:n==='MZ_Audit_Actions'?logSheet:null};
 const call=q=>JSON.parse(JSON.stringify(fn.rpc(q)));
 const config=()=>call({op:'urbanAuditConfigure',workbook:rawId});
 const get=()=>call({op:'urbanAuditOrders'});
 const action=(fields={})=>({op:'urbanAuditAction',orderId:'AUD-54321-01',kind:'reply',note:'official answer',reference:'Number 1',due:'',evidenceUrl:'',prior:'',expected:'',requestId:crypto.randomUUID(),...fields});
 return {call,config,get,action,props,sourceSheet,logSheet,fn,setRole:r=>role=r,setActive:a=>active=a,getOpens:()=>opens,setNow:d=>now=d};
}
test('read identity before opening a private source; configure is manager-only',()=>{
 const r=runtime();r.setRole('department');assert.equal(r.get().code,'ACCESS');assert.equal(r.getOpens(),0);
 r.setRole('leadership');assert.equal(r.call({op:'urbanAuditSummary'}).code,'ACCESS');assert.equal(r.getOpens(),0);
 r.setRole('expert');assert.equal(r.config().code,'ACCESS');assert.equal(r.get().value.configured,false);
 r.setActive('no');assert.equal(r.get().code,'ACCESS');r.setActive('yes');r.setRole('admin');
 assert.equal(r.config().ok,true);assert.equal(r.props.get('MZ_AUDIT_WORKBOOK_ID'),rawId);
 assert.equal(r.call({op:'urbanAuditConfigure',workbook:'OTHER_VALID_WORKBOOK_IDENTIFIER_123'}).code,'CONFIG');
 r.setRole('expert');assert.equal(r.get().value.manager,false);assert.equal(r.get().value.rows.length,83);
});
test('83 exact unique orders, duplicate 33 distinct, source text not an unsupported negative',()=>{
 const r=runtime();r.config();const p=r.get().value;
 assert.equal(p.rows.length,83);assert.equal(new Set(p.rows.map(x=>x.id)).size,83);
 assert.equal(p.rows.find(x=>x.id==='AUD-6789-33-A').order,'۳۳ (اول)');assert.equal(p.rows.find(x=>x.id==='AUD-6789-33-B').order,'۳۳ (دوم)');
 assert.equal(p.summary.total,83);assert.equal(p.summary.byStatus['نیازمند تکمیل معلومات'],82);assert.equal(p.summary.byStatus['تطبیق شده (طبق جوابیه)'],1);
 assert.equal(p.rows[0].implementation,'معلومات اجراآت نیازمند تکمیل است.');
 assert.equal(r.fn.presentation('سند اجراآت تطبیقی در فولدر ارسالی یافت نشد.\nجوابیه رسیده'), 'جوابیه رسیده');
 assert.equal(r.fn.presentation('سند تکمیل قرارداد/تصفیۀ مقروضیت در فولدر اجراآت موجود نیست.'),'تکمیل قرارداد و تصفیۀ مقروضیت نیازمند تثبیت است.');
 assert.equal(r.fn.presentation('سطر چاپی مخدوش؛ مقابله شود'),'جزئیات نیازمند تثبیت');
 const summary=r.call({op:'urbanAuditSummary'}).value;assert.equal(summary.summary.total,83);assert.equal('rows' in summary,false);
 const bad=runtime();bad.sourceSheet.rows[2][3]=bad.sourceSheet.rows[1][3];assert.equal(bad.config().code,'SCHEMA');
});
test('append only, idempotency, follow-up uniqueness, stale request and due alert, manager closed with evidence',()=>{
 const r=runtime();r.config();const orig=JSON.stringify(r.sourceSheet.rows);r.setRole('expert');
 const first=r.action({kind:'followup',note:'=literal formula',reference:'',due:'2026-12-29'});
 let x=r.call(first);assert.equal(x.ok,true);const f=x.value.action.actionId;assert.equal(r.logSheet.rows[1][5],'=literal formula');
 assert.equal(r.call(first).value.replayed,true);assert.equal(r.logSheet.rows.length,2);
 assert.equal(r.call({...first,note:'different'}).code,'CONFLICT');
 assert.equal(r.call(r.action({kind:'followup',due:'2026-12-30',expected:f})).code,'FOLLOWUP_EXISTS');
 assert.equal(r.call(r.action()).code,'CONFLICT');
 assert.equal(r.get().value.summary.followups,1);assert.equal(r.get().value.summary.today,1);r.setNow('2026-12-30');assert.equal(r.get().value.summary.overdue,1);
 assert.equal(r.call(r.action({kind:'evidence',expected:f,evidenceUrl:'javascript:evil'})).code,'INVALID');
 let evidence=r.call(r.action({kind:'evidence',expected:f,evidenceUrl:'https://drive.google.com/file/d/Synthetic/view'}));assert.equal(evidence.ok,true);let eid=evidence.value.action.actionId;
 const approve=r.action({kind:'approve',reference:'',expected:eid,prior:eid});assert.equal(r.call(approve).code,'ACCESS');
 r.setRole('admin');let a=r.call(approve);assert.equal(a.ok,true);
 assert.equal(r.get().value.summary.approved,1);assert.equal(r.get().value.summary.followups,0);
 assert.equal(r.get().value.rows[0].status,'تطبیق شده (تأیید آمر)');
 assert.equal(r.get().value.rows[0].sourceStatus,'تطبیق شده (طبق جوابیه)');
 assert.equal(r.call(r.action({expected:a.value.action.actionId})).code,'CLOSED');
 assert.equal(r.call(r.action({kind:'reopen',reference:'',expected:a.value.action.actionId,prior:a.value.action.actionId})).ok,true);
 assert.equal(r.get().value.summary.approved,0);assert.equal(r.get().value.rows[0].status,'تطبیق شده (طبق جوابیه)');
 assert.equal(r.call({op:'urbanAuditHistory',orderId:'AUD-54321-01'}).value.history.length,4);
 assert.equal(JSON.stringify(r.sourceSheet.rows),orig);
});
test('tampered action and deletion fail closed; staff cannot close or edit',()=>{
 const r=runtime();r.config();r.setRole('expert');const x=r.call(r.action({kind:'followup',reference:'',due:''}));assert.equal(x.ok,true);const id=x.value.action.actionId;
 assert.equal(r.call(r.action({kind:'close_followup',reference:'',expected:id,prior:id})).code,'ACCESS');
 r.setRole('admin');assert.equal(r.call(r.action({kind:'close_followup',reference:'',expected:id,prior:id})).ok,true);assert.equal(r.get().value.summary.followups,0);assert.equal(r.get().value.summary.approved,0);
 r.logSheet.rows[1][5]='tampered';assert.equal(r.get().code,'AUDIT_LOG');
 const d=runtime();d.config();d.call(d.action());d.logSheet.rows.pop();assert.equal(d.get().code,'AUDIT_LOG');
});
test('server source parser compatibility and safe DOM',()=>{
 new vm.Script(source);
 assert.doesNotMatch(source,/\|\|=|&&=|\?\?=|\?\.|\?\?/);
 for(const m of panel.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
 assert.doesNotMatch(panel,/\.innerHTML\s*=/);
 assert.match(overlay,/MZ_WORKSPACE_ANALYTICS_164/);
 assert.match(overlay,/mzAuditClientAllowed/);
 assert.match(panel,/crypto\.getRandomValues/);
});

test('only the explicitly approved final approval header alias is accepted, without source mutation',()=>{
 const r=runtime();r.sourceSheet.rows[0][21]='تصدیق نهایی آمر تفتیش ✓';const before=JSON.stringify(r.sourceSheet.rows);
 assert.equal(r.config().ok,true);assert.equal(r.get().value.rows.length,83);assert.equal(JSON.stringify(r.sourceSheet.rows),before);
 const bad=runtime();bad.sourceSheet.rows[0][21]='Unrelated';assert.equal(bad.config().code,'SCHEMA');
 const bad2=runtime();bad2.sourceSheet.rows[0][20]='Unrelated';assert.equal(bad2.config().code,'SCHEMA');
});
