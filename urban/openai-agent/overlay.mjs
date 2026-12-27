import {readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {Script} from 'node:vm';
export function applyOpenAI(dir){
 dir=resolve(dir);const read=f=>readFileSync(join(dir,f),'utf8');
 const c=JSON.parse(read('.clasp.json').replace(/^\uFEFF/,''));
 if(c.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||c.rootDir!=='.')throw Error('Wrong production project');
 for(const f of ['MazarUrban.js','MazarUrbanUI.html']){const s=lstatSync(join(dir,f));if(!s.isFile()||s.isSymbolicLink())throw Error('Invalid candidate file')}
 let js=read('MazarUrban.js'),html=read('MazarUrbanUI.html');
 if(!js.includes('MZ_TELEGRAM_PUBLIC_159')||!js.includes('function muAgentRpc_')||!html.includes('mzCitizenPanel159(box,T);'))throw Error('V159 prerequisites missing');
 if(!js.includes('MZ_OPENAI_AGENT_160'))js+='\n'+readFileSync(new URL('./server.txt',import.meta.url),'utf8')+'\n';
 if(!html.includes('function mzOpenAIPanel160(')){
  const anchor='  mzCitizenPanel159(box,T);';
  if(html.split(anchor).length!==2)throw Error('Ambiguous OpenAI panel anchor');
  // Insert before prepend; prior API status div is built later, so hide it via CSS after mounting.
  html=html.replace(anchor,()=>readFileSync(new URL('./panel.txt',import.meta.url),'utf8')+'\n'+anchor+'\n  mzOpenAIPanel160(box,api,T);');
  html+='<style id="muOpenAI160Skin">[data-manager-agent][data-openai-ready160] [data-agent-ai]{display:none!important}</style>';
 }
 new Script(js);
 for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/gi))new Script(m[1]);
 writeFileSync(join(dir,'MazarUrban.js'),js);writeFileSync(join(dir,'MazarUrbanUI.html'),html);
}
if(process.argv[2])applyOpenAI(process.argv[2]);
