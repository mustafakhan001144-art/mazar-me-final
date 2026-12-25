import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const {runtime}=await import(pathToFileURL(resolve('unity/runtime.mjs')));
test('manager permission precedes any office read',()=>{
 const c=runtime();
 c.asi136Admin_=()=>{throw Error('Denied')};
 for(const op of ['mzSources','mzRead'])assert.throws(()=>c.asi136Manager({op}),/Denied/);
});
test('office sources require explicit configuration and return a bounded projection',()=>{
 const c=runtime(),calls=[];
 c.asi136Admin_=()=>c.ctx;c.asi136Book_=()=>c.ctx.book;
 const request=(source='archive',id='123')=>c.asi136Manager({op:'mzRead',source,id});
 let status=200,doc={id:123,content:'Text',custom_fields:[{field:3,value:'Draft'}],owner:'hidden'};
 c.UrlFetchApp={fetch:(url,opts)=>{calls.push({url,opts});return {getResponseCode:()=>status,getContentText:()=>JSON.stringify(doc)}}};
 for(const k of ['PAPERLESS','N8N']){
   c.props.set('MZ_'+k+'_URL','https://qa.invalid/office');
   c.props.set('MZ_'+k+'_TOKEN','fixture');
 }
 assert(request().error);assert(request('inbox').error);
 for(const k of ['PAPERLESS','N8N'])c.props.set('MZ_'+k+'_ENABLED','yes');
 c.props.set('MZ_PAPERLESS_AI_FIELD_ID','3');
 const flags=c.asi136Manager({op:'mzSources'});
 assert(flags.archive&&flags.inbox&&flags.ai);
 assert(request('archive','../2').error&&request('unexpected').error);
 assert.equal(calls.length,0);
 const a=request(),n=request('inbox');
 assert.equal(a.suggestion,'Draft');assert.equal(n.suggestion,undefined);
 assert.equal(a.owner,undefined);assert.equal(n.source_pages[0].text,'Text');
 assert.equal(calls[0].url,'https://qa.invalid/office/api/documents/123/');
 assert.equal(calls[1].url,'https://qa.invalid/office?id=123');
 for(const [i,{opts}] of calls.entries()){
   assert.equal(opts.headers.Authorization,(i?'Bearer ':'Token ')+'fixture');
   assert.equal(opts.method,'get');assert.equal(opts.followRedirects,false);
   assert.equal(opts.payload,undefined);
 }
 status=302;assert(request().error);status=200;doc.id=999;assert(request().error);
 c.props.set('MZ_N8N_URL','http://qa.invalid');assert(request('inbox').error);
 assert.equal(c.batches.length,0);
});
test('assets require staff and an explicit name',()=>{
 const c=runtime();
 const get=asset=>c.alienAssets_({op:'alienAssets',asset});
 c.asi136Staff_=()=>{throw Error('Denied')};assert.throws(()=>get('map'),/Denied/);
 c.asi136Staff_=()=>c.ctx;
 assert.throws(()=>get('../map'));
 for(const key of ['map','pdf','fuse','mermaid','ocr','ocrCore','fas','pus','eng','notices'])assert(get(key).packed.length>100);
});
