// Only operate on a fresh CLASP readback. Reject missing or ambiguous assembly points.
import {readFileSync,writeFileSync,existsSync,lstatSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {Script} from 'node:vm';
import {createHash} from 'node:crypto';
import {assembleUrbanUI} from './spatial.mjs';
import {applyComplaints} from './complaints/overlay.mjs';
import {upgradeDashboard} from './dashboard.mjs';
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
const source=f=>readFileSync(new URL('./src/'+f,import.meta.url),'utf8');
const spatial=assembleUrbanUI(read('AsiLibraries.html'));
const ui=[spatial,source('MazarWorkspace.html'),source('MazarBrief.html'),source('MazarTheme.html'),source('MazarRadarUI.html')].join('\n');
if (existsSync(join(dir,'MazarUrbanUI.html'))) {
  // An installed V145 already owns the routing, authorization and daily hooks.
  const baseline={
    'MazarUrban.js':'342c6a24ee8bafcd5d1304d97ea1c0eb5dee14cb207a21247b997b2b764a5d48',
    'MazarRadar.js':'6bd72b49fa7ddbb56ad5f951acf3d9e4b420613de6cbe34ecfda4c45e08c6fe4',
    'MazarOperations.js':'d46ebbf0d278ed2b84c7d36851cdb67f8f006ba8a07a9f8641d920411466d159',
    'MazarUrbanUI.html':'d64868e2a13fc75b55e8b0182a6d85531adec162a7151246bcd3a7434b0b7167'
  };
  assert(read('AsiWorkspace.js').includes("'AsiRouter','MazarUrbanUI',"));
  assert(read('UnityCore.js').includes('muAttach_(ctx,result);'));
  for (const [file,hash] of Object.entries(baseline)) {
    const current=read(file), next=file==='MazarUrbanUI.html' ? ui : source(file);
    if (current===next) continue;
    const installedUI=file==='MazarUrbanUI.html'&&[
      '207b089d1747a51f8f67c649f7a28ced4ed4e6aa42207cac7d95307c4345afb6',
      'e59ff6a7a4eacc939d5c51923adc58070e67df15c18ebf5eac5a5392c7f69952',
      '22e2d2312c0082f533903058a68983b13c7e991e48c013343acf3779346a2ad7',
      'cefad10e330a9c452a633cc3811e9b366456682fd8fc9bd73a75f587797e96d9'
    ].includes(createHash('sha256').update(current).digest('hex'));
    const installedRadar=file==='MazarRadar.js'&&createHash('sha256').update(current).digest('hex')==='23b856eeb4f5fe99a03fda2048e20053cb935d4a6537ab0b60b44c82743e82ce';
    if (!installedRadar&&!installedUI&&(file!=='MazarUrbanUI.html'||current!==spatial))
      assert.equal(createHash('sha256').update(current).digest('hex'),hash,'Unexpected installed '+file);
    pending.set(file,next);
  }
} else {
  installBase();
}
function installBase() {
for(const f of ['MazarUrban.js','MazarOperations.js','MazarRadar.js','MazarUrbanUI.html']){
  if(existsSync(join(dir,f)))throw Error('Existing service '+f);
  pending.set(f,f==='MazarUrbanUI.html'?ui:source(f));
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
const daily=read('Code.js').match(/function runDaily_\(\) \{\s+const config = config_\(\);\s+requireOwner_\(config, true\);/g);
if (daily?.length!==1)throw Error('Daily owner hook mismatch');
replace('Code.js',daily[0],daily[0]+'\n  muDailyBootstrap_(config);');
}
// Each language owns its renderer. Keep its original authorization and route handlers.
const dashboard="if(embedded&&data&&page==='home'&&$('muicRoot')&&window.MazarUrban) {";
const workspace=`if(embedded&&window.MazarWorkspace) {
  window.MazarWorkspace.mount({data,page,zone,lang,T,num,L,pages,groups,entryNames,go,openRows,
    open:caseOpen,drill,liveName,iName,scope,show,modal,searchAll,workflow,canDaily,
    manager:isAdmin(),district:i=>ASI.district(i,data)});
 }`;
for (const lang of ['fa','ps','en']) {
  const file='Asi'+lang+'.html';
  const content=pending.get(file)??read(file);
  if (!content.includes(workspace)) replace(file,dashboard,workspace+'\n'+dashboard);
  const applyLoad='if(!modal.open&&!busy){data=d;';
  const guardedLoad="if(!modal.open&&!busy&&!document.querySelector('#muDesk[open],#muBrief[open]')){data=d;";
  if(!content.includes(guardedLoad)) replace(file,applyLoad,guardedLoad);
  const renderer=pending.get(file)??content;
  const upgraded=upgradeDashboard(renderer,file);
  if(upgraded!==renderer)pending.set(file,upgraded);
}
const moduleTools=source('MazarModuleTools.html');
const moduleBase=read('AsiModule.html');
const moduleSkin=source('MazarModuleTheme.html');
if (!moduleBase.endsWith(moduleTools+'\n'+moduleSkin)) {
  assert(!moduleBase.includes('muModuleTheme') && (!moduleBase.includes('muModuleTools')||moduleBase.endsWith(moduleTools)),'Unexpected module utilities');
  pending.set('AsiModule.html',moduleBase+(moduleBase.endsWith(moduleTools)?'':'\n'+moduleTools)+'\n'+moduleSkin);
}
const router='AsiRouter.html';
if (!read(router).includes("'asi.theme.city'")) {
  replace(router,"localStorage.setItem('asi.theme',doc.dataset.mzTheme)","localStorage.setItem('asi.theme.city',doc.dataset.mzTheme)");
  replace(router,"try{theme(localStorage.getItem('asi.theme'))}catch{theme('light')}",
    "try{theme(localStorage.getItem('asi.theme.city')||'dark')}catch{theme('dark')}");
}
const core='UnityCore.js',ops="['urbanIntelligence','urbanRefresh','urbanRadarReview'].includes(request.op)";
if (!(pending.get(core)??read(core)).includes(ops))replace(core,"['urbanIntelligence','urbanRefresh'].includes(request.op)",ops);
applyComplaints(dir);
const js=[...new Set([...readdirSync(dir),...pending.keys()])].filter(f=>f.endsWith('.js'));
new Script(js.map(file=>pending.get(file)??read(file)).join('\n'),{filename:'Apps Script'});
for (const [file,body] of pending)if(file.endsWith('.html'))for(const match of body.matchAll(/<script>([\s\S]*?)<\/script>/gi))new Script(match[1],{filename:file});
for(const [file,body] of pending)writeFileSync(join(dir,file),body);
console.log('MUIC assembled and syntax verified',js.length,'server files');
