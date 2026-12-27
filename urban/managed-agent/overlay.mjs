import {readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {Script} from 'node:vm';
export function applyManagedAgent(dir){
 dir=resolve(dir);const read=f=>readFileSync(join(dir,f),'utf8');
 const c=JSON.parse(read('.clasp.json').replace(/^\uFEFF/,''));
 if(c.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||c.rootDir!=='.')throw Error('Wrong project');
 for(const f of ['MazarUrban.js','MazarUrbanUI.html']){const s=lstatSync(join(dir,f));if(!s.isFile()||s.isSymbolicLink())throw Error('Invalid candidate file')}
 let js=read('MazarUrban.js'),html=read('MazarUrbanUI.html');
 if(!js.includes('MZ_OPENAI_AGENT_160')||!html.includes('mzOpenAIPanel160(box,api,T);'))throw Error('V160 prerequisite missing');
 if(!js.includes('MZ_MANAGED_AGENT_161'))js+='\n'+readFileSync(new URL('./server.txt',import.meta.url),'utf8')+'\n';
 if(!html.includes('function mzManagedPanel161(')){
  const anchor='  mzOpenAIPanel160(box,api,T);';
  if(html.split(anchor).length!==2)throw Error('Ambiguous managed agent anchor');
  html=html.replace(anchor,()=>readFileSync(new URL('./panel.txt',import.meta.url),'utf8')+'\n'+anchor+'\n  mzManagedPanel161(box,api,T);');
 }
 new Script(js);for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/gi))new Script(m[1]);
 writeFileSync(join(dir,'MazarUrban.js'),js);writeFileSync(join(dir,'MazarUrbanUI.html'),html);
}
if(process.argv[2])applyManagedAgent(process.argv[2]);
