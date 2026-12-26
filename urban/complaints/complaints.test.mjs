import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFileSync, writeFileSync, copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { applyComplaints } from './overlay.mjs';

const src = readFileSync(new URL('./MazarComplaints.js',import.meta.url),'utf8');
const candidate = process.env.V139_CANDIDATE || fileURLToPath(new URL('../../functional/v142base/',import.meta.url));
const columns = ['id','state','district','snapshot','details'];
const feedback = ['Feedback_ID','Details'];
const master = 'master_fake_workbook_id_v142';
const target = 'dedicated_workbook_id_v142';
const owner = 'owner@example.test';
const row = (n,state='open') => ['case-'+n,state,'U08-'+String(n).padStart(2,'0'),
  JSON.stringify({publicComplaint:{source:'public-qr',phone:'sealed'}}),'=private-details'];
const fixture = () => {
  const source = {complaints:[columns,row(1)],Citizen_Feedback:[feedback,['CF-1','personal']],
    MUIC_Config:[['Key','Value'],['COMPLAINTS_BOOK_ID',target]]};
  const dest = {complaints:[[...columns]],Citizen_Feedback:[[...feedback]]};
  const ids = {complaints:1,Citizen_Feedback:143010};
  const log = [], cache = new Map(), options = {mode:'live',owner,book:master};
  const drive = {isTrashed:()=>false,getSharingAccess:()=>'PRIVATE',getOwner:()=>({getEmail:()=>owner}),
    getEditors:()=>[],getViewers:()=>[]};
  const f = {source,dest,log,cache,options,drive,busy:false,locked:false,locks:0};
  const openById = id => {
    assert.ok([master,target].includes(id));
    const data = id === master ? source : dest;
    const sheet = name => !data[name] ? null : ({
      getSheetId:()=>ids[name],getLastRow:()=>data[name].length,getLastColumn:()=>data[name][0].length,
      getRange:(r,c,h,w)=>({getValues:()=>data[name].slice(r-1,r-1+h).map(v=>v.slice(c-1,c-1+w))})
    });
    return {getSheetByName:sheet,getId:()=>id,getSheets:()=>Object.keys(data).map(sheet)};
  };
  function batchUpdate({requests},id) {
    assert.equal(id,target); assert.ok(f.locked);
    log.push(requests);
    for (const {addSheet,appendCells} of requests) {
      if (addSheet) {
        const {title,sheetId} = addSheet.properties;
        assert.equal(title,'Complaint_Revisions');assert.ok(!Object.values(ids).includes(sheetId));
        ids[title]=sheetId;dest[title]=[];
      } else {
        const name = Object.keys(ids).find(k=>ids[k]===appendCells.sheetId);
        for (const item of appendCells.rows) {
          dest[name].push(Array.from(item.values,cell=>Object.values(cell.userEnteredValue||{})[0] ?? ''));
        }
      }
    }
    if (f.after) f.after();
  }
  const c = vm.createContext({
    COLUMNS_:{complaints:columns},WORKFLOW_HUB_SHEETS_:{Citizen_Feedback:feedback},
    config_:()=>options, DriveApp:{Access:{PRIVATE:'PRIVATE'},getFileById:id=>{assert.equal(id,target);return drive;}},
    SpreadsheetApp:{openById,flush:()=>{}},Sheets:{Spreadsheets:{batchUpdate}},
    CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v,ttl)=>{cache.set(k,v);f.ttl=ttl;}})},
    LockService:{getScriptLock:()=>({hasLock:()=>f.locked})},
    locked_:callback=>{f.locks++;assert.ok(!f.locked);if(f.busy) throw Error('busy');f.locked=true;
      try{return callback();}finally{f.locked=false;}}
  });
  vm.runInContext(src,c);
  return Object.assign(f,{c});
};

