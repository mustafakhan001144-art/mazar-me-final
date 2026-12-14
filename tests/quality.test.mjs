import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const page=readFileSync(new URL('../TaskCenter.html',import.meta.url),'utf8');
const code=page.split('<!-- quality:start -->')[1].split('</script>')[0].split('<script>')[1];
const q=runInNewContext(code+';MZQuality',{});
const day='2026-12-10';
const task={id:'M12',owner:'personal-name',name:'بررسي سرك',lane:'open',due:'2026-12-09'};
test('Dari variants, exact digits and opt-in typo matching',()=>{
  const rows=[task,{...task,id:'M13',name:'construction'}];
  assert.equal(q.search(rows,'بررسی سرک',false)[0],task);
  assert.equal(q.search(rows,'M۱۲',true).length,1);
  assert.equal(q.search(rows,'constructon',false).length,0);
  assert.equal(q.search(rows,'constructon',true).length,1);
});
test('Duplicate IDs cannot be opened and prevent aggregate generation',()=>{
  const {issues,summary}=q.review([task,task],day);
  assert.equal(summary,null);
  assert.equal(issues.length,2);
  assert.ok(issues.every(i=>!i.canOpen));
});
test('Invalid date, owner, ID, title or state blocks summary',()=>{
  for(const patch of [{due:'2026-02-29'},{owner:''},{id:''},{name:''},{lane:'invalid'}])
    assert.equal(q.review([{...task,...patch}],day).summary,null);
});
test('Internal aggregate excludes all record fields and closed overdue tasks',()=>{
  const {summary}=q.review([task,{...task,id:'M13',lane:'closed'}],day);
  assert.deepEqual({...summary},{version:1,scope:'authorized-tasks',day,open:1,progress:0,review:0,closed:1,overdue:1});
  assert.equal(q.validate({...summary,email:'x'}),false);
});
