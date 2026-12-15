import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';

const checkout=fileURLToPath(new URL('../',import.meta.url));
const read=path=>readFileSync(path,'utf8');
const requireOnce=(source,part)=>{
  assert.equal(source.split(part).length,2,'Live source differs at a staff login integration point');
};
const corePaths=['MazarProductionCore.js','MazarProductionCore.gs'].filter(existsSync);
assert.equal(corePaths.length,1,'Expected one production core');
const corePath=corePaths[0];
let core=read(corePath);
const repositoryCore=read(resolve(checkout,'server/MazarProductionCore.gs'));
const email="  const email = (Session.getActiveUser().getEmail() || '').toLowerCase().trim();";
const start=repositoryCore.indexOf('  const verifiedEmail =');
const end=repositoryCore.indexOf('\n  if (!email',start);
assert(start>=0 && end>start);
requireOnce(core,email);
core=core.replace(email,repositoryCore.slice(start,end));
const actor='  const user = actor_(loaded.db, email, config.domain);';
requireOnce(core,actor);
core=core.replace(actor,actor+'\n  if (verifiedEmail) mzStaffOAuthCheckRole_(user);');
const route="    if (params.card === '1'";
const routeStart=repositoryCore.indexOf("    if (params.staffLogin === '1')");
const routeEnd=repositoryCore.indexOf(route,routeStart);
assert(routeStart>=0 && routeEnd>routeStart);
requireOnce(core,route);
core=core.replace(route,repositoryCore.slice(routeStart,routeEnd)+route);
new Script(core);
const hubPath=['WorkflowHubServer.js','WorkflowHubServer.gs'].find(existsSync);
assert(hubPath,'Workflow Hub must be installed');
const hub=read(hubPath).split('function workflowHubContext_()')[1]?.split('function workflowHubStaff_(')[0];
assert(hub?.includes('mzRequireStaff_()')&&!hub.includes('catch'), 'Staff authorization must stop on failure');

const taskCenter=read('TaskCenter.html');
const sourceTaskCenter=read(resolve(checkout,'TaskCenter.html'));
function replaceRpc(source,replacement){
  const start=source.indexOf('function rpc(');
  const end=source.indexOf('const isOverdue',start);
  assert(start>=0 && end>start && !source.slice(start+1,end).includes('function rpc('),'Expected one Task Center RPC function');
  return replacement===undefined?source.slice(start,end):source.slice(0,start)+replacement+source.slice(end);
}
const oldRpc=replaceRpc(taskCenter);
assert(oldRpc.includes('google.script.run')&&!oldRpc.includes('mazarVerifiedStaffCall'),'Unexpected live Task Center RPC');
const verifiedTaskCenter=replaceRpc(taskCenter,replaceRpc(sourceTaskCenter));
for(const [,source] of verifiedTaskCenter.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(source);
const auth=read(resolve(checkout,'server/StaffGoogleSignIn.gs'));
new Script(auth);
assert(!existsSync('StaffGoogleSignIn.js')&&!existsSync('StaffGoogleSignIn.gs'),'Staff login file already exists');
writeFileSync(corePath,core);
writeFileSync('TaskCenter.html',verifiedTaskCenter);
writeFileSync('StaffGoogleSignIn.js',auth);
console.log('Applied staff login to three files. Deployment manifest and all other source files preserved.');
