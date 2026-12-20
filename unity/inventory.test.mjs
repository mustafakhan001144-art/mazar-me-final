import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {inventory, equals, compare, assertKnown, reviewedInventory} from './inventory.mjs';
const h = c => c.repeat(64);
const base = new Map([['Code.js',h('a')],['appsscript.json',h('b')],['Old.js',h('c')]]);
const final = new Map([['Code.js',h('d')],['appsscript.json',h('b')],['New.js',h('e')]]);
const legacy = new Map([['Code.js',h('f')],['appsscript.json',h('b')]]);
const expected = {project:'example',deployment:'production',version:127,candidateCommit:'commit'};
const lock = {schema:1,status:'REVIEWED',...expected,files:Object.fromEntries(legacy)};
test('complete recovered and final inventory accepted',()=>{assertKnown(base,base,final);assertKnown(final,base,final)});
test('historical deployment is reported independently, not approved',()=>{
 const r=compare(legacy,base,final);assert.equal(r.exactBaseline,false);assert.equal(r.exactCandidate,false);
 assert.equal(r.files.find(x=>x.name==='Code.js').status,'REVIEW_REQUIRED');
 assert.equal(r.files.find(x=>x.name==='New.js').status,'MISSING');
 assert.throws(()=>assertKnown(legacy,base,final));
});
test('mixed sources, missing files, extras and unknown content fail editor gate',()=>{
 for(const x of [new Map([['Code.js',h('d')],['appsscript.json',h('b')],['Old.js',h('c')]]),new Map([['Code.js',h('a')]]),new Map([...base,['Extra.js',h('a')]]),legacy])assert.throws(()=>assertKnown(x,base,final));
});
test('historical source lock is bound to exact deployed source and candidate identity',()=>{
 assert.ok(equals(legacy,reviewedInventory(lock,expected)));
 for(const key of Object.keys(expected))assert.throws(()=>reviewedInventory({...lock,[key]:'different'},expected));
 assert.throws(()=>reviewedInventory({...lock,status:'PENDING'},expected));
 assert.throws(()=>reviewedInventory({...lock,files:{'Code.js':h('f')}},expected));
 assert.equal(equals(new Map([...legacy,['Extra.js',h('a')]]),reviewedInventory(lock,expected)),false);
});
test('normalizes CRLF and Apps Script extensions, rejects duplicate identities and non-files',()=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'unity-inventory-'));try{
 fs.writeFileSync(path.join(d,'Code.gs'),'x\r\n');fs.writeFileSync(path.join(d,'.clasp.json'),'{}');const first=inventory(d);
 fs.renameSync(path.join(d,'Code.gs'),path.join(d,'Code.js'));fs.writeFileSync(path.join(d,'Code.js'),'x\n');assert.ok(equals(inventory(d),first));
 fs.writeFileSync(path.join(d,'Code.gs'),'x\n');assert.throws(()=>inventory(d));fs.unlinkSync(path.join(d,'Code.gs'));fs.mkdirSync(path.join(d,'nested'));assert.throws(()=>inventory(d));
 }finally{fs.rmSync(d,{recursive:true,force:true})}
});
