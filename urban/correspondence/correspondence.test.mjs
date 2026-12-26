import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const path=process.env.V139_CANDIDATE;
const router=fs.readFileSync(path+'/AsiRouter.html','utf8');
const loader=router.slice(router.indexOf(' async function loadAuthority(el)'),router.indexOf(' function extra(p,d,z)'));
class Node {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.hidden=false;this.isConnected=true;this.value='';this.textContent='';}
 append(...xs){this.children.push(...xs)}replaceChildren(...xs){this.children=xs}
 insertBefore(n,b){this.children.splice(this.children.indexOf(b),0,n)}
 setAttribute(){} scrollIntoView(){} remove(){this.removed=true}
 find(fn){return this.children.flatMap(x=>[...(fn(x)?[x]:[]),...x.find(fn)])}
}
function data(){return {directory:[{id:'U01',name:'ناحیه ۱'},{id:'U02',name:'ناحیه ۲'}],letterCount:2,instructionCount:3,letters:[
 {Authority_ID:'A1',Letter_Record_ID:'L1',Official_Number:'۲۲',Source_Type:'archive',Issue_Date:'1448/07/01',Subject:'Test A',Responsible_Unit:'ناحیه ۱',Status:'نیازمند تثبیت',sources:[{id:'P1',url:'https://drive.google.com/file/d/abc123/view',status:'matched'},{id:'BAD',url:'javascript:alert(1)'}],instructions:[{Instruction_ID:'I1',Responsible_Unit:'ناحیه ۱',Task_Record_ID:'T1'},{Instruction_ID:'I2',Responsible_Unit:'ناحیه ۲'}]},
 {Authority_ID:'A2',Official_Number:'11',Source_Type:'archive',Issue_Date:'1448/07/02',Subject:'Test B',Responsible_Unit:'unknown',Status:'open',instructions:[{Instruction_ID:'I3',Responsible_Unit:'ناحیه ۲'}]}
]}}
async function run(){
 const el=new Node('section'),body=new Node('body'),calls=[];
 const ordinary=[{id:'L1',number:'۲۲',title:'linked',unit:'ناحیه ۱',state:'open'},{id:'L2',number:'11',title:'same number different original',unit:'U02',unitId:'U02',direction:'outgoing',state:'open',issue:'2026-12-20'},{id:'DEMO-LETTER',number:'DEMO',title:'demo',state:'open'}];
 const win={print(){calls.push(['print',body.children.at(-1)])}};
 const load=new Function('generation','profile','localeKey','tr','timeout','call','failure','document','open','window',loader+';return loadAuthority')(1,{live:{account:{id:'test',role:'admin'}}},'fa',fa=>fa,x=>x,
 async(name)=>name==='unityRpc'?{ok:true,value:data()}:{kind:'letters',total:3,next:null,rows:ordinary},(_,e)=>{throw e},{createElement:tag=>new Node(tag),body},(...args)=>calls.push(args),win);
 await load(el);return {el,body,calls};
}
test('register excludes demo, preserves explicit link and separately numbered record, sorts by calendars',async()=>{
 const {el}=await run();assert.equal(el.find(x=>x.dataset.authorityId&&x.tag==='tr').length,2);
 assert.equal(el.find(x=>x.dataset.ordinaryId&&x.tag==='tr').length,1);
 const rows=el.find(x=>x.tag==='tr'&&(x.dataset.authorityId||x.dataset.ordinaryId));
 assert.deepEqual(rows.map(x=>x.dataset.authorityId||x.dataset.ordinaryId),['L2','A2','A1']);
});
test('interactive department chart filters each clause, print matches exactly; source links validated',async()=>{
 const {el,calls}=await run();
 const bar=el.find(x=>x.dataset.departmentBar==='org:U02')[0];assert(bar);bar.onclick();
 const rows=el.find(x=>x.tag==='tr'&&(x.dataset.authorityId||x.dataset.ordinaryId));
 assert.equal(rows.length,3); // A1 instruction, A2 instruction, L2 parent
 el.find(x=>x.tag==='button'&&x.textContent==='چاپ فهرست فلترشده')[0].onclick();
 const printed=calls.find(c=>c[0]==='print')[1];
 assert.equal(printed.find(x=>x.tag==='tbody')[0].children.length,5); // three letters, two matching instructions
 el.find(x=>x.tag==='button'&&x.textContent==='۲۲')[0].onclick();
 assert.equal(el.find(x=>x.dataset.relationshipGraph==='1').length,1);
 assert.equal(el.find(x=>x.tag==='a').length,1);
 el.find(x=>x.tag==='button'&&x.textContent==='مشاهده وظیفه مرتبط')[0].onclick();
 assert.deepEqual(calls.at(-1),['center',{kind:'tasks',id:'T1'}]);
});
test('source projection is read-only, only linked Drive URLs, no raw OCR or personnel data',()=>{
 const core=fs.readFileSync(path+'/UnityCore.js','utf8');
 const p=['Authority_ID','Source_Type','Official_Number','Issue_Date','Received_Date','Issuer','Signer','Subject','Details','Responsible_Unit','Owner','Letter_Record_ID','Letter_Serial','Status'];
 const i=['Instruction_ID','Authority_ID','Clause_No','Subject','Details','Responsible_Unit','Owner','Deadline','Status','Decision_Record_ID','Decision_Serial','Task_Record_ID','Reply_Reference','Missing_Documents','Corrective_Action','Evidence_Note','Manager_Closure_Note'];
 const ph=['Source_Page_ID','Source_URL','Authority_ID','Link_Status','OCR_Status','OCR_Raw_Text'];
 const tables={Authority_Register:[p,['A1']],Authority_Instructions:[i,['I1','A1']],Authority_Source_Pages:[ph,['P1','https://drive.google.com/file/d/abc123/view','A1','linked','unverified','RAW PRIVATE'],['P2','https://evil.test','A1'],['P3','https://drive.google.com/file/d/abc123/view','ORPHAN']]};
 const ctx={admin:true,user:{role:'admin'},db:{units:[{id:'U01',name:'department',phone:'PRIVATE PHONE'}]},book:{getSheetByName:name=>tables[name]?{getDataRange:()=>({getDisplayValues:()=>structuredClone(tables[name])})}:null}};
 const c=vm.createContext({ctx});vm.runInContext(core,c);
 const before=JSON.stringify(tables),v=vm.runInContext('unAuthority_(ctx)',c);
 assert.equal(v.letters[0].sources.length,1);assert.equal(v.directory.length,1);assert.doesNotMatch(JSON.stringify(v),/RAW PRIVATE|PRIVATE PHONE|evil.test|ORPHAN/);
 assert.equal(JSON.stringify(tables),before);
});
