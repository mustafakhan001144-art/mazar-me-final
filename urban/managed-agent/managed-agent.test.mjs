import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';import {tmpdir} from 'node:os';import vm from 'node:vm';
import {applyManagedAgent} from './overlay.mjs';
const source=readFileSync(new URL('./server.txt',import.meta.url),'utf8'),panel=readFileSync(new URL('./panel.txt',import.meta.url),'utf8');
const id='agent_synthetic_test',key='sk-fake-test-credential';
function fixture({admin=true,enabled=true,saved='',final='MZ_TEST_OK',turnStatus='completed',unsafe=false,createFail=false}={}){
 const values={MZ_MANAGED_AGENT_ID_161:saved,unrelated:'preserve'},calls=[],writes=[];let n=0;
 const props={getProperty:k=>values[k]??null,setProperty:(k,v)=>{writes.push(k);values[k]=v},deleteProperty:k=>{delete values[k]}};
 const context={config:{p:{MZ_AI_KEY:key}},db:{},user:{},today:'2026-12-27'};
 const cacheValues={};const cache={get:k=>cacheValues[k]??null,put:(k,v)=>{cacheValues[k]=v},remove:k=>{delete cacheValues[k]}};const scope={CacheService:{getScriptCache:()=>cache},Date,Utilities:{getUuid:()=>`nonce-${++n}`},PropertiesService:{getScriptProperties:()=>props},locked_:f=>f(),mzOpenAIContext160_:()=>{if(!admin)throw Error('ACCESS');return context},aiEnabled_:()=>enabled,mzOpenAIVerified160_:()=>enabled,
 mzOpenAIAggregates160_:()=>({payload:{counts:{projects:{registered:10,open:3}},staff:[{name:'PRIVATE_STAFF'}],candidates:[{id:'PRIVATE_ID'}]}}),
 UrlFetchApp:{fetch:(u,o)=>{calls.push({u,o});let data;let http=200;
 if(u.endsWith('/sessions')){http=createFail?500:201;data={id:'sess_fake',agent:{id,tools:unsafe?[{type:'web_search'}]:[],multi_agent:{enabled:false}}}}
 else if(u.includes('/items?'))data={data:[{type:'message',role:'assistant',phase:'commentary',status:'completed',content:[{type:'output_text',text:'not final'}]},{type:'message',role:'assistant',phase:'final_answer',status:'completed',content:[{type:'output_text',text:final}]}],has_more:false};
 else if(u.includes('/turns?'))data={data:[{id:'turn_fake',status:turnStatus,subagent_id:null}],has_more:false};
 else data={status:'idle'};
 return {getResponseCode:()=>http,getContentText:()=>JSON.stringify(data)}}}};
 vm.createContext(scope);vm.runInContext(source,scope);
 return {values,cacheValues,calls,writes,run:r=>scope.mzManagedAgent161(r)};
}
test('denies staff and disabled credentials; status makes no network call',()=>{let f=fixture({admin:false});assert.equal(f.run({op:'status'}).code,'ACCESS');assert.equal(f.calls.length,0);f=fixture({enabled:false});assert.equal(f.run({op:'status'}).configured,false);assert.equal(f.run({op:'test',agentId:id}).code,'DISABLED');assert.equal(f.calls.length,0)});
test('synthetic activation verifies completed root final and saves only agent id',()=>{const f=fixture();assert.equal(f.run({op:'test',agentId:id}).state,'pending');assert.equal(f.values.MZ_MANAGED_AGENT_ID_161,'');assert.equal(f.run({op:'poll'}).state,'complete');assert.equal(f.values.MZ_MANAGED_AGENT_ID_161,id);assert.equal(f.values.unrelated,'preserve');const b=JSON.parse(f.calls[0].o.payload);assert.equal(b.agent_id,id);assert.equal(b.environment.type,'none');assert.deepEqual(b.agent.tools,[]);assert.equal(b.agent.multi_agent.enabled,false);assert.equal(b.spend_control.limit,10);assert.ok(!b.input.includes('PRIVATE'));assert.equal(f.calls[0].o.headers['OpenAI-Beta'],'agents=v1');assert.equal(f.calls[0].o.followRedirects,false)});
test('advice requires explicit approval; only counts leave the server; output is not applied',()=>{const f=fixture({saved:id,final:'Verify evidence'});assert.equal(f.run({op:'start',confirm:false,language:'fa'}).code,'INVALID');assert.equal(f.run({op:'start',confirm:true,language:'fa',question:'PRIVATE'}).code,'INVALID');assert.equal(f.calls.length,0);assert.equal(f.run({op:'start',confirm:true,language:'fa'}).state,'pending');const b=JSON.parse(f.calls[0].o.payload);assert.ok(b.input.includes('registered'));assert.ok(!b.input.includes('PRIVATE'));assert.ok(!b.input.includes(key));assert.equal(f.run({op:'poll'}).result,'Verify evidence');assert.equal(f.values.unrelated,'preserve');});
test('idle session is not proof of completion; failed synthetic answer never changes saved id',()=>{let f=fixture({turnStatus:'in_progress'});f.run({op:'test',agentId:id});assert.equal(f.run({op:'poll'}).state,'pending');assert.equal(f.values.MZ_MANAGED_AGENT_ID_161,'');f=fixture({final:'wrong',saved:'agent_previous'});f.run({op:'test',agentId:id});assert.equal(f.run({op:'poll'}).code,'TEST_FAILED');assert.equal(f.values.MZ_MANAGED_AGENT_ID_161,'agent_previous')});
test('failed or unsafe creation cannot be blindly retried, and daily quota is bounded',()=>{let f=fixture({createFail:true});assert.equal(f.run({op:'test',agentId:id}).code,'PROVIDER');assert.equal(f.run({op:'test',agentId:id}).code,'BUSY');assert.equal(f.calls.length,1);f=fixture({unsafe:true});assert.equal(f.run({op:'test',agentId:id}).code,'UNSAFE_CONFIGURATION');f=fixture();for(let i=0;i<2;i++){f.run({op:'test',agentId:id});f.run({op:'poll'})}assert.equal(f.run({op:'test',agentId:id}).code,'LIMIT')});
test('overlay appends only approved files, is idempotent and fails closed on wrong base',()=>{const dir=mkdtempSync(join(tmpdir(),'managed-agent-'));try{writeFileSync(join(dir,'.clasp.json'),JSON.stringify({scriptId:'1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww',rootDir:'.'}));writeFileSync(join(dir,'MazarUrban.js'),'// MZ_OPENAI_AGENT_160');writeFileSync(join(dir,'MazarUrbanUI.html'),'<script>function f(box,T,api){\n  mzOpenAIPanel160(box,api,T);\n}</script>');applyManagedAgent(dir);const a=['MazarUrban.js','MazarUrbanUI.html'].map(f=>readFileSync(join(dir,f),'utf8'));applyManagedAgent(dir);assert.deepEqual(['MazarUrban.js','MazarUrbanUI.html'].map(f=>readFileSync(join(dir,f),'utf8')),a);assert.ok(a[1].includes('mzManagedPanel161(box,api,T)'));new vm.Script(panel)}finally{rmSync(dir,{recursive:true,force:true})}});

test('dedicated credential is separate from the existing key and saved only after verified synthetic test',()=>{const f=fixture();const dedicated='sk-proj-DEDICATED_TEST_ONLY_123456789';
 assert.equal(f.run({op:'test',agentId:id,key:dedicated}).state,'pending');
 assert.equal(f.values.MZ_MANAGED_AGENT_KEY_161,undefined);
 assert.equal(f.calls[0].o.headers.Authorization,'Bearer '+dedicated);
 assert.equal(f.cacheValues.MZ_MANAGED_AGENT_PENDING_KEY_161,dedicated);
 const result=f.run({op:'poll'});assert.equal(result.state,'complete');assert.equal(f.values.MZ_MANAGED_AGENT_KEY_161,dedicated);assert.equal(f.cacheValues.MZ_MANAGED_AGENT_PENDING_KEY_161,undefined);
 assert.ok(!JSON.stringify(result).includes(dedicated));assert.equal(f.calls[1].o.headers.Authorization,'Bearer '+dedicated);
});
