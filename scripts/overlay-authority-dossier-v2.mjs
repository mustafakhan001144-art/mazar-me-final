import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const expected='5a3e6cf1c6b2874eed9471453e0f57b4abdab399bcd0e7bc38a573ab49e12ce8';
function slice(s){
 const anchor=' async function loadAuthority(el)',end=' function extra(p,d,z)';
 const a=s.indexOf(anchor),b=s.indexOf(end,a);
 if(a<0||b<a||a!==s.lastIndexOf(anchor)||b!==s.lastIndexOf(end))throw Error('Authority router block missing or ambiguous');
 return {a,b,block:s.slice(a,b)};
}
export function upgradeAuthorityRouter(current,candidate){
 const prior=slice(current),next=slice(candidate);
 if(crypto.createHash('sha256').update(prior.block).digest('hex')!==expected)throw Error('Current authority block differs from verified baseline: stop, compare, rebase');
 if(!next.block.includes('table.setAttribute')||!next.block.includes('showDossier'))throw Error('Candidate dossier block incomplete');
 const merged=current.slice(0,prior.a)+next.block+current.slice(prior.b);
 new vm.Script(merged.replace(/^<script>\s*|<\/script>\s*$/g,''));
 return merged;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(!process.argv[2])throw Error('Provide an isolated, backed-up Apps Script source export');
 const file=path.join(process.argv[2],'AsiRouter.html');
 const candidate=fs.readFileSync(new URL('../recovery/apps-script-editor/AsiRouter.html',import.meta.url),'utf8');
 const next=upgradeAuthorityRouter(fs.readFileSync(file,'utf8'),candidate);
 fs.writeFileSync(file,next);
 console.log('Patched authority dossier only; no production deploy performed.');
}
