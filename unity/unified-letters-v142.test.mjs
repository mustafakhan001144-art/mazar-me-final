import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const router=fs.readFileSync(process.env.V139_CANDIDATE+'/AsiRouter.html','utf8');
const loader=router.slice(router.indexOf(' async function loadAuthority(el)'),router.indexOf(' function extra(p,d,z)'));
class Node {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.hidden=false;this.isConnected=true;this.value='';this.textContent='';}
 append(...args){this.children.push(...args)}
 replaceChildren(...args){this.children=args}
 insertBefore(node,before){this.children.splice(this.children.indexOf(before),0,node)}
 setAttribute(){}
 scrollIntoView(){}
 find(fn){return this.children.flatMap(x=>[...(fn(x)?[x]:[]),...x.find(fn)])}
}
const letters=Array.from({length:45},(_,n)=>({Authority_ID:'A'+n,Official_Number:'N'+n,Issue_Date:'1405/09/01',Issuer:'Archive',Subject:n===0?'مکتوب <script>TEST</script>':'موضوع '+n,Source_Type:n<16?'followup':'archive',Responsible_Unit:'U01',Status:'نیازمند تثبیت',Details:'ثبت اولیه',instructions:[]}));
for(let n=0;n<112;n++)letters[n%45].instructions.push({Instruction_ID:'I'+n,Clause_No:String(n),Subject:'هدایت '+n,Status:'نیازمند تثبیت'});

test('combined paged register includes both sources and deduplicates explicit link only',async()=>{
 const records=structuredClone(letters);records[0].Letter_Record_ID='L0';
 const ordinary=Array.from({length:6},(_,i)=>({id:'L'+i,number:i===1?'N0':'LETTER-'+i,title:'ordinary '+i,unit:'U01',state:'open',date:'1405/09/01'}));
 const calls=[],pages=[],el=new Node('section');
 const load=new Function('generation','profile','localeKey','tr','timeout','call','failure','document','open',loader+';return loadAuthority')(1,{live:{account:{id:'test',role:'admin'}}},'fa',fa=>fa,x=>x,async(name,kind,query,page)=>{
 if(name==='unityRpc')return {ok:true,value:{letters:records,letterCount:45,instructionCount:112}};
 assert.equal(name,'unifiedCenterRecords');assert.equal(kind,'letters');pages.push(page.offset);
 return {kind:'letters',total:6,next:page.offset===0?3:null,rows:ordinary.slice(page.offset,page.offset+3)};
 },(_,e)=>{throw e},{createElement:tag=>new Node(tag)},(...args)=>calls.push(args));
 await load(el);
 assert.deepEqual(pages,[0,3]);
 assert.equal(el.find(n=>n.tag==='tr'&&n.dataset.authorityId).length,45);
 assert.equal(el.find(n=>n.tag==='tr'&&n.dataset.ordinaryId).length,5);
 assert(el.find(n=>n.textContent.includes('50')&&n.textContent.includes('112')).length);
 el.find(n=>n.tag==='button'&&n.textContent==='N0')[0].onclick();
 el.find(n=>n.tag==='button'&&n.textContent==='مشاهده ثبت اصلی')[0].onclick();
 el.find(n=>n.tag==='button'&&n.textContent==='LETTER-2')[0].onclick();
 el.find(n=>n.tag==='button'&&n.textContent==='ثبت و مدیریت مکاتیب عادی')[0].onclick();
 assert.deepEqual(calls,[['center',{kind:'letters',id:'L0'}],['center',{kind:'letters',id:'L2'}],['center',{kind:'letters',ordinaryOnly:true}]]);
 const search=el.find(n=>n.tag==='input')[0];search.value='LETTER-5';search.oninput();
 assert.equal(el.find(n=>n.dataset.ordinaryId==='L5').length,1);
 assert.equal(el.find(n=>n.tag==='tr'&&n.dataset.authorityId).length,0);
});
