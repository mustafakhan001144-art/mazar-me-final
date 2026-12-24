import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
const dir=process.argv[2],sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const patches=JSON.parse(fs.readFileSync(new URL('./unified-letters-v142.json',import.meta.url),'utf8'));
if(!dir)throw Error('Missing V141 export');
const cfg=JSON.parse(fs.readFileSync(path.join(dir,'.clasp.json'),'utf8').replace(/^\uFEFF/,''));
if(cfg.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||(cfg.rootDir||'.')!=='.')throw Error('Incorrect Script ID');
const writes=[];
for(const [name,p] of Object.entries(patches)){
 const file=path.join(dir,name),before=fs.readFileSync(file,'utf8');
 if(sha(before)!==p.before)throw Error('Unexpected V141 source '+name);
 const lines=before.match(/[^\n]*\n|[^\n]+$/g);
 for(const h of p.edits.slice().reverse()){
  if(lines.slice(h.start,h.end).join('')!==h.old)throw Error('Invalid patch '+name);
  lines.splice(h.start,h.end-h.start,h.new);
 }
 const after=lines.join('');
 if(sha(after)!==p.after)throw Error('Patch checksum mismatch '+name);
 if(name==='AsiRouter.html')new vm.Script(after.replace(/^<script>\s*|<\/script>\s*$/g,''));
 writes.push([file,after]);
}
for(const [file,after] of writes)fs.writeFileSync(file,after);
console.log('V142 unified letters overlay verified; no data mutations');
