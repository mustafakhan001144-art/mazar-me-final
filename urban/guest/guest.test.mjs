import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('./Code.js',import.meta.url),'utf8');
const token='abcdef0123456789'.repeat(2);
const receipt='CMP-1405-'+token.toUpperCase();
const book='owner_only_test_spreadsheet';
const png={mime:'image/png',name:'private-name.png',
  base64:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aVXcAAAAASUVORK5CYII='};
const input={token,details:'=private content',phone:'0700000000',district:'12',category:'roads',
  address:'private address',gps:{lat:36.7,lng:67.1,accuracy:4},language:'fa',photo:png};
function fixture() {
  const rows=[['Ticket','Received','District','Category','Payload','Status']];
  const cache=new Map(),files=[];
  const user={getEmail:()=> 'owner@example.test'};
  const ownerFile={isTrashed:()=>false,getOwner:()=>user,getSharingAccess:()=> 'PRIVATE',getEditors:()=>[],getViewers:()=>[]};
  const f={rows,cache,files,ownerFile,book,locked:false,flushes:0};
  const sheet={
    getLastColumn:()=>rows[0].length,getLastRow:()=>rows.length,
    getRange:(r,c,h=1,w=1)=>({
      getValues:()=>rows.slice(r-1,r-1+h).map(row=>row.slice(c-1,c-1+w)),
      getValue:()=>rows[r-1][c-1],
      createTextFinder:pattern=>{
        assert.equal(c,1);
        return {
          useRegularExpression(){return this},matchCase(){return this},matchEntireCell(){return this},
          findAll:()=>rows.flatMap((row,i)=>new RegExp(pattern).test(row[0])?[{
            getValue:()=>row[0],getRow:()=>i+1
          }]:[])
        };
      }
    }),
    appendRow:row=>{
      assert(f.locked);
      if (f.failBefore) throw Error('private failure');
      if (f.concurrent) rows.push(['CMP-1405-'+'A'.repeat(32),'','2','roads','{}','pending']);
      rows.push([...row]);
      if (f.failAfter) throw Error('lost acknowledgement');
    }
  };
  const c=vm.createContext({
    Date:class extends Date {constructor(...a){super(...(a.length?a:['2026-12-26T10:11:12.000Z']))}},
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='COMPLAINTS_BOOK_ID'?f.book:null})},
    Session:{getEffectiveUser:()=>user},
    CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})},
    LockService:{getScriptLock:()=>({tryLock(){if(f.locked)return false;f.locked=true;return true},
      releaseLock(){assert(f.locked);f.locked=false}})},
    DriveApp:{Access:{PRIVATE:'PRIVATE'},getFileById:id=>{assert.equal(id,book);return ownerFile},
      createFile:blob=>{
        const file={...ownerFile,blob,getId:()=> 'private-photo',setTrashed:flag=>{file.trashed=flag}};
        files.push(file);return file;
      }},
    SpreadsheetApp:{
      openById:id=>{assert.equal(id,book);return {getSheetByName:name=>name==='QR_Inbox'?sheet:null}},
      flush:()=>{assert(f.locked);f.flushes++}
    },
    Utilities:{getUuid:()=>token,base64Decode:b=>[...Int8Array.from(Buffer.from(b,'base64'))],
      newBlob:(bytes,mime,name)=>({bytes,mime,name})},
    HtmlService:{createHtmlOutputFromFile:name=>({name,setTitle(){return this},addMetaTag(){return this}})}
  });
  vm.runInContext(source,c);
  f.c=c;
  return f;
}

test('standalone guest surface issues tickets in the Kabul Solar Hijri year',()=>{
  const {c}=fixture();
  assert.deepEqual(Object.keys(c).filter(k=>typeof c[k]==='function'&&!k.endsWith('_')&&k!=='Date').sort(),
    ['asi136PublicBootstrap','asi136SubmitComplaint','asi136Track','doGet']);
  assert.equal(c.doGet().name,'AsiComplaintForm');
  assert.equal(c.qrYear_(new Date('2026-03-20T19:29:59Z')),'1404');
  assert.equal(c.qrYear_(new Date('2026-03-20T19:30:00Z')),'1405');
});

