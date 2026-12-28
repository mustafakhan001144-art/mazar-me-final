import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import {patchLegacyLetterhead,patchRecordAttachmentLimit} from '../scripts/overlay-reporting.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');

test('Printable dashboards and organization reports embed the same white bilingual letterhead',()=>{
  const header=read('../OfficialLetterhead.html').trim();
  assert.match(header,/انسجام امور شاروالی ها/);
  assert.match(header,/د ښاروالیو چارو د سمون لوی ریاست/);
  assert.match(header,/تاریخ.*1448/);
  assert.match(header,/شماره.*\.{10}/);
  assert.match(header,/نشان امارت اسلامی افغانستان/);
  for(const file of ['UnifiedCenter.html','Workflow.html','OrganizationChart.html']){
    assert.ok(read('../'+file).includes(header),file);
  }
});

test('The production overlay raises only record attachment transfer limits and is repeatable',()=>{
  const code=[
    'const MAX_FILE_ = 3 * 1024 * 1024;',
    'function fileUpload_(textSize, bytes) {',
    '  return textSize <= Math.ceil(MAX_FILE_ / 3) * 4 && bytes <= MAX_FILE_;',
    '}',
    'function fileDownload_(bytes) {',
    '  return bytes <= MAX_FILE_;',
    '}',
    'function publicImageLimit_(){ return MAX_FILE_; }'
  ].join('\n');
  const updated=patchRecordAttachmentLimit(code);
  assert.equal(updated,patchRecordAttachmentLimit(updated));
  const ctx=runInNewContext(updated+'\n({fileUpload_,fileDownload_,publicImageLimit_});');
  const allowed=10*1024*1024;
  const textSize=Math.ceil(allowed/3)*4;
  assert.equal(ctx.fileUpload_(textSize,allowed),true);
  assert.equal(ctx.fileUpload_(textSize,allowed+1),false);
  assert.equal(ctx.fileUpload_(textSize+1,allowed),false);
  assert.equal(ctx.fileDownload_(allowed),true);
  assert.equal(ctx.fileDownload_(allowed+1),false);
  assert.equal(ctx.publicImageLimit_(),3*1024*1024);
  assert.throws(()=>patchRecordAttachmentLimit(code.replace('return bytes <= MAX_FILE_','return bytes <= 100')),/attachment size check/);
  const old=[
    'function mzOfficialPrintInject_(html) {',
    '  const injected = String.raw`',
    '<style data-mz-official-print-lock="1">old</style>',
    '<template id="mz-official-print-template">old</template>',
    '`;',
    '  return html + injected;',
    '}'
  ].join('\n');
  const shared=patchLegacyLetterhead(old);
  assert.equal(shared,patchLegacyLetterhead(shared));
  const getPrint=runInNewContext(shared+'\nmzOfficialPrintInject_;',{
    HtmlService:{createHtmlOutputFromFile:name=>({getContent:()=>name})}
  });
  assert.match(getPrint('test'),/OfficialLetterhead/);
});

test('PDF analysis checks manager access and file type before sending a protected PDF',()=>{
  const office=read('../OfficeOps.gs');
  const callStart=office.indexOf('function mazarAnalyzeRecordPdf(');
  const callEnd=office.indexOf('function mazarStaffLink(',callStart);
  let manager=false, opened=0, requested=0, mime='application/pdf';
  const analyze=runInNewContext(office.slice(callStart,callEnd)+'mazarAnalyzeRecordPdf;',{
    mazarRequireAdmin_:()=>{if(!manager)throw Error('denied');},
    check_:(ok,code,message)=>{if(!ok)throw Error(message);},
    PropertiesService:{getScriptProperties:()=>({getProperty:()=> 'test-only'})},
    unifiedCenterFile:id=>{assert.equal(id,'P-10');opened++;return {mime,base64:'JVBERi0xLjcK'};},
    UrlFetchApp:{fetch(url,options){
      requested++;
      assert.equal(url,'https://api.openai.com/v1/responses');
      assert.equal(options.followRedirects,false);
      const body=JSON.parse(options.payload);
      assert.equal(body.store,false);
      assert.match(body.input[0].content[1].file_data,/^data:application\/pdf;base64,JVBERi0/);
      return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({
        output:[{type:'message',content:[{type:'output_text',
          text:JSON.stringify({summary:'Fixture summary',findings:['Page 1'],limitations:'Fixture'})}]}]
      })};
    }}
  });
  assert.throws(()=>analyze('P-10'),/denied/);
  assert.equal(opened,0);
  manager=true;
  mime='image/png';
  assert.throws(()=>analyze('P-10'),/PDF/);
  assert.equal(requested,0);
  mime='application/pdf';
  assert.equal(analyze('P-10').summary,'Fixture summary');
  assert.equal(requested,1);
});
