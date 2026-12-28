import {readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {resolve,join} from 'node:path';import {Script} from 'node:vm';
const marker='MZ_AUDIT_ORDERS_V165';
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Missing/ambiguous audit orders anchor: '+a.slice(0,120));return s.replace(a,()=>b)};
const files=['MazarUrbanUI.html','MazarUrban.js','UnityCore.js','Asifa.html','Asips.html','Asien.html'];
export function apply(dir){
 dir=resolve(dir);const read=f=>readFileSync(join(dir,f),'utf8');const cfg=JSON.parse(read('.clasp.json').replace(/^\uFEFF/,''));
 if(cfg.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||cfg.rootDir!=='.')throw Error('Wrong candidate target');
 for(const n of files)if(!lstatSync(join(dir,n)).isFile()||lstatSync(join(dir,n)).isSymbolicLink())throw Error('Invalid candidate '+n);
 const s=Object.fromEntries(files.map(n=>[n,read(n)]));if(files.every(n=>s[n].includes(marker)))return;if(files.some(n=>s[n].includes(marker)))throw Error('Partial installation');
 if(!s['MazarUrbanUI.html'].includes('MZ_WORKSPACE_ANALYTICS_164')||!s['UnityCore.js'].includes('MZ_WORKSPACE_ANALYTICS_164'))throw Error('V164 prerequisite');
 const gas=readFileSync(new URL('./server.txt',import.meta.url),'utf8');
 if(/\|\|=|&&=|\?\?=|\?\.|\?\?/.test(gas))throw Error('Unsupported newer Apps Script server syntax');
 s['MazarUrban.js']+='\n'+gas;
 s['MazarUrbanUI.html']+='\n'+readFileSync(new URL('./panel.html',import.meta.url),'utf8');
 s['UnityCore.js']=one(s['UnityCore.js'],'function unityRpc(request){',"function unityRpc(request){\n /* "+marker+" */ if(request&&typeof request==='object'&&!Array.isArray(request)&&['urbanAuditOrders','urbanAuditSummary','urbanAuditHistory','urbanAuditAction','urbanAuditConfigure'].includes(request.op))return mzAuditOrdersRpc_(request);");
 const names={Asifa:'سفارشات تفتیش',Asips:'د تفتیش سپارښتنې',Asien:'Audit recommendations'};
 for(const n of files.slice(3)){
  const label=names[n.slice(0,-5)];
  let x=s[n];
  x=one(x,'const pages=nav.flatMap',"/* "+marker+" */\nnav[1].splice(1,0,['auditorders','"+label+"','clipboard-check']);\nconst pages=nav.flatMap");
  x=one(x,"items.filter(([id])=>!['admin','annualplan'].includes(id)||isAdmin())","items.filter(([id])=>(!['admin','annualplan'].includes(id)||isAdmin())&&(id!=='auditorders'||mzAuditClientAllowed()))");
  x=one(x,'function liveScreen(){',"function mzAuditClientAllowed(){return isAdmin()||session.role==='expert'&&!session.readOnly;}\nfunction liveScreen(){\n if(page==='auditorders'&&data)return mzAuditClientAllowed()?'<div id=\"muAuditOrdersRoute\"></div>':card(title(page),noData());");
  const mount="if(embedded&&data&&page==='home'&&$('muicRoot')&&window.MazarUrban) {";
  x=one(x,mount,"if(embedded&&data&&mzAuditClientAllowed()&&window.MZAuditOrders){\n if(page==='auditorders'&&$('muAuditOrdersRoute'))window.MZAuditOrders.mount($('muAuditOrdersRoute'),{rpc:rpcLive,go});\n if(page==='home'){const r=document.createElement('div');r.id='muAuditSummaryRoot';const a=$('muicRoot');if(a)a.before(r);else view.querySelector('.stack.content').prepend(r);window.MZAuditOrders.dashboard(r,{rpc:rpcLive,go});}\n}\n"+mount);
  const guard=/document\.querySelector\('([^']*#muDesk\[open\][^']*)'\)/g;
  let hits=0;x=x.replace(guard,(_,selector)=>{hits++;return "document.querySelector('"+selector+",#muAuditOrderDialog[open]')";});
  if(hits!==1)throw Error('Missing/ambiguous refresh guard '+n);
  s[n]=x;
 }
 for(const n of files){if(n.endsWith('.html')){for(const m of s[n].matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)){if(m[1].includes('<?'))continue;new Script(m[1],{filename:n});}}else new Script(s[n],{filename:n});}
 for(const n of files)writeFileSync(join(dir,n),s[n]);
}
if(process.argv[2])apply(process.argv[2]);
