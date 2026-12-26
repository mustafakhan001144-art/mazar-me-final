import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';
import {readFileSync} from 'node:fs';import {join} from 'node:path';
const task=readFileSync(join(process.env.V139_CANDIDATE,'TaskCenter.html'),'utf8'),ui=readFileSync(join(process.env.V139_CANDIDATE,'MazarUrbanUI.html'),'utf8');
const src=task.slice(task.indexOf('// MZ_ROLLING_FIVE_V1'),task.indexOf('function board('));
const c=vm.createContext({});vm.runInContext(src,c);
const rows=Array.from({length:9},(_,i)=>({id:'T'+i,lane:i===8?'closed':i===1?'review':'open',priority:i===2?'urgent':'normal',due:i===7?'':i===6?'2027-01-02':i===5?'2026-12-27':'2026-12-10',owner:i===7?'':'X'}));
test('five stable slots refill only from real authorized non-closed task rows',()=>{
 let r=c.mzNextFive_(rows,[],'2026-12-27');assert.equal(r.ids.length,5);assert.equal(r.active,8);assert.equal(r.waiting,3);assert.equal(r.ids[0],'T1');assert.equal(r.ids[1],'T2');assert.ok(!r.ids.includes('T8'));
 const prior=[...r.ids],closed=rows.map(t=>t.id===prior[0]?{...t,lane:'closed'}:t);
 r=c.mzNextFive_(closed,prior,'2026-12-27');assert.equal(r.ids.length,5);assert.equal(r.waiting,2);assert.ok(prior.slice(1).every((id,i)=>r.ids[i]===id));assert.ok(!r.ids.includes(prior[0]));assert.ok(!prior.includes(r.ids[4]));
 assert.equal(c.mzNextFive_([{id:'X',lane:'draft'},{id:'Y',lane:'closed'}],[],'2026-12-27').ids.length,0);
});
test('calendar uses strict dated active tasks, keeps unknown separate, never counts finished',()=>{
 const r=c.mzDateAlert_(rows,'2026-12-27');assert.equal(r.late,5);assert.equal(r.today,1);assert.equal(r.soon,1);assert.equal(r.undated,1);assert.equal(r.unassigned,1);assert.equal(r.end,'2027-01-03');
});
test('no separate data writes or task registration; canonical existing save/closure reloads and AI routes to same centre',()=>{
 assert.match(task,/await (run|n)\(\);if\((version|e)===dialogVersion\)dom\(['"]detail['"]\)\.close\(\);await load\(\)/);assert.match(task,/mazarStaffClose/);assert.match(task,/mazarStaffFollow/);
 assert.doesNotMatch(src,/\brpc\s*\(|localStorage|fetch\(|\.appendRow/);
 assert.match(ui,/MZ_OPERATIONS_AGENT_LINK_V1/);assert.match(ui,/button\[data-route="tasks"\]/);
});