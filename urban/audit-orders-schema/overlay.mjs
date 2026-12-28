import {readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {resolve,join} from 'node:path';import {Script} from 'node:vm';
const marker='MZ_AUDIT_SCHEMA_166';
export function apply(dir){
 dir=resolve(dir);const read=f=>readFileSync(join(dir,f),'utf8');
 const cfg=JSON.parse(read('.clasp.json').replace(/^\uFEFF/,''));
 if(cfg.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||cfg.rootDir!=='.')throw Error('Wrong candidate');
 const file=join(dir,'MazarUrban.js');
 if(!lstatSync(file).isFile()||lstatSync(file).isSymbolicLink())throw Error('Wrong server path');
 let server=read('MazarUrban.js');
 if(server.includes(marker))return;
 if(!server.includes('MZ_AUDIT_ORDERS_V165'))throw Error('V165 prerequisite');
 const anchor=" maRequire_(JSON.stringify(rows.shift())===JSON.stringify(MA_COLS_),'SCHEMA');";
 const replacement=" const headers=rows.shift();\n // Explicit known display-label alias; the final approval field remains unused by this read-only projection.\n if(headers[21]==='تصدیق نهایی آمر تفتیش ✓')headers[21]=MA_COLS_[21];\n maRequire_(JSON.stringify(headers)===JSON.stringify(MA_COLS_),'SCHEMA');";
 if(server.split(anchor).length!==2)throw Error('Missing or ambiguous schema guard');
 server=server.replace(anchor,()=>' // '+marker+'\n'+replacement);
 const expected=readFileSync(new URL('../audit-orders/server.txt',import.meta.url),'utf8');
 if(!server.includes(expected.replace(replacement,' // '+marker+'\n'+replacement)))throw Error('Private candidate audit source drifted unexpectedly');
 new Script(server,{filename:'MazarUrban.js'});writeFileSync(file,server);
}
if(process.argv[2])apply(process.argv[2]);
