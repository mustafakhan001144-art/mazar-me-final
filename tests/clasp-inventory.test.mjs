import test from 'node:test';
import assert from 'node:assert/strict';
import {plan,targets,keep,hashes,production} from '../scripts/clasp-inventory.mjs';
const protectedRows=keep.map(([deploymentId,versionNumber])=>({deploymentId,versionNumber}));
const batch=targets.map((deploymentId,i)=>({deploymentId,versionNumber:i+89,description:'Candidate '+hashes[i].padEnd(40,'0')}));
const rows=[...protectedRows,...batch];
test('Only reviewed candidates including duplicate 102, never staff URL',()=>{
 assert.equal(plan(rows).length,14);
 assert(!plan(rows).some(r=>r.deploymentId===production));
 assert.equal(plan(protectedRows).length,0);
 assert.equal(plan(rows.slice(0,7)).length,3);
});
test('Reject drift before archiving anything',()=>{
 for(const r of protectedRows)assert.throws(()=>plan(rows.filter(x=>x!==r)));
 for(const patch of [{deploymentId:'other'},{description:'Production'},{versionNumber:52}]){
   assert.throws(()=>plan([...rows.slice(0,-1),{...batch.at(-1),...patch}]));
 }
 assert.throws(()=>plan([...rows,rows[0]]));
});