test('bootstrap reads back only verified anonymous counts for 12 districts, preserving all rows',()=>{
  const {c,source,dest,log,cache} = fixture();
  for(let i=2;i<=12;i++) source.complaints.push(row(i,i===2?'verified':i===3?'archived':'open'));
  source.complaints.push(row(13),row(14,'deleted'));
  const original = structuredClone(source);
  const h = c.muComplaintsHealth_();
  assert.ok(h.ok);assert.equal(h.status,'synced');assert.equal(h.complaints,13);assert.equal(h.open,11);
  assert.equal(h.feedback,1);assert.equal(h.incoming,13);assert.equal(h.unassigned,1);
  assert.deepEqual([...h.districts],Array(12).fill(1));
  assert.doesNotMatch(JSON.stringify([...cache.values()]),/personal|sealed|case-|private-details|workbook/);
  assert.equal(log[0][0].appendCells.rows[0].values[4].userEnteredValue.stringValue,'=private-details');
  assert.deepEqual(source,original);assert.deepEqual(dest.complaints,source.complaints);
  assert.deepEqual(dest.Citizen_Feedback,source.Citizen_Feedback);
  c.muComplaintsHealth_(); c.muComplaintsSync_(); assert.equal(log.length,1);
});

test('post-commit execution reuses lock, appends revisions and retries without duplicate IDs',()=>{
  const f = fixture(), {c,source,dest,log} = f;
  dest.complaints.push(row(1));dest.Citizen_Feedback.push([...source.Citizen_Feedback[1]]);
  assert.ok(c.muComplaintsSync_().ok);assert.equal(log.length,0);
  source.complaints[1][1]='verified';source.Citizen_Feedback[1][1]='new value';
  f.locked=true;
  c.muComplaintCommitted_(master);c.muComplaintCommitted_(master);
  assert.equal(f.locks,1);assert.equal(log.length,1);
  assert.deepEqual(dest.complaints[1],row(1));assert.equal(dest.Citizen_Feedback[1][1],'personal');
  assert.equal(dest.Complaint_Revisions.length,3);assert.equal(c.muComplaintsHealth_().open,0);
  source.complaints[1][1]='open';c.muComplaintCommitted_(master);assert.equal(c.muComplaintsHealth_().open,1);
  assert.equal(dest.Complaint_Revisions.length,4);
  source.complaints.push(row(2));c.muComplaintCommitted_('another');assert.equal(log.length,2);
});

test('unconfigured, shared, wrong owner, wrong schema, duplicate, orphan and demo targets fail closed',()=>{
  for(const change of [
    f=>delete f.source.MUIC_Config,
    f=>f.source.MUIC_Config[1][1]=master,
    f=>f.source.MUIC_Config.push(['COMPLAINTS_BOOK_ID',target]),
    f=>f.drive.getSharingAccess=()=> 'PUBLIC',
    f=>f.drive.getViewers=()=>[{getEmail:()=> 'another@example.test'}],
    f=>f.drive.getOwner=()=>null,
    f=>f.drive.isTrashed=()=>true,
    f=>f.dest.complaints[0][0]='bad',
    f=>f.source.complaints.push(row(1)),
    f=>f.dest.complaints.push(row(5)),
    f=>f.options.mode='demo'
  ]) {
    const f = fixture(); change(f); assert.equal(f.c.muComplaintsSync_().ok,false);assert.equal(f.log.length,0);
  }
});

test('lock contention, false success and lost acknowledgement recover without duplicate or lost records',()=>{
  const f=fixture();f.busy=true;
  assert.equal(f.c.muComplaintsSync_().status,'pending');assert.equal(f.log.length,0);
  f.busy=false;f.after=()=>{throw Error('private-details');};
  assert.doesNotThrow(()=>f.c.muComplaintCommitted_(master));
  assert.equal(f.c.muComplaintsHealth_().status,'unavailable');assert.equal(f.ttl,60);
  f.after=null;assert.ok(f.c.muComplaintsSync_().ok);assert.equal(f.ttl,900);assert.equal(f.log.length,1);
  f.source.complaints.push(row(2));f.after=()=>f.dest.complaints.pop();
  assert.equal(f.c.muComplaintsSync_().status,'unavailable');
  f.after=null;assert.equal(f.c.muComplaintsSync_().complaints,2);assert.equal(f.dest.complaints.length,3);
});

