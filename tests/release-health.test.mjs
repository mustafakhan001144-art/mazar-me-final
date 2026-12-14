import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=f=>readFileSync(new URL('../server/'+f+'.gs',import.meta.url),'utf8');
test('A denied staff check cannot fall through to a second database read',()=>{
 const src=read('WorkflowHubServer');
 let reads=0;
 const ctx={mzRequireStaff_(){throw Error('staff denied')},readDb_(){reads++}};
 runInNewContext(src.slice(src.indexOf('function workflowHubContext_'),src.indexOf('function workflowHubStaff_')),ctx);
 assert.throws(()=>ctx.workflowHubContext_(),/staff denied/);
 assert.equal(reads,0);
});
const old='1R4WGtwkjr4GaCGgH3kzdIhHBGmfPuVsk',target='1qHJ5XXftVhat9ZPiqC-cpm0IXL-goY9p';
function fixture(){
 const p={MZ_BACKUPS:old,MZ_LAST_BACKUP_MANIFEST:'previous',MZ_LAST_BACKUP:'past'};
 const db={projects:[{}]};
 const folder={isTrashed:()=>false,getSharingAccess:()=>1,getEditors:()=>[],getViewers:()=>[],getOwner:()=>({getEmail:()=> 'owner'})};
 const ctx={p,config_:()=>({book:'1ltPwKEYl5bQbCwog6xUItR8WIdDu5Zwhth77BNy_IfI',owner:'owner',mode:'live',backups:p.MZ_BACKUPS}),
   requireOwner_(){},locked_:f=>f(),DriveApp:{Access:{PRIVATE:1},getFolderById:()=>folder,
   getFileById:()=>({getParents:()=>({next:()=>({getParents:()=>({next:()=>({getId:()=>target})})})}),getBlob:()=>({getDataAsString:()=>'{}'})})},
   props_:()=>({getProperty:k=>p[k],setProperties:v=>Object.assign(p,v),setProperty:(k,v)=>p[k]=v}),
   readDb_:()=>({db}),createBackup_:c=>{assert.equal(c.backups,target);p.MZ_LAST_BACKUP='now';return p.MZ_LAST_BACKUP_MANIFEST='new'},
   validateBackup_:()=>({tables:db})};
 const src=read('MazarProductionCore');
 runInNewContext(src.slice(src.indexOf('function mzRepairLiveBackup_')),ctx);
 return {ctx,folder,p};
}
test('Only switch destinations after complete backup validation',()=>{
 const {ctx,p}=fixture();
 ctx.mzRepairLiveBackup_();
 assert.equal(p.MZ_BACKUPS,target);
 assert.equal(p.MZ_LAST_BACKUP_MANIFEST,'new');
 assert.throws(()=>ctx.mzRepairLiveBackup_());
});
test('Refuse shared destinations and preserve the prior manifest on failure',()=>{
 const {ctx,folder,p}=fixture();
 folder.getEditors=()=>['other'];
 assert.throws(()=>ctx.mzRepairLiveBackup_(),/ownership/);
 folder.getEditors=()=>[];
 ctx.validateBackup_=()=>({tables:{projects:[]}});
 assert.throws(()=>ctx.mzRepairLiveBackup_(),/Incomplete/);
 assert.equal(p.MZ_BACKUPS,old);
 assert.equal(p.MZ_LAST_BACKUP_MANIFEST,'previous');
 assert.equal(p.MZ_LAST_BACKUP,'past');
});
test('Visible repair command rejects non-owners before invoking the helper',()=>{
 const {ctx}=fixture();
 let calls=0;
 ctx.mzRepairLiveBackup_=()=>{calls++;return 'verified'};
 ctx.requireOwner_=()=>{throw Error('owner only')};
 assert.throws(()=>ctx.repairLiveBackup(),/owner only/);
 assert.equal(calls,0);
 ctx.requireOwner_=()=>{};
 assert.equal(ctx.repairLiveBackup(),'verified');
 assert.equal(calls,1);
});
