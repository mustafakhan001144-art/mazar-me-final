// Extend only the installed dashboard UI; no change to auth, database, or permissions.
import {readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {Script} from 'node:vm';
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Missing/ambiguous agent anchor '+a.slice(0,100));return s.replace(a,()=>b)};
export function applyAgent(dir){
 dir=resolve(dir);const read=f=>readFileSync(join(dir,f),'utf8');
 const cfg=JSON.parse(read('.clasp.json').replace(/^\uFEFF/,''));
 if(cfg.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||cfg.rootDir!=='.')throw Error('Wrong target');
 const files=['MazarUrbanUI.html','MazarUrban.js','UnityCore.js'];
 for(const n of files)if(!lstatSync(join(dir,n)).isFile()||lstatSync(join(dir,n)).isSymbolicLink())throw Error('Invalid candidate file');
 const file=join(dir,files[0]);let html=read(files[0]),server=read(files[1]),core=read(files[2]);
 if(!html.includes('MZ_RADAR_PANEL_V4'))throw Error('Radar V153 not installed; do not skip release order');
 if(!html.includes('MZ_MANAGER_AGENT_V1')){
  html=one(html,"  if(manager)intelligence();","  if(manager){intelligence();window.MazarManagerAgent?.mount(root,api,selectPane,()=>api.rpc({op:'urbanIntelligence'}));}");
  html+='\n'+readFileSync(new URL('./agent.html',import.meta.url),'utf8');
 }
 if(!server.includes('MZ_MANAGER_AGENT_RPC_V1'))server+='\n'+readFileSync(new URL('./server.txt',import.meta.url),'utf8');
 if(!core.includes("'urbanAgentStatus','urbanAgentPlan'"))core=one(core,'function unityRpc(request){',"function unityRpc(request){\n  if(request&&typeof request==='object'&&!Array.isArray(request)&&['urbanAgentStatus','urbanAgentPlan'].includes(request.op))return muAgentRpc_(request);");
 new Script(server);new Script(core);
 for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/gi))new Script(m[1],{filename:'MazarUrbanUI.html'});
 writeFileSync(file,html);writeFileSync(join(dir,files[1]),server);writeFileSync(join(dir,files[2]),core);
}
if(process.argv[2])applyAgent(process.argv[2]);
