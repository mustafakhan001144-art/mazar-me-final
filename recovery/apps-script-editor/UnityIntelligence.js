/** Projections only. No guessed joins, currency conversions or missing-value defaults. */
function unityVisible_(ctx,k) {
 return (ctx.db[k]||[]).filter(r=>r.state!=='draft'&&unCan_(ctx,ctx.user,k,r));
}
function unityDelta_(a,b) {
 return Number.isFinite(a)&&Number.isFinite(b)?Math.round((a-b)*100)/100:null;
}
function unityPortfolio_(ctx,only) {
 const today=ctx.now.today, grouped=new Map(), parents=new Map(), files=new Map();
 const index=(kind,r,id)=>{
   const g=grouped.get(id);
   if(!g)return;
   const ref=unKey_(kind,r.id);
   unCheck_(!parents.has(ref),'SCHEMA');
   parents.set(ref,id);
   if (!g[kind]) g[kind] = [];
   g[kind].push(r);
 };
 for(const p of ctx.db.projects.filter(p=>unCan_(ctx,ctx.user,'projects',p)&&(only||p.state!=='draft'))){
   if(only&&p.id!==only)continue;
   unCheck_(p.id&&!grouped.has(p.id),'SCHEMA');
   grouped.set(p.id,{project:p});parents.set(unKey_('projects',p.id),p.id);
 }
 for(const k of ['contracts','inspections','letters','reports'])for(const r of unityVisible_(ctx,k))index(k,r,r.project);
 for(const f of unityVisible_(ctx,'findings')){
   const explicit=entryValue_('findings',f,'project'),visit=parents.get(unKey_('inspections',f.inspection));
   if(f.inspection&&(!visit||(explicit&&explicit!==visit)))continue;
   index('findings',f,explicit||visit);
 }
 for(const t of unityVisible_(ctx,'tasks'))index('tasks',t,parents.get(unKey_(t.sourceKind,t.sourceId)));
 if(only)for(const f of ctx.db.files){
   const key=unKey_(f.kind,f.record);
   if(parents.has(key)&&f.driveId){
     if(!files.has(key))files.set(key,[]);
     files.get(key).push({id:f.id,name:f.name});
   }
 }
 return [...grouped.values()].map(({project:p,contracts=[],inspections=[],findings=[],tasks=[],letters=[],reports=[]})=>{
   const field=k=>entryValue_('projects',p,k), number=v=>Number.isFinite(v)?v:null;
   const contract=contracts.length&&contracts.every(c=>Number.isFinite(c.amount))?
     contracts.reduce((s,c)=>s+Math.round(c.amount*100),0)/100:null;
   const paid=number(field('paid')),budget=number(p.budget),spent=number(p.snapshot?.metrics?.spent);
   const due=p.extended||p.due,active=!terminal_(p)&&!['cancelled','done'].includes(p.phase);
   const delay=unDate_(due)&&active?Math.max(0,(Date.parse(today)-Date.parse(due))/86400000):null;
   const overdue=[...tasks,...findings].filter(r=>!terminal_(r)&&unDate_(r.due)&&r.due<today);
   const gap=unityDelta_(p.reported,p.verified),behind=unityDelta_(p.planned,p.verified);
   const risks=[];
   if(delay>0)risks.push('delay');
   if(overdue.length)risks.push('overdue');
   if(gap!=null&&gap!==0)risks.push('progress');
   if(behind>0)risks.push('behind');
   if(unityDelta_(paid,contract)>0||unityDelta_(spent,budget)>0||unityDelta_(contract,budget)>0)risks.push('finance');
   const result={id:p.id,name:p.name,unit:p.unit,risks,score:risks.length,overdue:overdue.length,
     missing:[contract,budget,paid,p.planned,p.reported,p.verified].filter(v=>number(v)===null).length};
   if(!only)return result;
   const visits=inspections.filter(v=>unDate_(v.date)&&v.date<=today)
     .sort((a,b)=>b.date.localeCompare(a.date)||String(b.created).localeCompare(String(a.created))||a.id.localeCompare(b.id));
   const fieldData=unityFieldHistory_(ctx,p.id,inspections);
   for(const metric of fieldData.get(visits[0]?.id)||[]){
     const prior=(fieldData.get(visits[1]?.id)||[]).find(m=>m.key===metric.key&&m.unit===metric.unit&&m.text===metric.text);
     if(prior&&metric.unit)metric.change=unityDelta_(metric.actual,prior.actual);
   }
   const measure=r=>r&&entryValue_('inspections',r,'measured');
   const unit=r=>r&&entryValue_('inspections',r,'measureUnit');
   const [current,previous]=visits;
   const delta=unit(current)&&unit(current)===unit(previous)&&entryValue_('inspections',current,'measureItem')===entryValue_('inspections',previous,'measureItem')
     ?unityDelta_(measure(current),measure(previous)):null;
   const links=(kind,rows)=>rows.map(r=>({kind,id:r.id,state:r.state,title:ucTitle_(kind,r),
     measurements:kind==='inspections'?fieldData.get(r.id)||[]:[],
     date:r.date||r.from||'',due:r.due||r.to||'',files:files.get(unKey_(kind,r.id))||[],
     note:[r.contractor,r.amount,r.observations,r.observation,r.priority,r.action,r.outcome,r.next,
       kind==='inspections'&&[entryValue_(kind,r,'measureItem'),measure(r),unit(r)].filter(x=>x||x===0).join(' '),
       r.snapshot?.visual&&[r.snapshot.visual.required,r.snapshot.visual.measured].join(' / ')].filter(x=>x||x===0).join(' · ')}));
   return {...result,contract,paid,budget,spent,balance:unityDelta_(contract,paid),remaining:unityDelta_(budget,spent),
     planned:number(p.planned),reported:number(p.reported),verified:number(p.verified),gap,behind,delay,due,boq:field('boq'),
     next:[field('nextVisit'),...inspections.map(r=>r.date),...tasks.filter(r=>!terminal_(r)).map(r=>r.next)].filter(d=>unDate_(d)&&d>=today).sort()[0]||'',
     delta,measureUnit:unit(current)||'',comparison:visits.slice(0,2).map(v=>v.date),
     links:[...links('inspections',inspections.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)))),
       ...links('contracts',contracts),...links('findings',findings),...links('tasks',tasks),...links('letters',letters),...links('reports',reports)]};
 });
}
function unityExecutive_(ctx) {
 const plans=unityVisible_(ctx,'plans').filter(p=>String(p.year)==='1405');
 const ids=new Set(plans.map(r=>r.id));
 const rows=(kind,list)=>list.map(r=>({kind,id:r.id,title:ucTitle_(kind,r),unit:r.unit,state:r.state,due:r.due||''}));
 return {drafts:rows('projects',ctx.db.projects.filter(p=>p.state==='draft'&&unCan_(ctx,ctx.user,'projects',p))),
   projects:unityPortfolio_(ctx),plans:rows('plans',plans),
   activities:rows('activities',unityVisible_(ctx,'activities').filter(r=>ids.has(r.plan))),
   overdue:rows('tasks',unityVisible_(ctx,'tasks').filter(r=>['findings','violations'].includes(r.sourceKind)&&
     !terminal_(r)&&unDate_(r.due)&&r.due<ctx.now.today)),
   reports:rows('reports',unityVisible_(ctx,'reports').filter(r=>terminal_(r)&&r.snapshot))};
}

