import {runtime} from './runtime.mjs';
const c=runtime(),{db,user,now}=c.ctx;
const p={id:'P1',state:'open',rev:1,unit:'U',name:'P1 · QA',budget:100,planned:50,verified:20,reported:30,phase:'active',due:'2027-01-01'};
db.projects.push(p);
const refs=Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0'));
const live={at:now.now,today:now.today,account:user,admin:true,roles:{admin:1,expert:2},records:[],
 executive:c.unityExecutive_(c.ctx),offices:[],operational:[],indicators:[],evaluations:[],
 districtBoard:{rows:refs.map(key=>({key,name:'N'+key,values:{},quality:'—'})),statistics:[]}};
const modules=Object.fromEntries(['center','tasks','workflow','organization','section05'].map(k=>[k,c.asiModule(k)]));
const responses={unityRpc:{ok:true,value:live},unifiedCenterBootstrap:c.unifiedCenterBootstrap(),unifiedCenterDossier:c.unifiedCenterDossier('projects','P1')};
process.stdout.write(JSON.stringify({shell:c.asiShell_().html,modules,responses}));
