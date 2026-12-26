import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const candidate=process.env.V139_CANDIDATE;
const assembled=candidate&&existsSync(candidate+'/MazarUrban.js');
const source=(name,dir='src')=>readFileSync(assembled?candidate+'/'+name+'.js':
  new URL('../'+dir+'/'+name+'.js',import.meta.url),'utf8');
const owner='manager@example.test',id='SIG-'+'a'.repeat(32),second='SIG-'+'b'.repeat(32);
const at='2026-12-26T20:00:00.000Z';
const sample=(extra={})=>({id,title:'=1+1',date:'2026-12-26',source:'+خبر',url:'https://example.test/notice',
  kind:'government',scope:'مزارشریف',district:'N02',topic:'سرک',priority:'مهم',confidence:'متوسط',
  sentiment:'نامشخص',verification:'منبع مستقیم',risk:true,opportunity:false,action:'@review',...extra});
const packet=(items=[sample()])=>({asOf:at,healthy:1,checked:2,feeds:[{source:'test',status:'OK'}],scheduled:true,interval:true,items});
const review=(extra={})=>({op:'urbanRadarReview',id,state:'watch',related:'tasks|T1',version:0,...extra});

function fixture(){
  const storage=new Map(),tabs=new Map(),writes=[];
  const props={
    getProperty:k=>storage.get(k)??null,
    setProperty(k,v){storage.set(k,v);return this},
    setProperties(obj){for(const [k,v] of Object.entries(obj))this.setProperty(k,v);return this}
  };
  const book={
    getSheetByName:name=>tabs.get(name)||null,
    insertSheet(name){
      assert(!tabs.has(name));
      const rows=[],number=tabs.size+1;
      const sheet={rows,getSheetId:()=>number,getLastRow:()=>rows.length,getLastColumn:()=>rows[0]?.length||0,
        setFrozenRows:n=>assert.equal(n,1),
        getRange:(r,c,h,w)=>({
          setValues(values){
            assert.equal(rows.length,0,'only initial headers may use setValues');
            assert.deepEqual([r,c,h,w],[1,1,1,values[0].length]);
            rows.push(Array.from(values[0]));
          },
          getDisplayValues:()=>rows.slice(r-1,r-1+h).map(row=>row.slice(c-1,c-1+w).map(String))
        })
      };
      tabs.set(name,sheet);
      return sheet;
    }
  };
  const lock={busy:false,locked:false,attempts:0,
    tryLock(){this.attempts++;assert.equal(this.locked,false);return this.locked=!this.busy},
    releaseLock(){assert(this.locked);this.locked=false}
  };
  const ctx={props,book,at,admin:true,config:{book:'master',mode:'live',owner},
    user:{active:'yes',id:'A',role:'admin',email:owner}};
  const refs=new Map([['tasks|T1',{out:{k:'tasks',id:'T1',state:'open'}}],
    ['complaints|C',{out:{k:'complaints',id:'C',state:'open'}}],
    ['tasks|D',{out:{k:'tasks',id:'D',state:'draft'}}],['tasks|alias',{out:{k:'tasks',id:'T1',state:'open'}}]]);
  const batchUpdate=({requests},target)=>{
    assert.equal(target,'master');
    for(const {appendCells:req} of requests){
      assert.equal(req.fields,'userEnteredValue');
      const sheet=[...tabs.values()].find(s=>s.getSheetId()===req.sheetId);
      assert(sheet);
      if(sheet===tabs.get('MUIC_Radar_Reviews'))assert(lock.locked);
      for(const row of req.rows){
        assert.equal(row.values.length,sheet.getLastColumn());
        sheet.rows.push(Array.from(row.values,cell=>{
          if(!cell.userEnteredValue)return '';
          const entries=Object.entries(cell.userEnteredValue);
          assert.equal(entries.length,1);
          const [[type,value]]=entries;
          assert.equal(type,typeof value==='boolean'?'boolValue':typeof value+'Value');
          return value;
        }));
      }
    }
    writes.push(requests);
  };
  const c=vm.createContext({PropertiesService:{getScriptProperties:()=>props},
    SpreadsheetApp:{flush(){},openById:key=>{assert.equal(key,'master');return book}},
    Sheets:{Spreadsheets:{batchUpdate}},LockService:{getScriptLock:()=>lock},
    Utilities:{formatDate(date,tz,format){
      assert.equal(tz,'Asia/Kabul');assert.equal(format,'yyyy-MM-dd');
      return new Intl.DateTimeFormat('sv-SE',{timeZone:tz}).format(date);
    }}});
  if(assembled)vm.runInContext(source('UnityCore'),c);
  for(const js of [source('MazarComplaints','complaints'),source('MazarRadar'),source('MazarUrban')])vm.runInContext(js,c);
  Object.assign(c,{unContext_:()=>ctx,isManager_:u=>u.id==='A',unRecords_:()=>refs});
  if(!assembled)Object.assign(c,{unKey_:(kind,key)=>kind+'|'+key,unAdmin_:u=>u.role==='admin'&&u.active==='yes'&&c.isManager_(u)});
  const key=c.mzRadarKey_(ctx.config);
  const save=data=>c.mzRadarWrite_(props,key,data);
  const seed=()=>{const data=packet();data.persisted=c.mzRadarArchive_(ctx.config,data);save(data)};
  const rpc=q=>assembled?c.unityRpc(q):c.muIntel_(q);
  return {c,ctx,lock,props,key,storage,tabs,writes,save,seed,rpc,read:()=>c.mzRadarRead_(props,key)};
}

