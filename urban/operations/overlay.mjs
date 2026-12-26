import {readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {resolve,join} from 'node:path';import {Script} from 'node:vm';
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Missing/ambiguous operations anchor '+a.slice(0,100));return s.replace(a,()=>b)};
export function applyOperations(dir){
 dir=resolve(dir);const read=f=>readFileSync(join(dir,f),'utf8');
 const cfg=JSON.parse(read('.clasp.json').replace(/^\uFEFF/,''));
 if(cfg.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||cfg.rootDir!=='.')throw Error('Wrong target');
 for(const name of ['TaskCenter.html','MazarUrbanUI.html'])if(!lstatSync(join(dir,name)).isFile()||lstatSync(join(dir,name)).isSymbolicLink())throw Error('Invalid candidate file');
 let task=read('TaskCenter.html'),ui=read('MazarUrbanUI.html');
 if(!task.includes('MZ_ROLLING_FIVE_V1')){
  const source=readFileSync(new URL('./queue.txt',import.meta.url),'utf8')+'\n';
  if(task.includes('function board(e,a){')){
   task=one(task,'function board(e,a){',source+'function board(e,a){const mzAll=e;e=mzFiveBoard_(e,a);');
   task=one(task,'const r=e.filter(e=>e.lane===a);o.append(node("h2",t+" · "+r.length));','const r=e.filter(e=>e.lane===a),mzTotal=mzAll.filter(x=>x.lane===a).length;o.append(node("h2",t+" · "+r.length+(mzTotal!==r.length?" / "+mzTotal:"")));');
   task=one(task,'a.append(button("باز کردن وظیفه",()=>openTask(e.id)));','a.dataset.taskId=e.id;if(view==="board"&&mzFiveMode&&e.lane!=="closed"){const how=node("p",mzTaskHow_(e));how.className="mz-task-how";a.append(how);}a.append(button("باز کردن وظیفه",()=>openTask(e.id)));');
   task=one(task,'function calendar(e,a){','function calendar(e,a){mzCalendarAlerts_(e,a);');
   task=one(task,'focus==="review"&&e.lane==="review"||focus.startsWith("owner:")','focus==="review"&&e.lane==="review"||focus==="today"&&e.lane!=="closed"&&e.due===data.today||focus==="soon"&&e.lane!=="closed"&&e.due>data.today&&e.due<=mzDateAlert_([],data.today).end||focus==="undated"&&e.lane!=="closed"&&!/^\\d{4}-\\d{2}-\\d{2}$/.test(e.due||"")||focus==="unassigned"&&e.lane!=="closed"&&!e.owner||focus.startsWith("owner:")');
   task=one(task,'dom("refresh").onclick=load;dom("create").onclick=create;','dom("refresh").onclick=load;dom("create").onclick=create;\nsetInterval(()=>{if(!document.hidden&&!dom("detail").open&&data&&!loading)load();},120000);');
  }else{
   task=one(task,'function board(rows,parent){',readFileSync(new URL('./queue.txt',import.meta.url),'utf8')+'\nfunction board(rows,parent){\n  const allRows=rows;rows=mzFiveBoard_(rows,parent);');
   task=one(task,"const tasks=rows.filter(t=>t.lane===key);col.append(node('h2',title+' · '+tasks.length));","const tasks=rows.filter(t=>t.lane===key),total=allRows.filter(t=>t.lane===key).length;col.append(node('h2',title+' · '+tasks.length+(total!==tasks.length?' / '+total:'')));");
   task=one(task,"  card.append(button('باز کردن وظیفه',()=>openTask(t.id)));","  card.dataset.taskId=t.id;\n  if(view==='board'&&mzFiveMode&&t.lane!=='closed'){const how=node('p',mzTaskHow_(t));how.className='mz-task-how';card.append(how);}\n  card.append(button('باز کردن وظیفه',()=>openTask(t.id)));");
   task=one(task,"function calendar(rows,parent){","function calendar(rows,parent){\n  mzCalendarAlerts_(rows,parent);");
   task=one(task,"focus==='review'&&t.lane==='review'||focus.startsWith('owner:')","focus==='review'&&t.lane==='review'||focus==='today'&&t.lane!=='closed'&&t.due===data.today||focus==='soon'&&t.lane!=='closed'&&t.due>data.today&&t.due<=mzDateAlert_([],data.today).end||focus==='undated'&&t.lane!=='closed'&&!/^\\d{4}-\\d{2}-\\d{2}$/.test(t.due||'')||focus==='unassigned'&&t.lane!=='closed'&&!t.owner||focus.startsWith('owner:')");
   task=one(task,"dom('refresh').onclick=load;dom('create').onclick=create;","dom('refresh').onclick=load;dom('create').onclick=create;\nsetInterval(()=>{if(!document.hidden&&!dom('detail').open&&data&&!loading)load();},120000);");
  }
  task=one(task,'</head>','<style id="mzFiveSkin">.mz-five-banner{border:1px solid var(--line);border-radius:8px;padding:10px;margin-bottom:10px;background:var(--paper,#fff);color:var(--ink)}.mz-five-banner p{margin:5px 0;color:var(--muted);font-size:13px}.mz-five-banner button{margin:3px;white-space:normal;max-width:100%}.mz-task-how{padding:7px;border-inline-start:3px solid #26846b;background:rgba(38,132,107,.10);font-size:13px;overflow-wrap:anywhere;line-height:1.55}.mz-date-alerts{display:flex;flex-wrap:wrap;gap:4px;align-items:center}.mz-date-alerts strong,.mz-date-alerts p{flex-basis:100%}</style>\n</head>');
 }
 if(!ui.includes('MZ_OPERATIONS_AGENT_LINK_V1')){
  ui=one(ui,'  today.prepend(box);\n  // Reuse the existing global AI dialog','  today.prepend(box);\n  // MZ_OPERATIONS_AGENT_LINK_V1: canonical task centre, not a second board.\n  const work=document.createElement("button");work.type="button";work.dataset.agentOperations="";work.textContent=T("میز عملیات و تقویم","د عملیاتو مېز او کلیزه","Operations board & calendar");box.querySelector(".muQuick").prepend(work);\n  // Reuse the existing global AI dialog');
  ui=one(ui,"   if(b.hasAttribute('data-agent-ai-plan')){aiPlan(b);return}","   if(b.hasAttribute('data-agent-operations')){closeAgentDialog();const route=document.querySelector('button[data-route=\"tasks\"]');if(route)route.click();else api.go('tasks');return}\n   if(b.hasAttribute('data-agent-ai-plan')){aiPlan(b);return}");
 }
 for(const s of [task,ui])for(const m of s.matchAll(/<script>([\s\S]*?)<\/script>/gi))new Script(m[1]);
 writeFileSync(join(dir,'TaskCenter.html'),task);writeFileSync(join(dir,'MazarUrbanUI.html'),ui);
}
if(process.argv[2])applyOperations(process.argv[2]);