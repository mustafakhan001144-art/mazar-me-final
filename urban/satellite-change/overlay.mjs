import {readFileSync,writeFileSync,lstatSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';import {Script} from 'node:vm';
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Missing/ambiguous satellite anchor '+a);return s.replace(a,()=>b)};
const read=n=>readFileSync(new URL('./'+n,import.meta.url),'utf8');
export function applySatellite(dir){
 dir=resolve(dir);const local=f=>readFileSync(join(dir,f),'utf8'),cfg=JSON.parse(local('.clasp.json').replace(/^\uFEFF/,''));
 if(cfg.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||cfg.rootDir!=='.')throw Error('Wrong production project');
 for(const f of ['MazarUrban.js','MazarUrbanUI.html']){const s=lstatSync(join(dir,f));if(!s.isFile()||s.isSymbolicLink())throw Error('Unsafe candidate file')}
 let js=local('MazarUrban.js'),html=local('MazarUrbanUI.html');
 if(!js.includes('MZ_OPENAI_AGENT_160')||!html.includes('MZ_SPATIAL_EVIDENCE_V1')||!html.includes('function mzOpenAIPanel160('))throw Error('V160 prereqs missing');
 if(!js.includes('MZ_SATELLITE_EVIDENCE_161'))js+='\n'+read('validate.txt')+'\n'+read('register.txt')+'\n';
 if(!html.includes('MZ_SATELLITE_PANEL_161')){
   const file=new URL('./change-results.geojson',import.meta.url);
   const v=existsSync(file)?JSON.parse(read('change-results.geojson')):null;
   const safe=JSON.stringify(v).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
   if(safe.length>260000)throw Error('Bundled public evidence too large');
   const previews={};
   for(const key of ['before','after']){
     const i=v?.imagery?.[key];
     if(!i)continue;
     if(!new RegExp('^'+key+'-[A-Za-z0-9._-]+\\.png$').test(i.file)||i.sourceDate!==v[key]?.datetime||JSON.stringify(i.bbox)!==JSON.stringify(v.aoi.bbox))throw Error('Browse metadata mismatch');
     const buf=readFileSync(new URL('./'+i.file,import.meta.url));if(buf.length>70000||buf[0]!==137||buf.toString('ascii',1,4)!=='PNG'||buf.length!==i.sizeBytes)throw Error('Invalid browse PNG');
     previews[key]='data:image/png;base64,'+buf.toString('base64');
   }
   const browse=Object.keys(previews).length===2?JSON.stringify(previews):'null';
   if(v){const valid=new Script(read('validate.txt')+'\n mzSatValidate161_('+safe+');');valid.runInNewContext({})}
   html=one(html,"      const publicPane=map.createPane('muPublic');",read('validate.txt')+'\n'+read('satellite-panel.txt')+"\n      const publicPane=map.createPane('muPublic');");
   html=html.replace('تصاویر Sentinel تنها فهرست صحنه‌هاست؛ مقایسۀ زمانی هنوز انجام نشده.','فهرست صحنه‌های رادار به معنی تغییرات نیست؛ نتیجۀ تحلیل Sentinel-2 در مرکز تشخیص تغییرات شهری جداگانه نمایش داده می‌شود.').replace('Sentinel scene catalogue is not physical change detection.','A scene catalogue alone is not physical change detection; see the separately measured Sentinel-2 screening panel.').replace('د ودانیو او عامه اسانتیاوو هندسه نشته؛ فزیکي بدلون لا نه دی تایید.','د ودانیو او عامه اسانتیاوو هندسه نشته؛ د Sentinel-2 څېړنه جلا وګورئ.');
   html=one(html,'      status();geoSummary();','      status();geoSummary();\n      if(full)mzSatellitePanel161(panel,map,L,api,T,areas,geoRows,'+safe+','+browse+');');
   html+='<style id="muSat161Style">'+read('satellite-style.txt')+'</style>';
 }
 new Script(js);for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/gi))new Script(m[1]);
 writeFileSync(join(dir,'MazarUrban.js'),js);writeFileSync(join(dir,'MazarUrbanUI.html'),html);
}
if(process.argv[2])applySatellite(process.argv[2]);
