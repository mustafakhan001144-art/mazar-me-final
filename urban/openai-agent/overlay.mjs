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
if(html.includes('function mzOpenAIPanel160(')&&!html.includes('NETWORK:T(')){
 html=html.replace("DISABLED:T('ابتدا عامل OpenAI را فعال کنید.','لومړی فعال کړئ.','Enable the OpenAI agent first.'),",()=>"DISABLED:T('فعال‌سازی مجدد لازم است: پنل OpenAI را باز کنید و «آزمایش و فعال‌سازی» را بزنید.','بیا فعالول پکار دي.','Re-activation required: open the OpenAI panel and tap Test and enable.'),\n  NETWORK:T('اتصال به OpenAI برقرار نشد؛ تنظیمات قبلی حفظ شد.','اړیکه ونه شوه.','Could not reach OpenAI; existing settings preserved.'),")
  .replace("T('فعال در تنظیمات • آزمایش اتصال لازم است','ازموینه پکار ده','Enabled in settings • connection test pending')",()=>"T('فعال‌سازی مجدد لازم است؛ «آزمایش و فعال‌سازی» را بزنید (کلید ثبت‌شده دوباره آزمایش می‌شود)','بیا فعالول پکار دي','Re-activation required; tap Test and enable (the saved key is re-tested)')")
  .replace("T('کلید ثبت‌شده؛ غیرفعال','ثبت شوی؛ غیرفعال','Key saved; disabled')",()=>"T('کلید ثبت‌شده؛ غیرفعال — برای فعال‌سازی مجدد «آزمایش و فعال‌سازی» را بزنید','کیلي ثبت شوې؛ بیا فعالول','Key saved; disabled — tap Test and enable to re-activate')");
}
 new Script(js);
 for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/gi))new Script(m[1]);
 writeFileSync(join(dir,'MazarUrban.js'),js);writeFileSync(join(dir,'MazarUrbanUI.html'),html);
}
if(process.argv[2])applyOpenAI(process.argv[2]);
