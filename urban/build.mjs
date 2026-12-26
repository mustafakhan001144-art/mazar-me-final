// Only operate on a fresh CLASP readback. Reject missing or ambiguous assembly points.
import {readFileSync,writeFileSync,existsSync,lstatSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {Script} from 'node:vm';
import {applyComplaints} from './complaints/overlay.mjs';
import assert from 'node:assert/strict';
const dir=resolve(process.argv[2]||'');
assert(process.argv[2] && lstatSync(dir).isDirectory() && !existsSync(join(dir,'.git')));
const read=f=>{const file=join(dir,f);assert(lstatSync(file).isFile());return readFileSync(file,'utf8')};
const config=JSON.parse(read('.clasp.json').replace(/^\uFEFF/,''));
assert(config.scriptId==='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww' && config.rootDir==='.');
const pending=new Map();
const replace=(file,anchor,target)=>{
  const body=pending.get(file)??read(file);
  if (body.split(anchor).length!==2) throw Error('Ambiguous or absent anchor '+file+' '+anchor.slice(0,42));
  pending.set(file,body.replace(anchor,()=>target));
};
for(const f of ['MazarUrban.js','MazarOperations.js','MazarRadar.js','MazarUrbanUI.html']){
  if(existsSync(join(dir,f)))throw Error('Existing service '+f);
  pending.set(f,readFileSync(new URL('./src/'+f,import.meta.url),'utf8'));
}
replace('AsiWorkspace.js',"'AsiRouter',","'AsiRouter','MazarUrbanUI',");
replace('UnityCore.js',"unCheck_(JSON.stringify(result).length<4800000,'SIZE');","muAttach_(ctx,result);\n  unCheck_(JSON.stringify(result).length<4800000,'SIZE');");
replace('UnityCore.js','function unityRpc(request){','function unityRpc(request){\n  if(request && typeof request===\'object\' && !Array.isArray(request) && [\'urbanIntelligence\',\'urbanRefresh\'].includes(request.op))return muIntel_(request);');
const mount=`if(embedded&&data&&page==='home'&&$('muicRoot')&&window.MazarUrban) {
 window.MazarUrban.mount($('muicRoot'),{data,lang,T,num,L,go,openRows,rpc:rpcLive,open:caseOpen,
  district:i=>ASI.district(i,data),
  approve:async i=>{
   const o=data.records[i];
   if(!isAdmin()||!o?.allowed?.includes('approve')||busy||retryWrite||loadingData)return notify(L.warning);
   await persist({op:'approve',kind:o.k,id:o.id,version:o.version,rev:o.rev,note:T('تأیید مدیر از مرکز هوشمندی شهری','د ښاري ځیرکتیا له مرکز څخه تایید','Approved in the Urban Intelligence Centre')},async()=>{notify(L.saved);await loadLive()});
  }
 })
}`;
for(const lang of ['fa','ps','en']){
  const path='Asi'+lang+'.html';
  replace(path,"if(page==='home')return liveTotals()+mapped()",`if(page==='home')return '<div id="muicRoot"></div>'+liveTotals()+mapped()`);
  replace(path,"if(embedded&&data&&window.ASI136){",mount+"\nif(embedded&&data&&window.ASI136){");
}
applyComplaints(dir);
const daily=read('Code.js').match(/function runDaily_\(\) \{\s+const config = config_\(\);\s+requireOwner_\(config, true\);/g);
if (daily?.length!==1)throw Error('Daily owner hook mismatch');
replace('Code.js',daily[0],daily[0]+'\n  muDailyBootstrap_(config);');
for(const [file,body] of pending)writeFileSync(join(dir,file),body);
const js=readdirSync(dir).filter(f=>f.endsWith('.js'));
new Script(js.map(read).join('\n'),{filename:'Apps Script'});
for (const [file,body] of pending)if(file.endsWith('.html'))for(const match of body.matchAll(/<script>([\s\S]*?)<\/script>/gi))new Script(match[1],{filename:file});
console.log('MUIC assembled and syntax verified',js.length,'server files');
