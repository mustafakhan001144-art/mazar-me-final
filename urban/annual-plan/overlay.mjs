import {readFileSync,writeFileSync,lstatSync} from 'node:fs';import {resolve,join} from 'node:path';import {Script} from 'node:vm';
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Missing/ambiguous plan anchor '+a.slice(0,100));return s.replace(a,()=>b)};
export function applyPlan(dir){
 dir=resolve(dir);const read=f=>readFileSync(join(dir,f),'utf8');
 const cfg=JSON.parse(read('.clasp.json').replace(/^\uFEFF/,''));if(cfg.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||cfg.rootDir!=='.')throw Error('Wrong candidate target');
 const names=['MazarUrbanUI.html','MazarUrban.js','UnityCore.js'];for(const n of names)if(!lstatSync(join(dir,n)).isFile()||lstatSync(join(dir,n)).isSymbolicLink())throw Error('Invalid candidate file');
 let [html,server,core]=names.map(read);
 if(!html.includes('MZ_MANAGER_AGENT_V1'))throw Error('Agent V154 prerequisite');
 if(!html.includes('window.MazarApprovedPlan=')){
  html=one(html,'  if(manager){intelligence();window.MazarManagerAgent?.mount(root,api,selectPane,()=>api.rpc({op:\'urbanIntelligence\'}));}','  if(manager){intelligence();window.MazarManagerAgent?.mount(root,api,selectPane,()=>api.rpc({op:\'urbanIntelligence\'}));window.MazarApprovedPlan?.mount(root,api);}');
  html=one(html,"   if(b.dataset.agentPreset){","   if(b.dataset.agentPreset==='plan'&&window.MazarApprovedPlan){closeAgentDialog();selectPane('today');if(window.MazarApprovedPlan.open(root))return;}\n   if(b.dataset.agentPreset){");
  html+='\n'+readFileSync(new URL('./panel.html',import.meta.url),'utf8');
 }
 if(!server.includes('MZ_APPROVED_PLAN_RPC_V1'))server+='\n'+readFileSync(new URL('./server.txt',import.meta.url),'utf8');
 if(!core.includes("request.op==='urbanApprovedPlan'"))core=one(core,'function unityRpc(request){',"function unityRpc(request){\n  if(request&&typeof request==='object'&&!Array.isArray(request)&&request.op==='urbanApprovedPlan')return mzApprovedPlanRpc_(request);");
 new Script(server);new Script(core);for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/gi))new Script(m[1],{filename:'MazarUrbanUI.html'});
 [html,server,core].forEach((value,i)=>writeFileSync(join(dir,names[i]),value));
}
if(process.argv[2])applyPlan(process.argv[2]);
