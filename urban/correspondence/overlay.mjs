import {readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {Script} from 'node:vm';
const read=f=>readFileSync(f,'utf8');
const unique=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Missing or ambiguous correspondence anchor: '+a.slice(0,75));return s.replace(a,()=>b)};
export function applyCorrespondence(dir){
 dir=resolve(dir);const cfg=JSON.parse(read(join(dir,'.clasp.json')).replace(/^\uFEFF/,''));
 if(cfg.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||cfg.rootDir!=='.')throw Error('Wrong deployment target');
 const files=['AsiRouter.html','UnityCore.js','UnifiedCenterServer.js'];
 for(const name of files){const f=join(dir,name);if(!lstatSync(f).isFile()||lstatSync(f).isSymbolicLink())throw Error('Invalid candidate file '+name)}
 let router=read(join(dir,files[0])),core=read(join(dir,files[1])),center=read(join(dir,files[2]));
 const start=' async function loadAuthority(el)',end=' function extra(p,d,z)';
 if(router.split(start).length!==2||router.split(end).length!==2)throw Error('Invalid correspondence route');
 const a=router.indexOf(start),b=router.indexOf(end,a),old=router.slice(a,b),loader=read(new URL('./loader.txt',import.meta.url));
 if(old!==loader){if(!old.includes("call('unifiedCenterRecords','letters'")||!old.includes('Letter_Record_ID'))throw Error('Unified register not found');router=router.slice(0,a)+loader+router.slice(b)}
 if(!core.includes('CORRESPONDENCE_SOURCE_PROJECTION_V1')){
 const oldReturn='  return {letters:parents.map(p=>({...p,instructions:groups.get(p.Authority_ID)})),\n    letterCount:parents.length,instructionCount:instructions.length};';
 const newReturn=`  // CORRESPONDENCE_SOURCE_PROJECTION_V1: authorized, read-only joins; never copies records.
  const sourceGroups=new Map(),directory=[];
  const optional=(name,fields)=>ctx.book.getSheetByName(name)?unRead_(ctx.book,name,fields,false):[];
  for(const page of optional('Authority_Source_Pages',['Source_Page_ID','Source_URL','Authority_ID','Link_Status','OCR_Status'])){
    if(!ids.has(page.Authority_ID)||!/^https:\\/\\/drive\\.google\\.com\\/file\\/d\\/[A-Za-z0-9_-]+\\/view(?:[?#].*)?$/.test(page.Source_URL))continue;
    if(!sourceGroups.has(page.Authority_ID))sourceGroups.set(page.Authority_ID,[]);
    sourceGroups.get(page.Authority_ID).push({id:page.Source_Page_ID,url:page.Source_URL,status:page.Link_Status,ocrStatus:page.OCR_Status});
  }
  for(const x of (ctx.db?.units||[]))if(x.id&&x.name&&x.state!=='deleted'&&!unDemo_(x.id))directory.push({id:x.id,name:x.name});
  for(const x of optional('MZ_Org_Units',['Org_ID','Name_Dari','Canonical_Unit_ID','Active'])){
    if(x.Org_ID&&x.Name_Dari&&!unDemo_(x.Org_ID)&&!unDemo_(x.Name_Dari)&&!['no','false','0'].includes(String(x.Active).toLowerCase()))directory.push({id:x.Canonical_Unit_ID||x.Org_ID,name:x.Name_Dari});
  }
  return {letters:parents.map(p=>({...p,instructions:groups.get(p.Authority_ID),sources:sourceGroups.get(p.Authority_ID)||[]})),directory,
    letterCount:parents.length,instructionCount:instructions.length};`;
 core=unique(core,oldReturn,newReturn);
 }
 if(!center.includes('CORRESPONDENCE_ORDINARY_FIELDS_V1'))center=unique(center,"    number: row.number || '',\n    phase:","    number: row.number || '',\n    // CORRESPONDENCE_ORDINARY_FIELDS_V1\n    direction:kind==='letters'?String(row.direction||''):'',\n    issue:kind==='letters'?String(row.issue||''):'',\n    unitId:kind==='letters'?String(row.unit||''):'',\n    phase:");
 new Script(router.replace(/^<script>\s*|<\/script>\s*$/g,''));new Script(core);new Script(center);
 for(const [i,s] of [router,core,center].entries())writeFileSync(join(dir,files[i]),s);
 console.log('Correspondence projection assembled (no database writes)');
}
if(process.argv[2])applyCorrespondence(process.argv[2]);