/** Each verified return retains its own period and evidence. Never total overlapping statements. */
function unityStatements_(ctx,unit){
 const fields=REG_.receipts.fields.filter(f=>f.indicator);
 const rows=unityVisible_(ctx,'receipts').filter(r=>r.unit===unit&&terminal_(r)&&entryValue_('receipts',r,'periodEnd'))
   .sort((a,b)=>entryValue_('receipts',b,'periodEnd').localeCompare(entryValue_('receipts',a,'periodEnd')));
 return rows.map((r,i)=>{
   const value=(row,key)=>entryValue_('receipts',row,key),previous=rows[i+1];
   const prior=previous&&value(previous,'periodEnd')<value(r,'periodStart')?previous:null;
   const source=r.snapshot?.departmentSource;
   return {id:r.id,from:value(r,'periodStart'),to:value(r,'periodEnd'),number:r.number,previous:prior?.number||'',
     source:source?[source.code,source.tab,source.row].join(' · '):r.number,
     metrics:fields.map(f=>({label:f.label,value:value(r,f.key),delta:unityDelta_(value(r,f.key),value(prior,f.key))}))};
 });
}
function unityCase_(ctx,letter){
 const unit=letter.unit;
 const select=(kind,match)=>unityVisible_(ctx,kind).filter(r=>r.unit===unit&&match(r));
 const ids=rows=>new Set(rows.map(r=>r.id));
 const requests=select('requests',r=>r.letter===letter.id),requestIds=ids(requests);
 const receipts=select('receipts',r=>requestIds.has(r.request)),receiptIds=ids(receipts);
 const visits=select('inspections',r=>receiptIds.has(entryValue_('inspections',r,'sourceReceipt'))),visitIds=ids(visits);
 const findings=select('findings',r=>visitIds.has(r.inspection)),findingIds=ids(findings);
 const tasks=select('tasks',r=>r.sourceKind==='findings'&&findingIds.has(r.sourceId)),taskIds=ids(tasks);
 const reports=select('reports',r=>entryValue_('reports',r,'caseLetter')===letter.id);
 const links=[],keys=new Set();
 for(const [kind,rows] of Object.entries({letters:[letter],requests,receipts,inspections:visits,findings,tasks,
   checks:unityVisible_(ctx,'checks').filter(r=>taskIds.has(r.task)),reports})){
   for(const r of rows){
     keys.add(unKey_(kind,r.id));
     links.push({kind,id:r.id,state:r.state,title:ucTitle_(kind,r),due:r.due||'',date:r.date||r.from||'',
       imported:!!r.snapshot?.departmentSource,late:!terminal_(r)&&!!r.due&&r.due<ctx.now.today});
   }
 }
 const history=ctx.db.audit.filter(a=>keys.has(unKey_(a.kind,a.record)))
   .map(a=>({at:a.at,action:a.action,kind:a.kind,id:a.record,by:a.by})).sort((a,b)=>a.at.localeCompare(b.at));
 return {links,history};
}

