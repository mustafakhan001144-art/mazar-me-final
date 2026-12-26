import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
const html=readFileSync(join(process.env.V139_CANDIDATE,'MazarUrbanUI.html'),'utf8');
const start=html.indexOf('<style id="muManagerAgentSkin">');
assert.ok(start>=0);
const end=html.indexOf('</script>',start)+9;
const frag=html.slice(start,end);
const c=vm.createContext({window:{}});vm.runInContext(frag.match(/<script>([\s\S]+)<\/script>/)[1],c);
const api=c.window.MazarManagerAgent;
const data={admin:true,records:[{k:'projects',id:'PRJ-1405-0001',title:'Road works',due:'2026-12-01',state:'open',unit:'U01'},{k:'complaints',id:'C1',title:'PRIVATE CITIZEN',state:'open'},{k:'projects',id:'PRJ-1405-0002',title:'Draft canal',state:'draft'},{k:'tasks',id:'TSK-1405-0001',title:'Check evidence',state:'open',due:'2026-12-26'}],executive:{projects:[{id:'PRJ-1405-0001',risks:['delayed']}]},urban:{role:'manager',asOf:'2026-12-26',totals:{open:3,overdue:1,today:1,approvals:0,unassigned:1,undated:2},riskProjects:1,coverage:{verified:4},districts:[{id:'N02',name:'District 2',open:2,overdue:1,quality:'reported'}],workload:[{owner:'X',open:1,overdue:1}],actions:[{kind:'tasks',id:'TSK-1405-0001',title:'Check evidence',reason:'due today',days:0,districts:['N02']},{kind:'projects',id:'PRJ-1405-0001',title:'Road works',reason:'overdue',days:-25,districts:['N02']}]}};
test('today and overdue show actual authorized cases and do not invent deadlines',()=>{
 let r=api.analyze('what should I do today?',data);assert.match(r.lines.join(' '),/Overdue 1/);assert.equal(r.rows.length,2);
 r=api.analyze('overdue',data);assert.equal(r.rows.length,1);assert.equal(r.rows[0].index,0);assert.equal(r.links[0].key,'late');
});
test('district and exact case queries accept Persian digits and return actual case indices',()=>{
 let r=api.analyze('ناحیه ۲',data);assert.match(r.lines.join(' '),/District 2/);assert.equal(r.links[0].key,'district:2');
 r=api.analyze('PRJ-۱۴۰۵-۰۰۰۲',data);assert.equal(r.rows[0].index,2);assert.match(r.rows[0].detail,/Draft/);
});
test('complaints never expose citizen narrative; missing sync unconfirmed',()=>{
 const r=api.analyze('complaints',data,{complaints:{ok:false}});assert.doesNotMatch(JSON.stringify(r),/PRIVATE CITIZEN/);assert.match(r.lines.join(' '),/unconfirmed/);
 assert.equal(api.analyze('PRIVATE CITIZEN',data).rows.length,0);
});
test('letter counts distinguished from unified total and exact original reference',()=>{
 const r=api.analyze('مکتوب ۶۷۹',data,{authority:{letters:166,instructions:194,missingDate:194,missingUnit:0}},{letters:[{Official_Number:'679',Subject:'PMRS',Issue_Date:'1448/6/17',Responsible_Unit:'Technical',instructions:[{},{}]}]});
 assert.match(r.lines.join(' '),/166/);assert.match(r.lines.join(' '),/PMRS/);assert.equal(r.links[0].key,'documents');
});
test('staff and leadership do not have manager agent access',()=>{
 const x=api.analyze('today',{...data,admin:false});assert.equal(x.title,'Access denied');assert.equal(x.rows.length,0);
 const y=api.analyze('today',{...data,urban:{role:'mayor'}});assert.equal(y.title,'Access denied');
});
test('agent has no external API, no task-write call and no open-ended execution',()=>{
 assert.doesNotMatch(frag,/\bfetch\s*\(|XMLHttpRequest|api\.approve\(|api\.persist\(|eval\s*\(/);
 const r=api.analyze('unrelated quantum mechanics',data);assert.equal(r.rows.length,0);assert.match(r.lines.join(' '),/Try a dossier ID/);
});

test('provider status is read-only and explicit approved request is required',()=>{
 const s=vm.createContext({});vm.runInContext(readFileSync(join(process.env.V139_CANDIDATE,'MazarUrban.js'),'utf8'),s);
 let calls=0;s.unContext_=()=>({admin:true,user:{role:'admin'},config:{},db:{},today:'2026-12-26'});
 s.unAdmin_=()=>true;s.mzRadarAdmin_=()=>true;s.aiEnabled_=()=>true;
 s.advisor_=(config,db,user,input)=>{calls++;assert.equal(input.action,'officePlan');return {actions:[{kind:'tasks',id:'T1',action:'Check evidence',expert:{name:'Expert'},suggestedDate:'2026-12-27'}]}};
 assert.equal(s.muAgentRpc_({op:'urbanAgentStatus'}).value.enabled,true);assert.equal(calls,0);
 assert.equal(s.muAgentRpc_({op:'urbanAgentPlan',confirm:false,language:'fa'}).code,'INVALID');assert.equal(calls,0);
 assert.equal(s.muAgentRpc_({op:'urbanAgentPlan',confirm:true,language:'fa'}).value.actions[0].id,'T1');assert.equal(calls,1);
 s.mzRadarAdmin_=()=>false;assert.equal(s.muAgentRpc_({op:'urbanAgentPlan',confirm:true,language:'fa'}).code,'ACCESS');assert.equal(calls,1);
});