test('anonymous submission uses only the private inbox and exposes only the receipt and approved status',()=>{
  const f=fixture(),{c,rows,cache,files}=f;
  f.concurrent=true;
  assert.deepEqual({...c.asi136PublicBootstrap()},{enabled:true,token});
  assert.deepEqual({...c.asi136SubmitComplaint(input)},{ticket:receipt});
  assert.equal(f.flushes,1);
  assert.deepEqual(rows[2].slice(0,4),[receipt,'2026-12-26T10:11:12.000Z','12','roads']);
  assert(!rows[2].some(v=>/^[=+@-]/.test(v)));
  assert.deepEqual(JSON.parse(rows[2][4]),{details:input.details,district:'12',category:'roads',gps:input.gps,
    address:input.address,phone:input.phone,language:'fa',photoId:'private-photo'});
  assert.equal(files[0].blob.name,receipt+'.png');
  cache.clear();
  assert.equal(c.asi136SubmitComplaint(input).ticket,receipt);
  assert.equal(files.length,1);
  assert.equal(rows.length,3);
  assert.deepEqual({...c.asi136Track(receipt)},{found:true,ticket:receipt,status:'pending'});
  rows[2][5]='open';
  assert.equal(c.asi136Track(receipt).status,'open');
  rows[2][5]='private office memo';
  assert.deepEqual({...c.asi136Track(receipt)},{found:false});
  assert.equal(c.asi136Track(receipt.replace('1405','1406')).found,false);
  assert.equal(c.asi136Track('.*').found,false);
});

test('private book and schema validation fail closed on startup and submission',()=>{
  for (const change of [
    f=>f.book=null,f=>f.ownerFile.getSharingAccess=()=> 'ANYONE',
    f=>f.ownerFile.getOwner=()=>null,f=>f.ownerFile.isTrashed=()=>true,
    f=>f.ownerFile.getEditors=()=>[{getEmail:()=> 'other@example.test'}],
    f=>f.ownerFile.getViewers=()=>[{getEmail:()=> 'other@example.test'}],
    f=>f.rows[0][4]='Other',f=>f.rows[0].push('Other'),f=>f.locked=true
  ]) {
    const f=fixture();
    f.c.asi136PublicBootstrap();
    change(f);
    assert.equal(f.c.asi136PublicBootstrap().enabled,false);
    assert.throws(()=>f.c.asi136SubmitComplaint(input),/ثبت شکایت ممکن نشد/);
    assert.equal(f.rows.length,1);
    assert.equal(f.files.length,0);
  }
});

test('reject invalid tokens, malformed fields, forged photos, spam and out-of-range coordinates',()=>{
  const {c,rows,files}=fixture();
  assert.throws(()=>c.asi136SubmitComplaint(input));
  c.asi136PublicBootstrap();
  for (const patch of [{company:'spam'},{district:'13'},{district:'=X'},{category:'other()'},{details:' '},
    {details:'x'.repeat(5001)},{language:'invalid'},{gps:{lat:91,lng:2}},{gps:{lat:3,lng:2,accuracy:-1}},
    {photo:{...png,mime:'image/jpeg'}},{photo:{...png,base64:'a'.repeat(4194308)}},{photo:{...png,base64:'YWJj'}}])
    assert.throws(()=>c.asi136SubmitComplaint({...input,...patch}),/ثبت شکایت ممکن نشد/);
  assert.equal(rows.length,1);
  assert.equal(files.length,0);
  c.asi136SubmitComplaint({token,category:'other',details:'case'});
  assert.equal(rows[1][2],'');
  assert.equal(files.length,0);
});

test('lost acknowledgments and retries preserve one private row and protect evidence',()=>{
  const f=fixture(),{c,rows,files}=f;
  c.asi136PublicBootstrap();
  f.failBefore=true;
  assert.throws(()=>c.asi136SubmitComplaint(input),/ثبت شکایت ممکن نشد/);
  assert.equal(files[0].trashed,true);
  assert.equal(f.locked,false);
  f.failBefore=false;
  f.failAfter=true;
  assert.equal(c.asi136SubmitComplaint(input).ticket,receipt);
  assert(!files[1].trashed);
  assert.equal(c.asi136SubmitComplaint(input).ticket,receipt);
  assert.equal(rows.length,2);
  assert.equal(files.length,2);
});

test('global work limits bound anonymous traffic without remembering identities',()=>{
  const {c,cache}=fixture();
  for(let i=0;i<90;i++)assert(c.asi136PublicBootstrap().enabled);
  assert.equal(c.asi136PublicBootstrap().enabled,false);
  assert(!JSON.stringify([...cache.entries()]).includes('owner@example'));
});