test('two snapshot generations preserve UTF-8 and isolate a partial write from the active manifest',()=>{
  const {storage,key,props,save,read}=fixture();
  const rows=Array.from({length:12},(_,i)=>sample({title:i+' مزارشریف 🏙 '.repeat(100)}));
  assert.equal(read(),null);
  save(packet(rows));
  const old=read();
  assert(old.chunks>1);
  assert.deepEqual(Array.from(old.items,x=>x.title),rows.map(x=>x.title));
  const next={...packet(rows.slice(1)),asOf:'2026-12-27T01:30:00.000Z'};
  const commit=props.setProperties;
  props.setProperties=obj=>{const [k,v]=Object.entries(obj)[0];storage.set(k,v);throw Error('interrupted')};
  assert.throws(()=>save(next),/interrupted/);
  assert.equal(read().asOf,old.asOf);
  assert.equal(read().items.length,rows.length);
  props.setProperties=commit;
  save(next);
  assert.notEqual(read().slot,old.slot);assert.equal(read().items.length,rows.length-1);
  save(packet([]));
  assert.equal(read().slot,old.slot);assert.equal(read().items.length,0);
  const active=key+'_'+old.slot+'_0';
  storage.set(active,JSON.stringify({at:next.asOf,rows}));
  assert.equal(read(),null,'a stale chunk must not cross generations');
  storage.delete(active);assert.equal(read(),null);
  storage.set(key,'{');assert.equal(read(),null);
  save(packet());assert.equal(read().items[0].id,id);
});

test('size limits trim oversized headlines and bound chunks, manifests and property slots',()=>{
  const {storage,key,save,read}=fixture();
  const records=Array.from({length:30},(_,i)=>sample({title:i+'ژ'.repeat(2550)}));
  for(let i=0;i<4;i++)save(packet([sample({title:'🚧'.repeat(3000)}),...records]));
  const saved=read();
  assert.equal(saved.limited,true);assert.equal(saved.chunks,12);assert.equal(saved.items.length,12);
  assert.equal(saved.items[0].title,records[0].title);
  assert(storage.size<=25);
  for(const [k,v] of storage)assert(Buffer.byteLength(v)<=(k===key?8200:7950));
  const previous=storage.get(key);
  assert.throws(()=>save({...packet(),feeds:['ژ'.repeat(4500)]}),/RADAR_HEADER/);
  assert.equal(storage.get(key),previous);assert.equal(read().items.length,12);
});

