import fs from 'node:fs';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {createHash,createHmac,randomUUID} from 'node:crypto';

export const dir=process.env.V139_CANDIDATE ? process.env.V139_CANDIDATE.replace(/[/\\]$/, '')+'/' : fileURLToPath(new URL('../v139/',import.meta.url));
export const read=f=>fs.readFileSync(dir+f,'utf8');
const source=fs.readdirSync(dir).filter(f=>f.endsWith('.js')).map(read).join('\n');
export function runtime(){
 const props=new Map();
 const properties={getProperty:k=>props.get(k)||null,setProperty:(k,v)=>props.set(k,v),
  setProperties:o=>Object.entries(o).forEach(([k,v])=>props.set(k,v))};
 const batches=[];
 const output=html=>({html,getContent:()=>html,setTitle(){return this},addMetaTag(){return this}});
 const c=vm.createContext({console,props,batches,PropertiesService:{getScriptProperties:()=>properties},
  Sheets:{Spreadsheets:{batchUpdate:b=>batches.push(b)}},
  Utilities:{getUuid:randomUUID,DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:'utf8'},
   computeDigest:(_,s)=>[...createHash('sha256').update(s).digest()],
   computeHmacSha256Signature:(s,k)=>[...createHmac('sha256',k).update(s).digest()]},
  ScriptApp:{getService:()=>({getUrl:()=>'https://script.google.com/macros/s/isolated/exec'})},
  HtmlService:{createTemplateFromFile:name=>({getRawContent:()=>read(name+'.html')}),createHtmlOutputFromFile:name=>output(read(name+'.html')),createHtmlOutput:output},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})}});
 vm.runInContext(source+'\nthis.columns=COLUMNS_;this.version=VERSION_;this.registry=REG_;this.auditFields=UN_AUDIT_;',c);
 const user={id:'A',role:'admin',name:'Manager',active:'yes',email:'a@example.invalid'};
 const db=Object.fromEntries(Object.keys(c.columns).map(k=>[k,[]]));
 db.users.push(user,...['X','Y'].map(id=>({id,role:'expert',active:'yes',name:id,email:id+'@example.invalid'})));
 db.units.push({id:'U',name:'Unit',state:'open',active:'yes'});
 const now={today:'2026-12-21',now:'2026-12-21T01:00:00Z'};
 const config={mode:'demo',book:'isolated',sheets:Object.fromEntries(Object.keys(db).map((k,i)=>[k,i+1]))};
 const ctx={config,user,admin:true,db,now,today:now.today,at:now.now,props:properties,book:{getSheetByName:()=>({getSheetId:()=>100})},
  indexes:c.emptyIndexes_(),prefix:'unit.',events:[],requests:new Map(),byRecord:new Map(),head:'ROOT'};
 c.ctx=ctx;c.mzRequireStaff_=()=>ctx;c.ucContext_=()=>ctx;c.uiImportContext_=()=>ctx;
 c.env={...now,mode:'demo',digest:c.digest_,id:c.uuid_,commit:batch=>db.audit.push(...batch.filter(b=>b.kind==='audit').map(b=>b.row))};
 return c;
}

