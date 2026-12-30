import {readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {Script} from 'node:vm';
const marker='MZ_LAW_REGISTER_V1';
const files=['MazarUrbanUI.html','MazarUrban.js','UnityCore.js','Asifa.html','Asips.html','Asien.html'];
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Missing/ambiguous law register anchor: '+a.slice(0,140));return s.replace(a,()=>b)};
const root= new URL('.',import.meta.url);
export function patchLaw(s,gas,panel){
 if(files.every(n=>s[n].includes(marker)))return s;
 if(files.some(n=>s[n].includes(marker)))throw Error('Partial installation');
 for(const n of files)if(!s[n].includes('MZ_AUDIT_ORDERS_V165'))throw Error('Audited V165+ shell prerequisite: '+n);
 if(/\|\|=|&&=|\?\?=|\?\.|\?\?/.test(gas))throw Error('Unsupported newer Apps Script server syntax');
 const result={...s};
 result['MazarUrban.js']+='\n'+gas;result['MazarUrbanUI.html']+='\n'+panel;
 result['UnityCore.js']=one(result['UnityCore.js'],'function unityRpc(request){',"function unityRpc(request){\n /* "+marker+" */ if(request&&typeof request==='object'&&!Array.isArray(request)&&['urbanLawList','urbanLawClauses','urbanLawClause','urbanLawConfigure','urbanLawAction'].includes(request.op))return mzLawRegisterRpc_(request);");
 const names={Asifa:'قوانین و فرامین',Asips:'قوانین او فرمانونه',Asien:'Laws and decrees'};
 for(const n of files.slice(3)){
  let x=result[n],label=names[n.slice(0,-5)];
  x=one(x,'const pages=nav.flatMap',"/* "+marker+" */\nnav[1].splice(2,0,['lawregister','"+label+"','gavel']);\nconst pages=nav.flatMap");
  x=one(x,"items.filter(([id])=>(!['admin','annualplan'].includes(id)||isAdmin())&&(id!=='auditorders'||mzAuditClientAllowed()))","items.filter(([id])=>(!['admin','annualplan'].includes(id)||isAdmin())&&(!['auditorders','lawregister'].includes(id)||mzAuditClientAllowed()))");
  x=one(x,'function liveScreen(){',"function liveScreen(){\n if(page==='lawregister'&&data)return mzAuditClientAllowed()?'<div id=\"muLawRegisterRoute\"></div>':card(title(page),noData());");
  const mount="if(embedded&&data&&page==='home'&&$('muicRoot')&&window.MazarUrban) {";
  x=one(x,mount,"if(embedded&&data&&mzAuditClientAllowed()&&window.MZLawRegister){\n if(page==='lawregister'&&$('muLawRegisterRoute'))window.MZLawRegister.mount($('muLawRegisterRoute'),{rpc:rpcLive,go});\n if(page==='command'||page==='home'){const target=view.querySelector('.stack.content');if(target){const shortcut=document.createElement('div');shortcut.dataset.mzlaw='1';target.prepend(shortcut);window.MZLawRegister.shortcut(shortcut,{go});}}\n}\n"+mount);
  const guard=/document\.querySelector\('([^']*#muAuditOrderDialog\[open\][^']*)'\)/g;
  let count=0;x=x.replace(guard,(_,selector)=>{count++;return "document.querySelector('"+selector+",#muLawClauseDialog[open]')";});
  if(count!==1)throw Error('Missing/ambiguous refresh guard '+n);
  result[n]=x;
 }
 for(const n of files){
  if(n.endsWith('.html')){
   for(const m of result[n].matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)){
    if(m[1].includes('<?'))continue;new Script(m[1],{filename:n});
   }
  }else new Script(result[n],{filename:n});
 }
 return result;
}
export function apply(dir){
 dir=resolve(dir);const read=f=>readFileSync(join(dir,f),'utf8');
 const cfg=JSON.parse(read('.clasp.json').replace(/^\uFEFF/,''));
 if(cfg.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||cfg.rootDir!=='.')throw Error('Wrong candidate');
 for(const n of files)if(!lstatSync(join(dir,n)).isFile()||lstatSync(join(dir,n)).isSymbolicLink())throw Error('Invalid candidate '+n);
 const old=Object.fromEntries(files.map(n=>[n,read(n)]));
 const next=patchLaw(old,readFileSync(new URL('server.txt',root),'utf8'),readFileSync(new URL('panel.html',root),'utf8'));
 for(const n of files)if(next[n]!==old[n])writeFileSync(join(dir,n),next[n]);
}
if(process.argv[2]&&import.meta.url===new URL('file://'+resolve(process.argv[1])).href)apply(process.argv[2]);
