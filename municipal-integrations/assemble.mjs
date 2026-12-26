import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import Ajv from 'ajv';
import standalone from 'ajv/dist/standalone/index.js';
const here=fileURLToPath(new URL('.',import.meta.url));
const [src,dst]=process.argv.slice(2).map(f=>fs.realpathSync(f));
assert(src&&dst&&src!==dst,'Use separate RC3 and scratch candidate folders');
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r\n','\n');
const local=p=>read(path.join(here,p));
const snippet=p=>local(p).trimEnd()+'\n\n';
const sha=s=>createHash('sha256').update(s).digest('hex');
const dir='recovery/apps-script-editor';
const freeze=fs.readFileSync(path.join(src,'FREEZE.json'));
const old=sha(freeze),release=JSON.parse(freeze);
assert.equal(release.baselineVersion,144);
assert.equal(Object.keys(release.candidate).length,74);
const receipt=JSON.parse(read(path.join(src,'ACCEPTANCE.json')));
assert.equal(receipt.seal,old);
const files={};
for(const [name,hash] of Object.entries(release.candidate)){
  assert.equal(path.basename(name),name);
  files[name]=read(path.join(src,dir,name));
  assert.equal(sha(files[name]),hash,name);
}
assert.equal(fs.readdirSync(path.join(dst,dir)).length,74);
function patch(file,a,b){
  assert.equal(files[file].split(a).length,2,file+' anchor: '+a.slice(0,50));
  files[file]=files[file].replace(a,()=>b);
}
const assets={
 fuse:'fuse.js/dist/fuse.basic.min.mjs',mermaid:'mermaid/dist/mermaid.min.js',
 map:'maplibre-gl/dist/maplibre-gl.mjs',mapWorker:'maplibre-gl/dist/maplibre-gl-worker.mjs',mapCss:'maplibre-gl/dist/maplibre-gl.css',
 pdf:'pdfjs-dist/build/pdf.min.mjs',pdfWorker:'pdfjs-dist/build/pdf.worker.min.mjs',
 ocr:'tesseract.js/dist/tesseract.min.js',ocrWorker:'tesseract.js/dist/worker.min.js',ocrCore:'tesseract.js-core/tesseract-core-lstm.wasm.js'
};
for(const k of ['eng','fas','pus'])assets[k]='@tesseract.js-data/'+k+'/4.0.0_best_int/'+k+'.traineddata.gz';
const hashes={},lock=JSON.parse(local('package-lock.json'));
let notices='Third-party software for offline use. Ajv standalone validation generated for the draft schema.\n';
for(const [pkg,version] of Object.entries(JSON.parse(local('package.json')).dependencies)){
  const root='node_modules/'+pkg;
  assert.equal(JSON.parse(local(root+'/package.json')).version,version);
  const dep=lock.packages[root];
  assert.equal(dep.version,version);assert.match(dep.integrity,/^sha512-/);
  notices+='\n'+pkg+' '+version+' '+dep.license+'\n';
  if(pkg.startsWith('@tesseract.js-data/')){
    notices+='Only trained data included. Apache-2.0, https://github.com/tesseract-ocr/tessdata_fast\n';continue;
  }
  const license=fs.readdirSync(path.join(here,root)).find(n=>/^license(\.txt|\.md)?$/i.test(n));
  notices+=local(root+'/'+license)+'\n';
}
for(const n of ['worker.min.js','tesseract.min.js'])notices+=local('node_modules/tesseract.js/dist/'+n+'.LICENSE.txt')+'\n';
for(const [key,file] of Object.entries({...assets,notices:null})){
  const buf=file?fs.readFileSync(path.join(here,'node_modules',file)):Buffer.from(notices);
  assert(buf.length);
  const packed=file?.endsWith('.gz')?buf:gzipSync(buf,{level:9});
  hashes[key]=sha(packed);
  files['AsiLibraries.html']+='\n<!--MZ_'+key+'\n'+packed.toString('base64')+'\nEND_MZ-->\n';
}
const schema={type:'object',required:['source_pages'],properties:{source_pages:{type:'array',minItems:1,maxItems:2000,items:{
 type:'object',required:['text'],properties:{text:{type:'string'},page:{anyOf:[{type:'integer',minimum:1,maximum:2147483647},{type:'null'}]}}
}}}};
const ajv=new Ajv({code:{source:true},ownProperties:true});
const validator=standalone(ajv,ajv.compile(schema));
assert(!validator.includes('require('));
const router='AsiRouter.html';
const hook=(a,b)=>patch(router,a,b);
hook(' function alienPanel(title){',' const mzHashes='+JSON.stringify(hashes)+';\n const mzValid=(()=>{const module={exports:{}};\n'+validator+'\nreturn module.exports})();\n'+snippet('tools.js')+'\n function alienPanel(title){');
hook('return {fold,quickDraw','return {fold,fuzzy,quickDraw');
hook('const g=r.value;status.textContent','const g=r.value;mzGraph(el,g);status.textContent');
hook('for(const f of data.features){','mzAtlas(el,data.features);\n     for(const f of data.features){');
hook('clean();const f=file.files[0];','clean();clearSource();const f=file.files[0];');
hook('original=URL.createObjectURL(f);display()','original=URL.createObjectURL(f);display();localLens(f)');
hook('if(!el.isConnected){clean();observer.disconnect()','if(!el.isConnected){clean();clearSource();observer.disconnect()');
hook('clean();observer.disconnect();epoch++','clean();clearSource();observer.disconnect();epoch++');
hook('fields.forEach(i=>i.oninput=check);','fields.forEach(i=>i.oninput=check);\n'+snippet('lens.js'));
hook('const ticket=++epoch;area.value=',"office.querySelector('[data-ai]')?.remove();const ticket=++epoch;area.value=");
const invalid="}catch(_){if(ticket===epoch)status.textContent=tr('فایل نامعتبر','ناسم فایل','Invalid file')}";
hook(invalid+'\n   };\n }','}\n }');
hook('const pages=j.source_pages;',"receive(j,ticket);\n     "+invalid+"\n   };\n   function receive(j,ticket){\n       if(ticket!==epoch||!el.isConnected)return;\n       if(!mzValid(j))throw Error('Invalid input');\n       const pages=j.source_pages;");
for(const lang of ['en','fa','ps']){
 const name='Asi'+lang+'.html',line=files[name].split('\n').find(s=>s.includes('recordList({},q)'));
 assert(line);patch(name,line,line+"\n ASI.fuzzy($('results'),q,data)");
}
patch('AsiShell.html','MAZAR-ASI-ALIEN-2-RC3','MAZAR-ASI-ALIEN-2-RC4');
const guard='const c=asi136Admin_(),book=asi136Book_(c),q=input||{};';
patch('AsiV136.js',guard,guard+"\n if(q.op==='mzSources'||q.op==='mzRead')return mzOfficeRead_(q);");
files['AsiV136.js']+='\n'+snippet('office.js');
patch('AsiWorkspace.js',"['echarts','tabulator'].includes(q.asset)",JSON.stringify(['echarts','tabulator',...Object.keys(hashes)])+'.includes(q.asset)');
const raw='const encoded=JSON.parse(raw.split(';
patch('AsiWorkspace.js',raw,"if(!['echarts','tabulator'].includes(q.asset)){\n    const marker='<!--MZ_'+q.asset+'\\n',pos=raw.indexOf(marker),end=raw.indexOf('\\nEND_MZ-->',pos);\n    if(pos<0||end<0)throw Error('Unavailable');\n    return {packed:raw.slice(pos+marker.length,end)};\n  }\n  "+raw);
const write=(file,body)=>fs.writeFileSync(path.join(dst,file),body);
for(const [name,body] of Object.entries(files)){
 const target=path.join(dir,name);
 if(sha(read(path.join(dst,target)))!==sha(body))write(target,body);
 release.candidate[name]=sha(body);
}
release.changes=Object.keys(files).filter(k=>release.candidate[k]!==release.baseline[k]).sort();
const manifest=JSON.stringify(release,null,2)+'\n';
write('FREEZE.json',manifest);
for(const key of Object.keys(receipt))receipt[key]=key==='seal'?sha(manifest):'PENDING';
write('ACCEPTANCE.json',JSON.stringify(receipt,null,2)+'\n');
for(const name of ['unity/freeze.test.mjs','OWNER-ROLLOUT.ps1']){
 const text=fs.readFileSync(path.join(src,name),'utf8').replaceAll('RC3','RC4').replaceAll(old,receipt.seal);
 write(name,text);
 if(name.endsWith('.ps1')){assert(text.includes(receipt.seal));write('DEPLOY-FINAL.ps1',text)}
}
write('THIRD-PARTY.txt',notices);
console.log('RC4',receipt.seal,'files',Object.keys(files).length,'assets',Object.keys(hashes).length);
