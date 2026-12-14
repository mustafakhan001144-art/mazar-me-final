import Fuse from 'fuse.js';
import {createElement, ListChecks, RefreshCw, Plus} from 'lucide';

function normalize(text){
  return String(text??'').normalize('NFKC').toLowerCase()
    .replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u064b-\u065f\u0640]/g,'')
    .replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15))
    .replace(/[\s\u200c]+/g,' ').trim();
}

export function search(rows,query,approximate){
  const q=normalize(query);
  if(!q)return rows;
  const items=rows.map(row=>({row,text:normalize([row.name,row.ownerName,row.unitName,row.id,row.source?.label].join(' '))}));
  const exact=items.filter(item=>item.text.includes(q)).map(item=>item.row);
  if(!approximate||q.length<4||/\d/.test(q))return exact;
  const index=new Fuse(items,{keys:['text'],ignoreLocation:true,threshold:0.28});
  return [...new Set([...exact,...index.search(q).map(hit=>hit.item.row)])];
}

function dateOK(day){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
  const d=new Date(day+'T00:00:00Z');
  return Number.isFinite(+d)&&d.toISOString().slice(0,10)===day;
}

export function review(rows,day){
  const counts={version:1,scope:'authorized-tasks',day,open:0,progress:0,review:0,closed:0,overdue:0};
  const ids=new Map(),issues=[];
  for(const row of rows){
    const id=String(row.id??'').trim();
    ids.set(id,(ids.get(id)||0)+1);
  }
  for(const row of rows){
    const id=String(row.id??'').trim(),errors=[];
    if(!id)errors.push('شماره ندارد');
    else if(ids.get(id)>1)errors.push('شماره تکراری');
    if(!String(row.name??'').trim())errors.push('عنوان ندارد');
    if(!['open','progress','review','closed'].includes(row.lane))errors.push('حالت نامعلوم');
    else counts[row.lane]++;
    if(row.lane!=='closed'){
      if(!String(row.owner??'').trim())errors.push('مسئول ندارد');
      if(!dateOK(row.due))errors.push('مهلت نامعتبر یا خالی');
      else if(row.due<day)counts.overdue++;
    }
    if(errors.length)issues.push({row,errors,canOpen:!!id&&ids.get(id)===1});
  }
  return {issues,summary:!issues.length&&dateOK(day)&&validate(counts)?counts:null};
}

export function decorate(){
  for(const [id,icon] of [['quality',ListChecks],['refresh',RefreshCw],['create',Plus]]){
    const svg=createElement(icon);
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('width','16');svg.setAttribute('height','16');
    svg.style.cssText='vertical-align:middle;margin-inline-end:5px';
    document.getElementById(id).prepend(svg);
  }
}
