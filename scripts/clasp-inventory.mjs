import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {appendFileSync} from 'node:fs';
import assert from 'node:assert/strict';

export const production='AKfycbx8Z5tKddlcYGvY95b7XoD3j9G54du4VM0lPM42mXcekxEXxw3hVEVzZgifRSGB7QL_gA';
export const keep=[
 ['AKfycbwv9NOrM2_Op463H3c1lGHnVupw_gFQTbi3wsTqCArO',undefined],
 ['AKfycby3hF-H_UnokvTCsnOWVQbmEanFJp0TiQQ-rurRUjlR2n4k3kp1tPyJPRSt25152xjtPA',48],
 ['AKfycbw4ipDmKBT7QSmJm3pIrGMfMOFOESaFPIH8SIceGxZhGNLRYXLPZ8VGrg48xagxvVNcCw',52],
 [production,102]
];
export const targets=[
 'AKfycbxzcpJBwumsMTmk9Ha0Kl-EeEivpT05U3Bzog9lmjVB8BdNYTQlWbheMc-XBxbjLcPvMA',
 'AKfycbwkuFYBq2G_O-aXlv4J1-KhZ_yooaZMxwO8dIZlie8C8W2Ox-sbJWSLc-SuaABmeOcn7A',
 'AKfycbzVH0OvjcYtY2V3DG330KWvkDEN8VShwNn6R0DxTvO95xc_KhpTQqDZIBeO2Sh6GJHmHg',
 'AKfycbyL57RBlD09FD0mRteFY64-8R4HCH9M4vW_lxmz8XPO3n3sbGpo_w9bghzEeTefBYYucg',
 'AKfycbwUbISXcRJiup3_lsS2Ie1jA6VgAp84yRpYpmsWF9PkadMWVSMEr47QcYyulh4nC7BG',
 'AKfycbxJx6IYiX5NhukyZqr8XSy-MSY9b-PmtJEMfx5FU5GcmIoKb3nyWjb7YoPdQsXxGZG55g',
 'AKfycbw7KXfbd_-X97qENYAMHxKGUYNvlUPwn6ndXqj-G8vyyL6ZoQ6Drn3b6lsCRnsFurvM4A',
 'AKfycbxtbqMyb-K6prZBkthQYV3XjIR8aqsnAgDEXH9um1x_Dw0Vc-wJPWmnPjNrUcEYyqHjWg',
 'AKfycbyrSwzjLpfSn46X6tH6sZ7P91zl568BWPYuunPDms6Iia69ljL7ZAPBVvVFEXdZRdeagQ',
 'AKfycbywJX9uvVC2_wSAZXYATpj6Byzi_wngv0FCU-PyuidKf50M8ObLwrnwwUGHHc97qgHM8g',
 'AKfycbzFOwKgOd4ycBSDlRBRnlvI-G0x3aIcqEhQcT9_qwRKmC9r3DwvuknTOfwH0n1pi8_l',
 'AKfycbwu8WkviuySes73cqyzYL57svDBtBGzr0nzmES_6PMpshWEz-Mvha-f7y3n9KTrQAPtQw',
 'AKfycbyMCU7t_qzFGck2E7yO1pMrmbVT4CUqzsiuJp4FoWlbg5aN_ey5-SP87cbsEqZwZHLn9A',
 'AKfycbyfzfoMa9LG61Xnxswd63fo1GqATOBaDZgHaUMS1Z1EzVkm5EqHRMaNxmJObf1BShawkA'
];
export const hashes='eb1261a 06aeaab bc39ce9 8833df6 0b9cfdc 281593e 273e8fd 96eade7 d3dcf9a a9eaf08 a69262e a732a73 35ea944 d9b023f'.split(' ');
export function plan(rows){
 const map=new Map(rows.map(r=>[r.deploymentId,r]));
 assert.equal(map.size,rows.length);
 for(const [id,v] of keep){
   assert(map.has(id),'Protected deployment missing '+(v??'HEAD'));
   assert.equal(map.get(id).versionNumber??undefined,v);
 }
 const pending=rows.filter(r=>!keep.some(([id])=>id===r.deploymentId));
 for(const r of pending){
   const i=targets.indexOf(r.deploymentId);
   assert(i>=0,'Unknown deployment at version '+r.versionNumber);
   assert.equal(r.versionNumber,89+i);
   assert(/^Candidate [a-f0-9]{40}$/.test(r.description)&&r.description.startsWith('Candidate '+hashes[i]));
 }
 return pending;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const list=()=>JSON.parse(execFileSync('clasp',['list-deployments','--json'],{encoding:'utf8'}));
 const report=rows=>{
   const live=rows.filter(r=>r.deploymentId===production);
   assert.equal(live.length,1);
   assert.equal(live[0].versionNumber,Number(process.env.EXPECTED_LIVE));
   const summary='Production V'+live[0].versionNumber+' | Active '+rows.length+' | Versions '+rows.map(r=>r.versionNumber??'HEAD').join(', ');
   console.log(summary);
   if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary+'\n\n');
 };
 const before=list();report(before);
 if(process.env.RELEASE_ACTION==='inspect'&&process.env.EXPECTED_LIVE==='102'){
   try{
     console.log('Verified candidate IDs: '+plan(before).length);
   }catch(error){
     console.log('Cleanup blocked: '+error.message);
     for(const row of before){
       if(!keep.some(([id])=>id===row.deploymentId)&&!targets.includes(row.deploymentId)){
         console.log('Unmatched deployment V'+row.versionNumber+' '+row.deploymentId);
       }
     }
   }
 }
 if(process.env.RELEASE_ACTION==='archive-89-102'){
   assert.equal(process.env.GITHUB_REF,'refs/heads/main');
   assert.equal(process.env.DEPLOYMENT_ID,production);
   assert.equal(process.env.EXPECTED_LIVE,'102');
   assert(!process.env.TARGET_VERSION);
   for(const r of plan(before)){
     const fresh=plan(list()).find(x=>x.deploymentId===r.deploymentId);
     if(!fresh)continue;
     console.log('Archiving candidate V'+fresh.versionNumber);
     execFileSync('clasp',['delete-deployment',fresh.deploymentId,'--json'],{stdio:['ignore','pipe','inherit']});
   }
   const after=list();report(after);assert.equal(plan(after).length,0);
 }
}
