import {readFileSync as read, writeFileSync as write, lstatSync} from 'node:fs';
import {resolve, join} from 'node:path';import {fileURLToPath} from 'node:url';import {Script} from 'node:vm';import {buildSync} from 'esbuild';
const marker='MZMobileQueue164',here=fileURLToPath(new URL('.',import.meta.url));
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Missing/ambiguous mobile intake anchor: '+a.slice(0,100));return s.replace(a,()=>b)};
const fileSel=x=>'window.MZMobileQueue?window.MZMobileQueue.selection('+x+'):Array.from('+x+'.files||[])';
export function apply(dir){
 dir=resolve(dir);const cfg=JSON.parse(read(join(dir,'.clasp.json'),'utf8').replace(/^\uFEFF/,''));if(cfg.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||cfg.rootDir!=='.')throw Error('Wrong candidate target');
 const names=['UnifiedCenter.html','Workflow.html'];let source=Object.fromEntries(names.map(n=>{const f=join(dir,n);if(!lstatSync(f).isFile()||lstatSync(f).isSymbolicLink())throw Error('Invalid candidate '+n);return [n,read(f,'utf8')]}));
 if(names.every(n=>source[n].includes(marker)))return;
 if(names.some(n=>source[n].includes(marker)))throw Error('Partial installation');
 const bundle=buildSync({stdin:{contents:"import Uppy from '@uppy/core';window.MZLocalUppy=Uppy;",resolveDir:here,sourcefile:'mobile-entry.js'},bundle:true,format:'iife',target:['safari15.4','chrome96'],minify:true,legalComments:'inline',write:false}).outputFiles[0].text;
 const queue=read(join(here,'queue.js'),'utf8');new Script(bundle);new Script(queue);
 if(/<\/script/i.test(bundle+queue))throw Error('Unsafe HTML script terminator');
 const style='<style>.mz-upload-local{display:grid;gap:6px;max-width:100%;margin-block:8px;color:inherit}.mz-upload-local p,.mz-upload-local small{margin:0;white-space:normal;overflow-wrap:anywhere;line-height:1.55}.mz-upload-local ul{padding:0;margin:0;list-style:none;display:grid;gap:6px}.mz-upload-local li{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border:1px solid var(--line,#aab8bf);border-radius:8px;padding:8px;min-width:0}.mz-upload-local li span{flex:1;min-width:0;overflow-wrap:anywhere}.mz-upload-local img{width:52px;height:52px;object-fit:contain;flex:none}.mz-upload-local button{min-height:44px}</style>';
 const staff='field("عکس یا اسکن اسناد (حداکثر دو فایل، هر فایل تا 10 مگابایت)",s));';
 for(const n of names){
  let s=source[n];
  s=one(s,staff,staff+'window.MZMobileQueue?.mount(s);');
  const entry='if(a.Status==="چاپ شده"&&!n.readOnly)entry(n,i);';
  s=one(s,entry,'if(a.Status==="چاپ شده"&&!n.readOnly&&n.manager===true&&window.MZMobileQueue)i.body.append(button("دانلود سوالات برای پیش‌نویس ODK",()=>window.MZMobileQueue.exportDraft(n)));'+entry);
  s=one(s,'async function files(e){const t=Array.from(e.files||[]);','async function files(e){const t='+fileSel('e')+';');
  if(n==='Workflow.html'){
   s=one(s,'async function filePayload(t){const a=[...t.files];','async function filePayload(t){const a='+fileSel('t')+';');
   const a='t.files=r;s.append(e("div",{class:"field full"},e("label",{text:"اسکن مکتوب اصلی"}),r,e("small",{text:"فایل‌ها در Drive محافظت‌شدۀ سیستم نگهداری می';
   if(!s.includes(a))throw Error('Missing authority upload field');
   // Mount when the input is attached to its containing field, before any submission.
   const at=s.indexOf(a), tail=s.slice(at);const end=tail.indexOf('));');
   if(end<0||end>800)throw Error('Unexpected authority field');
   let point=at+end+3;s=s.slice(0,point)+'window.MZMobileQueue?.mount(r);'+s.slice(point);
  }else{
   const a='p,e("small",{text:"حداکثر دو فایل، هر کدام تا 10 مگابایت."})))}';
   s=one(s,a,a.slice(0,-1)+';window.MZMobileQueue?.mount(p);}');
   s=one(s,'let c=[];if(p&&p.files.length){const t=[...p.files];','let c=[];const pendingFiles=p?('+fileSel('p')+'):[];if(pendingFiles.length){const t=pendingFiles;');
   const b='t.files=c;o.append(e("div",{class:"field full"},e("label",{text:"اسکن مکتوب اصلی"}),c));';
   s=one(s,b,b+'window.MZMobileQueue?.mount(c);');
   s=one(s,'let o=[];if(c.files.length){if(c.files.length>2||[...c.files].some(t=>t.size>10*1024*1024))','let o=[];const pendingFiles='+fileSel('c')+';if(pendingFiles.length){if(pendingFiles.length>2||pendingFiles.some(t=>t.size>10*1024*1024))');
   s=one(s,'o=await Promise.all([...c.files].map(async t=>','o=await Promise.all(pendingFiles.map(async t=>');
   s=one(s,'Array.from(c.files||[]).map(f=>f.name)','('+fileSel('c')+').map(f=>f.name)');
  }
  const pos=s.lastIndexOf('<script',s.indexOf('window.MZMobileQueue?.mount(s);'));
  if(pos<0||!s.slice(pos,pos+9).startsWith('<script>'))throw Error('Missing staff script');
  s=s.slice(0,pos)+style+'<script>'+bundle+'\n'+queue+'</script>\n'+s.slice(pos);
  for(const m of s.matchAll(/<script>([\s\S]*?)<\/script>/gi))if(!m[1].includes('<?'))new Script(m[1],{filename:n});
  source[n]=s;
 }
 for(const n of names)write(join(dir,n),source[n],'utf8');
}
if(process.argv[2])apply(process.argv[2]);