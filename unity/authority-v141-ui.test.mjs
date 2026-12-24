import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const loader=fs.readFileSync(new URL('../scripts/authority-loader.txt',import.meta.url),'utf8');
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
 const generation=1,profile={live:{account:{id:'test',role:'admin'}}},localeKey='fa';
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
 const selectors=el.find(x=>x.tag==='select');
 selectors[2].value='U01';selectors[2].onchange();
 assert.equal(el.find(x=>x.tag==='tr'&&x.dataset.authorityId).length,45);
 selectors[2].value='UNKNOWN';selectors[2].onchange();
 assert.equal(el.find(x=>x.tag==='tr'&&x.dataset.authorityId).length,0);
 selectors[2].value='';selectors[2].onchange();
 const search=el.find(x=>x.tag==='input')[0];
 search.value='N43';search.oninput();
 assert.equal(el.find(x=>x.tag==='tr'&&x.dataset.authorityId).length,1);
 assert.equal(dossier.hidden,true);
 assert.equal(el.find(x=>x.tag==='tr'&&x.dataset.authorityId).at(0).dataset.authorityId,'A43');
});

test('registration links preserve existing workflows and exported CSV protects formula-like values',async()=>{
 const records=[{Authority_ID:'A',Official_Number:'=1+1',Subject:'<script>unsafe</script>',instructions:[{Instruction_ID:'I',Subject:'@SUM(1,2)',Deadline:''}]}];
 const calls=[],created=[];let blob;
 const document={body:new Node('body'),createElement:tag=>Object.assign(new Node(tag),{click(){created.push(this.download)},remove(){}})};
 const fakeURL={createObjectURL(v){blob=v;return 'blob:fixture'},revokeObjectURL(){}};
 for(const role of ['admin','expert']){
  const el=new Node('section'),profile={live:{account:{id:'test',role}}};
  const load=new Function('generation','profile','localeKey','tr','timeout','call','failure','document','open','URL','setTimeout',loader+';return loadAuthority')(1,profile,'en',(fa,ps,en)=>en,x=>x,async()=>({ok:true,value:{letters:records,letterCount:1,instructionCount:1}}),(_,e)=>{throw e},document,(...args)=>calls.push(args),fakeURL,fn=>fn());
  await load(el);
  const buttons=el.find(x=>x.tag==='button');
  buttons.find(x=>x.textContent==='Register ordinary letter').onclick();
  const add=buttons.find(x=>x.textContent==='Register letter with instructions');
  assert.equal(!!add,role==='admin');
  if(add)add.onclick();
  buttons.find(x=>x.textContent==='Export follow-ups CSV').onclick();
  const csv=await blob.text();
  assert.match(csv,/"'=1\+1"/);
  assert.match(csv,/"'@SUM\(1,2\)"/);
  assert.equal(csv.split('\r\n').length,2);
 }
 assert.deepEqual(calls,[['center',{kind:'letters'}],['workflow',{tab:'authority'}],['center',{kind:'letters'}]]);
 assert.deepEqual(created,['authority-followups.csv','authority-followups.csv']);
});
