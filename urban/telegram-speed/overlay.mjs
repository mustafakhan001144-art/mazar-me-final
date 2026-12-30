import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {Script} from 'node:vm';
// Speed + poison-pill overlay, applied after telegram-wizard and telegram-relay.
// 1) Long-poll loop inside one execution: the 1-minute trigger stays, but each
//    run keeps listening for up to ~4 minutes, so wizard replies arrive in
//    seconds instead of waiting for the next trigger. Lease, per-update
//    offset persistence and idempotency are unchanged. Polling stops at
//    240 s, batch processing at 285 s, leaving a wide margin under the
//    6-minute Apps Script execution limit for sync, brief and cleanup.
//    A long-poll network failure after the first successful poll ends the
//    run cleanly; the next trigger resumes from the saved offset.
// 2) Instant photo acknowledgement before download/Drive work, once per
//    update (cached), so a retry does not repeat it.
// 3) Mid-size photo variant (~1280px) instead of the largest, still bounded
//    by the existing 3 MB and type checks.
// 4) Poison-pill cap: a failing head update is retried across triggers, but
//    after 3 attempts it is dead-lettered (recorded in poll state, last 20,
//    no message content) and the offset advances so later citizens are not
//    blocked forever. Transient lock contention (BOT_BUSY) never counts
//    toward the cap and never dead-letters a good complaint.
// 5) Relay backoff: a failing complaints sync keeps its pending marker but
//    backs off exponentially (1 min doubling to 1 h) instead of rerunning
//    the full sync every minute; a newly committed complaint (force) always
//    retries immediately, and success clears the backoff.
export const patches=[
["function mzt168Photo_(token,photo){",
"function mzt170PhotoChoice_(candidates){\n const sorted=[...candidates].sort((a,b)=>((Number(a.width)||0)*(Number(a.height)||0))-((Number(b.width)||0)*(Number(b.height)||0)));\n return sorted.find(p=>Math.max(Number(p.width)||0,Number(p.height)||0)>=1280)||sorted[sorted.length-1];\n}\nfunction mzt168Photo_(token,photo){"],
[" const chosen=candidates.reduce((a,b)=>(Number(b.width)||0)*(Number(b.height)||0)>(Number(a.width)||0)*(Number(a.height)||0)?b:a);",
" const chosen=mzt170PhotoChoice_(candidates);"],
["  let bytes;try{bytes=mzt168Photo_(token,m.photo)}",
"  const ackKey='mzt170:ack:'+id+':'+u.update_id;\n  if(!cache.get(ackKey)){try{send('عکس دریافت شد، در حال ثبت…',remove);cache.put(ackKey,'1',1800)}catch(_){}}\n  let bytes;try{bytes=mzt168Photo_(token,m.photo)}"],
["  const cycleStarted=Date.now();\n  const updates=mzt159Api_(token,'getUpdates',{offset:state.offset,limit:32,timeout:0,allowed_updates:['message']});\n  if(!Array.isArray(updates))throw Error('BOT_UPDATE');\n  for(const u of updates){\n   if(Date.now()-cycleStarted>=45000)break;",
"  const cycleStarted=Date.now(),pollDeadline=cycleStarted+240000;\n  let polls=0,stop=false;\n  while(!stop&&polls<16&&(polls===0||Date.now()<pollDeadline)){\n   if(p.getProperty(MZT159_ENABLED_)!==id||p.getProperty('TELEGRAM_BOT_TOKEN')!==token)break;\n   const wait=polls===0?0:Math.max(1,Math.min(20,Math.floor((pollDeadline-Date.now())/1000)));\n   let updates;\n   try{updates=mzt159Api_(token,'getUpdates',{offset:state.offset,limit:32,timeout:wait,allowed_updates:['message']})}\n   catch(e){if(polls===0)throw e;break}\n   polls++;\n   if(!Array.isArray(updates))throw Error('BOT_UPDATE');\n   for(const u of updates){\n   if(Date.now()-cycleStarted>=285000){stop=true;break}"],
["   state.offset=u.update_id+1;\n   p.setProperty(MZT159_STATE_,JSON.stringify(state));\n  }\n  if(sync)relayOk=mzt169RelayPending_(p,true);",
"   state.offset=u.update_id+1;\n   p.setProperty(MZT159_STATE_,JSON.stringify(state));\n   }\n   if(sync){relayOk=mzt169RelayPending_(p,true);sync=false}\n  }"],
["   try{sync=mzt159Update_({token,id,secret,c,cache},u)||sync}\n   catch(_){\n    // Leave the update queued for recovery, without returning a false receipt.\n    throw Error('BOT_RETRY');\n   }",
"   try{sync=mzt159Update_({token,id,secret,c,cache},u)||sync;if(state.fail?.update===u.update_id)delete state.fail}\n   catch(e){\n    const code=String(e?.message||'BOT_RETRY').slice(0,40);\n    // Lock contention is transient: back off to the next trigger and never\n    // count it toward the cap, so a good complaint is not dead-lettered.\n    if(code==='BOT_BUSY')throw Error('BOT_RETRY');\n    const attempts=(state.fail?.update===u.update_id?Number(state.fail.attempts)||0:0)+1;\n    if(attempts<3){\n     state.fail={update:u.update_id,attempts,error:code,at:new Date().toISOString()};\n     p.setProperty(MZT159_STATE_,JSON.stringify(state));\n     // Leave the update queued for recovery, without a false receipt.\n     throw Error('BOT_RETRY');\n    }\n    // Poison pill: record metadata only (no message content), then fall\n    // through so the offset advances and later citizens continue.\n    state.dead=[...(Array.isArray(state.dead)?state.dead:[]),{update:u.update_id,attempts,error:code,at:new Date().toISOString()}].slice(-20);\n    delete state.fail;state.health='dead-letter';\n   }"],
["function mzt169RelayPending_(p,force){\n try{\n  if(!force&&!p.getProperty('MZT169_RELAY_PENDING'))return true;\n  mzt169MarkRelay_(p);\n  const r=muComplaintsSync_();\n  if(r?.ok!==true)return false;\n  p.deleteProperty('MZT169_RELAY_PENDING');\n  return true;\n }catch(_){return false}\n}",
"function mzt169RelayPending_(p,force){\n try{\n  if(!force&&!p.getProperty('MZT169_RELAY_PENDING'))return true;\n  // Back off a failing sync instead of rerunning it every minute forever.\n  // The pending marker stays, a forced retry (new complaint) always runs,\n  // and success clears the backoff. No row content is recorded here.\n  let fail=null;try{fail=JSON.parse(p.getProperty('MZT170_RELAY_FAIL')||'null')}catch(_){}\n  if(!force&&fail&&Number(fail.next)>Date.now())return false;\n  mzt169MarkRelay_(p);\n  const r=muComplaintsSync_();\n  if(r?.ok!==true){\n   const attempts=(Number(fail?.attempts)||0)+1;\n   const wait=Math.min(3600,60*Math.pow(2,Math.min(attempts-1,6)));\n   p.setProperty('MZT170_RELAY_FAIL',JSON.stringify({attempts,next:Date.now()+wait*1000,at:new Date().toISOString()}));\n   return false;\n  }\n  p.deleteProperty('MZT169_RELAY_PENDING');\n  p.deleteProperty('MZT170_RELAY_FAIL');\n  return true;\n }catch(_){return false}\n}"]
];
export function patch(source){for(const [before,after] of patches){if(source.includes(after)){if(source.split(after).length!==2||source.replace(after,'').includes(before))throw Error('Ambiguous already-applied telegram speed/poison-pill anchor');continue;}if(source.split(before).length!==2)throw Error('Missing or ambiguous telegram speed/poison-pill anchor '+before.slice(0,60));source=source.replace(before,()=>after)}new Script(source);return source}
if(process.argv[2]){const path=join(process.argv[2],'MazarUrban.js');writeFileSync(path,patch(readFileSync(path,'utf8')));}
