import {readFileSync as read,writeFileSync as write,existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const dir=process.argv[2],asset=name=>new URL(name,import.meta.url),file=f=>join(dir,f),load=f=>read(file(f),'utf8');
assert.equal(JSON.parse(load('.clasp.json')).scriptId,'1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww');
const once=(s,a,b)=>{assert.equal(s.split(a).length,2,'Unexpected overlay anchor '+a.slice(0,45));return s.replace(a,()=>b)};
const deps=JSON.parse(read(asset('package.json'))).dependencies,manifest={};
function resource(key,pkg,path,embed=false){
 const name=asset('node_modules/'+pkg+'/'+path);
 assert(existsSync(name),'Required asset '+name);
 const bytes=read(name);
 const url=pkg+'@'+deps[pkg]+'/'+path;
 manifest[key]=embed?{gzip:gzipSync(bytes,{level:9}).toString('base64')}:{url,sha:createHash('sha256').update(bytes).digest('hex')};
}
resource('charts','echarts','dist/echarts.min.js',true);
resource('table','tabulator-tables','dist/js/tabulator.min.js',true);
resource('skin','tabulator-tables','dist/css/tabulator.min.css',true);
resource('ocr','tesseract.js','dist/tesseract.min.js',true);
resource('worker','tesseract.js','dist/worker.min.js');
resource('core','tesseract.js-core','tesseract-core-lstm.wasm.js');
for(const lang of ['eng','fas','pus'])resource(lang,'@tesseract.js-data/'+lang,'4.0.0_best_int/'+lang+'.traineddata.gz');
for(const k of ['pdf','pdf.worker'])resource(k,'pdfjs-dist','build/'+k+'.min.mjs');
let ui=load('MazarUrbanUI.html'),router=load('AsiRouter.html');
assert(ui.includes('MZ_MANAGER_AGENT_V1'));
if(!ui.includes('MZ_DOC_TOOLS_V1')){
 ui=once(ui,'if(manager) showMap();','if(manager){showMap();window.MZDocs?.dashboard(root,api);}');
 ui=once(read(asset('tools.html'),'utf8'),'/*MANIFEST*/',JSON.stringify(manifest))+'\n'+ui;
}
if(!router.includes('MZDocs?.register(')){
 const anchor='     function render(){\n       body.replaceChildren();dossier.hidden=true;dossier.replaceChildren();';
 router=once(router,anchor,`     const documentTools=globalThis.MZDocs?.register({el,controls,charts,wrap,dossier,cols,showDossier,pUnit,iUnit,relatedInstructions,unitMap,department,search,render,tr,norm});
${anchor}`);
 router=once(router,'const records=filtered();chartsRender(records);','const records=filtered();chartsRender(records);documentTools?.update(records);');
 router=once(router,'relation.append(chain);dossier.append(relation);','relation.append(chain);dossier.append(relation);documentTools?.graph(relation,p,(kind,id)=>open("center",{kind,id}));');
}
for(const [f,s] of [['MazarUrbanUI.html',ui],['AsiRouter.html',router]]){
 for(const m of s.matchAll(/<script>([\s\S]*?)<\/script>/gi))new Script(m[1],{filename:f});
 write(file(f),s);
}
console.log('Verified document assets',Object.keys(manifest).length,Buffer.byteLength(ui));
