import {readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {Script} from 'node:vm';
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Missing/ambiguous print anchor '+a.slice(0,100));return s.replace(a,()=>b)};
const readPart=n=>readFileSync(new URL('./'+n,import.meta.url),'utf8');
export function applyPrint(dir){
 dir=resolve(dir);const read=f=>readFileSync(join(dir,f),'utf8');
 const cfg=JSON.parse(read('.clasp.json').replace(/^\uFEFF/,''));
 if(cfg.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||cfg.rootDir!=='.')throw Error('Wrong target');
 const names=['UnifiedCenter.html','Workflow.html','MazarUrbanUI.html'];
 for(const n of names)if(!lstatSync(join(dir,n)).isFile()||lstatSync(join(dir,n)).isSymbolicLink())throw Error('Invalid candidate file '+n);
 for(const n of names.slice(0,2)){
  let html=read(n);
  if(!html.includes('MZ_PRINT_PREVIEW_V155')){
    const start=html.indexOf('async function printForm('),end=html.indexOf('function renderTodo(',start);
    if(start<0||end<=start||html.split('async function printForm(').length!==2)throw Error('Existing shared print function not found: '+n);
    let fn=html.slice(start,end);
    if(!fn.includes('mz-official-print-template')||!fn.includes('mz-staff-receipt')||!fn.includes('unityFormOutput'))throw Error('Unexpected installed print format: '+n);
    fn=one(fn,'await rpc("unityFormOutput",s.Form_Serial,word?"word":"print");if(word)return unityWord(a,s.Form_Serial);document.body.setAttribute("data-mz-staff-print","1");window.print()','await mzPrintOutputV155(a,s.Form_Serial,word)');
    fn=one(fn,'catch(e){dialog("چاپ فورم").message.textContent=e.message}','catch(e){mzPrintReport155(e)}');
    fn=one(fn,'e.answers.find(e=>e.Question_ID===n.id)','(e.answers||[]).find(e=>e.Question_ID===n.id)');
    html=html.slice(0,start)+readPart('preview.txt')+'\n'+fn+html.slice(end);
    // The existing direct reprint entry point signals load progress and ignores repeated clicks.
    html=one(html,'print:async t=>{try{if(!e)await reload();await printForm(await rpc("mazarStaffForm",t),false)}catch(e){dialog("چاپ فورم").message.textContent=e.message}}',
     'print:async t=>{if(mzPrintLoading155)return;mzPrintLoading155=true;let s=el("div","در حال دریافت فورم موجود…",{role:"status",style:"position:fixed;inset:auto 12px 12px;background:#134b54;color:white;padding:12px;z-index:2147482000;border-radius:8px"});document.body.append(s);try{if(!e)await reload();await printForm(await rpc("mazarStaffForm",t),false)}catch(e){mzPrintReport155(e)}finally{s.remove();mzPrintLoading155=false}}');
    html+='\n'+readPart('style.txt');
  }
  for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)){if(!match[0].startsWith('<script type="application/json"'))new Script(match[1],{filename:n});}
  writeFileSync(join(dir,n),html);
 }
 // Correct the live V154 repeated-render defect in the existing agent, not a new feature.
 let ui=read(names[2]);
 if(!ui.includes('MZ_MANAGER_AGENT_V1'))throw Error('V154 not installed');
 if(!ui.includes('MZ_MANAGER_AGENT_SINGLETON_V155')){
   ui=one(ui,' function mount(root,api,selectPane,getIntel){',' let managerMount155=null; // MZ_MANAGER_AGENT_SINGLETON_V155\n function mount(root,api,selectPane,getIntel){');
   ui=one(ui,"const {data,T,num}=api;if(data?.admin!==true||data?.urban?.role!=='manager'||root.querySelector('[data-manager-agent]'))return;\n  const today=root.querySelector('[data-pane=today]');if(!today)return;",
    "const {data,T,num}=api;if(data?.admin!==true||data?.urban?.role!=='manager'){if(managerMount155&&!managerMount155.today.isConnected)managerMount155.dispose();return;}\n  const today=root.querySelector('[data-pane=today]');if(!today)return;\n  if(managerMount155?.today===today&&managerMount155.box.isConnected)return;\n  const previous=managerMount155?.box.querySelector('input')?.value||'';managerMount155?.dispose();\n  document.querySelectorAll('[data-manager-agent]').forEach(node=>node.remove());");
   ui=one(ui,'if(!today.isConnected){observer.disconnect();return}','if(!today.isConnected){dispose();return}');
   ui=one(ui,"const observer=new MutationObserver(syncDialog);observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});",
    "const observer=new MutationObserver(syncDialog);const dispose=()=>{observer.disconnect();box.remove();if(managerMount155?.box===box)managerMount155=null};managerMount155={today,box,dispose};observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});");
   ui=one(ui,"const output=box.querySelector('[data-agent-output]'),form=box.querySelector('form'),input=form.querySelector('input');let busy=false,aiChecked=false;",
    "const output=box.querySelector('[data-agent-output]'),form=box.querySelector('form'),input=form.querySelector('input');input.value=previous;let busy=false,aiChecked=false;");
   ui=one(ui,'  box.onclick=e=>{','  syncDialog();\n  box.onclick=e=>{');
 }
 for(const m of ui.matchAll(/<script>([\s\S]*?)<\/script>/gi))new Script(m[1],{filename:names[2]});
 writeFileSync(join(dir,names[2]),ui);
}
if(process.argv[2])applyPrint(process.argv[2]);
