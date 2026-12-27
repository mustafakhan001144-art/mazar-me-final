import {readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {resolve,join} from 'node:path';import {Script} from 'node:vm';
const marker='MZ_WORKSPACE_ANALYTICS_164';
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Missing/ambiguous workspace analytics anchor: '+a.slice(0,120));return s.replace(a,()=>b)};
const files=['MazarUrbanUI.html','MazarUrban.js','UnityCore.js','Asifa.html','Asips.html','Asien.html'];
export function apply(dir){
 dir=resolve(dir);const read=f=>readFileSync(join(dir,f),'utf8');const cfg=JSON.parse(read('.clasp.json').replace(/^\uFEFF/,''));if(cfg.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||cfg.rootDir!=='.')throw Error('Wrong candidate target');
 for(const n of files)if(!lstatSync(join(dir,n)).isFile()||lstatSync(join(dir,n)).isSymbolicLink())throw Error('Invalid candidate file '+n);
 const s=Object.fromEntries(files.map(n=>[n,read(n)]));if(files.every(n=>s[n].includes(marker)))return;if(files.some(n=>s[n].includes(marker)))throw Error('Partial installation');
 let ui=s['MazarUrbanUI.html'];
 if(!ui.includes('MZ_ANNUAL_PLAN_ROUTE_163')||!ui.includes('MZ_DOC_TOOLS_V1'))throw Error('V163 prerequisite');
 ui=one(ui,'return {dashboard,register};','return {dashboard,register,analytics:Object.freeze({lib,plot,lifetime})};');
 ui=one(ui,"const tb=el('tbody',null,table);const results=el('p',null,controls);results.className='plan-results';results.setAttribute('role','status');",
  "const tb=el('tbody',null,table);const results=el('p',null,controls);results.className='plan-results';results.setAttribute('role','status');\n   const annualAnalytics=window.MZWorkspaceAnalytics?.annual(output,{activities:v.activities,box,onSelect:id=>{const row=[...tb.rows].find(r=>r.dataset.planActivity===id);row?.scrollIntoView({block:'nearest'});}});");
 ui=one(ui,'function filter(){\n    tb.replaceChildren();','function filter(){\n    tb.replaceChildren();const picked=[];');
 ui=one(ui,"const tr=el('tr',null,tb);","const tr=el('tr',null,tb);tr.dataset.planActivity=a.id;picked.push(a);");
 ui=one(ui,"results.textContent=tb.rows.length+' از '+v.activities.length+' فعالیت';","results.textContent=tb.rows.length+' از '+v.activities.length+' فعالیت';annualAnalytics?.update(picked);");
 ui+='\n'+readFileSync(new URL('./panel.html',import.meta.url),'utf8');s['MazarUrbanUI.html']=ui;
 const gasSource=readFileSync(new URL('./server.txt',import.meta.url),'utf8');
 if(/\|\|=|&&=|\?\?=|\?\.|\?\?/.test(gasSource))throw Error('Unsupported newer Apps Script server syntax');
 s['MazarUrban.js']+='\n'+gasSource;
 s['UnityCore.js']=one(s['UnityCore.js'],'function unityRpc(request){',"function unityRpc(request){\n  /* "+marker+" */ if(request&&typeof request==='object'&&!Array.isArray(request)&&request.op==='urbanWorkspaceAnalytics')return mzWorkspaceAnalyticsRpc_(request);");
 for(const n of ['Asifa.html','Asips.html','Asien.html']){
  const a="if(embedded&&data&&page==='annualplan'&&isAdmin()&&$('muAnnualPlanRoute')&&window.MazarApprovedPlan){";
  s[n]=one(s[n],a,"/* "+marker+" */\nif(embedded&&data&&isAdmin()&&window.MZWorkspaceAnalytics){window.MZWorkspaceAnalytics.scope({page,data,rpc:rpcLive,go,openRows});}\n"+a);
 }
 for(const n of files){if(n.endsWith('.html')){for(const m of s[n].matchAll(/<script>([\s\S]*?)<\/script>/gi))new Script(m[1],{filename:n});}else new Script(s[n],{filename:n});}
 for(const n of files)writeFileSync(join(dir,n),s[n]);
}
if(process.argv[2])apply(process.argv[2]);