/** Resolve only forms bound to these visible inspections and this exact project. */
function unityFieldHistory_(ctx,project,visits){
 const links=new Map(),bySerial=new Map(),result=new Map();
 for(const v of visits){
   if(v.snapshot?.staffForm?.serial)links.set(v.id,v.snapshot.staffForm.serial);
 }
 if(!links.size)return result;
 const book=ctx.book||SpreadsheetApp.openById(ctx.config.book);
 const forms=workflowHubRows_(book,'Inspection_Forms_Master');
 const seen=new Set();
 for(const f of forms){
   if(!f.Form_Serial)continue;
   unCheck_(!seen.has(f.Form_Serial),'SCHEMA');seen.add(f.Form_Serial);
   if(f.Project_Record_ID===project&&links.get(f.Inspection_Record_ID)===f.Form_Serial&&
      workflowHubCanCompleteForm_(ctx,f))bySerial.set(f.Form_Serial,f.Inspection_Record_ID);
 }
 if(!bySerial.size)return result;
 for(const r of workflowHubRows_(book,'Inspection_Answers')){
   const id=bySerial.get(r.Form_Serial);
   if(!id)continue;
   let a;
   try{a=JSON.parse(r.Answer_Text)}catch(_){continue}
   if(!Number.isFinite(a?.actual)||a.na||a.unverified||a.skipped)continue;
   if(!result.has(id))result.set(id,[]);
   const list=result.get(id);
   unCheck_(!list.some(x=>x.key===r.Question_ID),'SCHEMA');
   list.push({key:r.Question_ID,text:r.Question_Text,actual:a.actual,planned:a.planned??null,unit:a.unit||''});
 }
 return result;
}
