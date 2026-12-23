import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src=fs.readFileSync(new URL('../recovery/apps-script-editor/AsiRouter.html',import.meta.url),'utf8');
const loader=src.slice(src.indexOf(' async function loadAuthority(el)'),src.indexOf(' function extra(p,d,z)'));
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
test('all letters appear in a searchable table; opening a dossier shows its linked instructions without inventing dates or text',async()=>{
 const generation=1,profile={live:{account:{id:'test'}}},localeKey='fa';
 const tr=(fa)=>fa,timeout=x=>x,call=async()=>({ok:true,value:{letters,letterCount:45,instructionCount:112}});
 const failure=(node,e)=>{throw e};
 const document={createElement:tag=>new Node(tag)};
 const el=new Node('section');
 const load=new Function('generation','profile','localeKey','tr','timeout','call','failure','document',loader+';return loadAuthority')(generation,profile,localeKey,tr,timeout,call,failure,document);
 await load(el);
 assert.equal(el.find(x=>x.tag==='tr'&&x.dataset.authorityId).length,45);
 assert(el.find(x=>x.textContent.includes('112')).length);
 el.find(x=>x.tag==='button'&&x.textContent==='N0')[0].onclick();
 const dossier=el.find(x=>x.tag==='section'&&x.dataset.authorityId==='A0')[0];
 assert.equal(dossier.find(x=>x.tag==='details').length,3);
 assert(dossier.find(x=>x.textContent.includes('مهلت تعیین نشده')).length);
 assert(dossier.find(x=>x.textContent.includes('متن کامل هنوز نیازمند تثبیت')).length);
 assert(el.find(x=>x.textContent.includes('<script>TEST</script>')).length);
 assert.equal(el.find(x=>x.tag==='script').length,0);
 const search=el.find(x=>x.tag==='input')[0];
 search.value='N43';search.oninput();
 assert.equal(el.find(x=>x.tag==='tr'&&x.dataset.authorityId).length,1);
 assert.equal(dossier.hidden,true);
 assert.equal(el.find(x=>x.tag==='tr'&&x.dataset.authorityId).at(0).dataset.authorityId,'A43');
});
