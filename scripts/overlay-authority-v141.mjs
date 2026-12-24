import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
const expected='5a3e6cf1c6b2874eed9471453e0f57b4abdab399bcd0e7bc38a573ab49e12ce8';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const loader=fs.readFileSync(new URL('./authority-loader.txt',import.meta.url),'utf8');
function extract(s){
 const begin=' async function loadAuthority(el)',end=' function extra(p,d,z)';
 const a=s.indexOf(begin),b=s.indexOf(end,a);
 if(a<0||b<a||a!==s.lastIndexOf(begin)||b!==s.lastIndexOf(end))throw Error('Authority loader missing or ambiguous');
 return {a,b,block:s.slice(a,b)};
}
export function overlayAuthority(source){
 const old=extract(source);
 if(old.block===loader)return source;
 if(sha(old.block)!==expected)throw Error('V140 authority loader differs; stop without overwriting');
 const next=source.slice(0,old.a)+loader+source.slice(old.b);
 new vm.Script(next.replace(/^<script>\s*|<\/script>\s*$/g,''));
 return next;
}
export function applyAuthority(dir){
 const conf=JSON.parse(fs.readFileSync(path.join(dir,'.clasp.json'),'utf8').replace(/^\uFEFF/,''));
 if(conf.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||(conf.rootDir||'.')!=='.')throw Error('Wrong script ID');
 const f=path.join(dir,'AsiRouter.html');
 if(!fs.lstatSync(f).isFile()||fs.lstatSync(f).isSymbolicLink())throw Error('Unexpected file');
 const before=fs.readFileSync(f,'utf8'),after=overlayAuthority(before);
 if(before!==after)fs.writeFileSync(f,after);
 return before!==after;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3)throw Error('Provide an isolated V140 export');
 console.log(applyAuthority(process.argv[2])?'Authority UI updated (no database writes)':'Already applied');
}
