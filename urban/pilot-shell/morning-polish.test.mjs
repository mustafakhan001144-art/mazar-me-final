import test from 'node:test';
import assert from 'node:assert/strict';
import {viewPermissions} from './morning-polish.mjs';
test('mayor sees no task actions, focal disabled, note shown',()=>{
  const v=viewPermissions('mayor');
  assert.equal(v.showTaskActions,false);
  assert.equal(v.focalFieldsDisabled,true);
  assert.match(v.readonlyNote,/read \/ decision only/);
});
test('owner and staff see actions, focal enabled, no note',()=>{
  for(const r of ['owner','staff']){
    const v=viewPermissions(r);
    assert.equal(v.showTaskActions,true);
    assert.equal(v.focalFieldsDisabled,false);
    assert.equal(v.readonlyNote,'');
  }
});
test('unknown role gets read-only screen',()=>{
  const v=viewPermissions('unknown');
  assert.equal(v.showTaskActions,false);
  assert.equal(v.focalFieldsDisabled,true);
});