test('archive preserves typed literal cells, immutable IDs, Kabul day and independent run history',()=>{
  const {c,ctx,tabs,writes}=fixture();
  const archive=data=>c.mzRadarArchive_(ctx.config,data);
  const data=packet([sample(),sample({title:'duplicate'}),sample({id:second,risk:false,opportunity:true})]);
  assert(archive(data));assert.equal(data.added,2);
  const signals=tabs.get('MUIC_Radar').rows,runs=tabs.get('MUIC_Radar_Runs').rows;
  assert.equal(tabs.size,3);assert.equal(tabs.get('MUIC_Radar_Reviews').rows.length,1);
  assert.equal(writes.length,1);assert.equal(writes[0].length,2);
  assert.equal(signals[1][2],'+خبر');assert.deepEqual(signals[1].slice(-2),['=1+1','@review']);
  assert.deepEqual(signals[1].slice(12,15),[true,false,at]);
  assert.deepEqual(runs[1].slice(0,8),[at,'2026-12-27',1,2,2,2,1,1]);
  const again=packet([sample({title:'repost'}),sample({id:second,retained:at})]);
  archive(again);
  assert.equal(again.added,0);assert.equal(signals.length,3);assert.equal(signals[1][15],'=1+1');
  assert.deepEqual(runs[2].slice(4,8),[1,0,1,0]);
  archive({...packet(),retainedFrom:at,healthy:0});
  assert.deepEqual(runs[3].slice(4,8),[0,0,0,0]);assert.equal(runs[3].at(-1),'');
  assert.throws(()=>archive(packet([sample({id:''})])),/RADAR_ID/);
  signals[0][0]='wrong';
  assert.throws(()=>archive(packet()),/RADAR_SCHEMA/);
  assert.equal(writes.length,3);
});

test('review RPC requires live owner privileges and validates request and canonical visible links before locking',()=>{
  const {rpc,ctx,writes,lock}=fixture();
  for(const [target,field,value] of [[ctx,'admin',false],[ctx.user,'id','B'],[ctx.user,'active','no'],
    [ctx.user,'role','expert'],[ctx.user,'role','leadership'],[ctx.user,'email','other@example.test'],[ctx.config,'mode','demo']]){
    const prev=target[field];target[field]=value;
    assert.equal(rpc(review()).code,'ACCESS');
    target[field]=prev;
  }
  for(const patch of [{admin:true},{id:'bad'},{state:'approved'},{version:-1},{version:'0'},{version:0.5},{related:null},{related:'x'.repeat(201)}])
    assert.equal(rpc(review(patch)).code,'INVALID');
  for(const related of ['tasks|missing','tasks|D','complaints|C','tasks|alias'])
    assert.equal(rpc(review({related})).code,'LINK');
  assert.equal(lock.attempts,0);assert.equal(writes.length,0);
});

test('review audit is append-only with exact retry, optimistic concurrency, readback and safe lock release',()=>{
  const {c,ctx,rpc,lock,tabs,seed,save}=fixture();
  lock.busy=true;assert.equal(rpc(review()).code,'BUSY');
  lock.busy=false;assert.equal(rpc(review()).code,'STALE');
  save({...packet(),persisted:false});assert.equal(rpc(review()).code,'STALE');
  save({...packet(),persisted:true});assert.equal(rpc(review()).code,'SCHEMA');
  seed();
  const rows=tabs.get('MUIC_Radar_Reviews').rows;
  assert.equal(rpc(review({id:second})).code,'STALE');
  const first=rpc(review());
  assert.equal(first.ok,true);assert.equal(first.value.version,1);
  assert.deepEqual(rows[1],[id,'watch','tasks|T1',at,'A',1]);
  assert.equal(rpc(review()).value.version,1);assert.equal(rows.length,2);
  assert.equal(rpc(review({state:'reviewed'})).code,'CONFLICT');
  assert.equal(rpc(review({related:'',version:1,state:'reviewed'})).value.version,2);
  assert.equal(rows.length,3);assert.equal(rows[1][1],'watch');
  const latest=c.mzRadarView_(ctx).items[0].review;
  assert.deepEqual({...latest},{state:'reviewed',related:'',at,version:2});
  rows[2][5]=4;
  assert.equal(c.mzRadarView_(ctx).reviewError,true);
  assert.equal(rpc(review()).ok,false);assert.equal(rows.length,3);
  assert.equal(lock.locked,false);
});