test('overlay verifies target, applies exact five hooks once and refuses drift before writing',()=>{
  const dir = mkdtempSync(join(tmpdir(),'mu-complaints-'));
  try {
    const files = ['.clasp.json','AsiV136.js','Code.js','AdminRecordCleanup.js','WorkflowHubServer.js'];
    for (const name of files) copyFileSync(join(candidate,name),join(dir,name));
    const read = name=>readFileSync(join(dir,name),'utf8');
    const config = read('.clasp.json');
    writeFileSync(join(dir,'.clasp.json'),'{}');
    assert.throws(()=>applyComplaints(dir),/target/);
    writeFileSync(join(dir,'.clasp.json'),config);
    const workflow = read('WorkflowHubServer.js');
    writeFileSync(join(dir,'WorkflowHubServer.js'),'/* changed */');
    assert.throws(()=>applyComplaints(dir),/mismatch/);
    assert.throws(()=>read('MazarComplaints.js'),/ENOENT/);
    writeFileSync(join(dir,'WorkflowHubServer.js'),workflow);
    const changed = applyComplaints(dir), first=changed.map(read);
    assert.equal(first[0],src);
    assert.deepEqual(first.slice(1).map(body=>body.match(/muComplaintCommitted_\(/g).length),[1,1,1,2]);
    applyComplaints(dir); assert.deepEqual(changed.map(read),first);
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('real QR submission hook mirrors only after atomic complaint and audit commit and preserves rate limits',()=>{
  const dir = mkdtempSync(join(tmpdir(),'mu-qr-'));
  try {
    for (const name of ['.clasp.json','AsiV136.js','Code.js','AdminRecordCleanup.js','WorkflowHubServer.js'])
      copyFileSync(join(candidate,name),join(dir,name));
    applyComplaints(dir);
    const {c,source,dest,cache,log} = fixture();
    source.complaints.splice(1);
    const db = {complaints:[],units:[{id:'U08-12'}],users:[{id:'admin',role:'admin',active:'yes'}]}, audit=[];
    const token = 'a'.repeat(32), input = {token,district:'12',details:'fixture',category:'roads'};
    const batch = c.Sheets.Spreadsheets.batchUpdate;
    const store = c.CacheService.getScriptCache();
    store.remove=k=>cache.delete(k);
    c.CacheService.getScriptCache=()=>store;
    Object.assign(c,{
      props_:()=>({getProperty:()=> '1'}),check_:(ok,code)=>{if(!ok) throw Error(code);},
      Utilities:{getUuid:()=>token},readDb_:()=>({db,indexes:{}}),time_:()=>({today:'2026-12-25',now:'now'}),
      MZCAL:{fromISO:()=>({solar:'1405'})},uuid_:()=> 'audit-fixture',batchRequests_:(cfg,idx,changes)=>changes
    });
    vm.runInContext(readFileSync(join(dir,'AsiV136.js'),'utf8'),c);
    assert.equal(c.asi136PublicBootstrap().token,token);
    c.Sheets.Spreadsheets.batchUpdate=()=>{throw Error('master offline');};
    assert.throws(()=>c.asi136SubmitComplaint(input),/master offline/);assert.equal(log.length,0);
    c.Sheets.Spreadsheets.batchUpdate=(body,id)=>{
      if(id!==master) return batch(body,id);
      const [newCase,event]=body.requests;
      assert.equal(event.row.record,newCase.row.id);
      audit.push(event);db.complaints.push(newCase.row);
      source.complaints.push(columns.map(k=>k==='snapshot'?JSON.stringify(newCase.row[k]):newCase.row[k]));
    };
    const saved = c.asi136SubmitComplaint(input);
    assert.equal(saved.ticket,'CMP-1405-'+token.toUpperCase());
    assert.deepEqual(Object.keys(saved),['ticket']);assert.equal(cache.has('asi136-public-'+token),false);
    assert.equal(c.asi136SubmitComplaint(input).ticket,saved.ticket);assert.equal(audit.length,1);
    assert.equal(log.length,1);assert.equal(dest.complaints[1][2],'U08-12');
    assert.equal(c.muComplaintsHealth_().districts[11],1);
    assert.throws(()=>c.asi136SubmitComplaint({...input,token:'b'.repeat(32)}),/access/);
  } finally {rmSync(dir,{recursive:true,force:true});}
});
