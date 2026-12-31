// Four Future-Grid Motion Mechanics — pure helpers + wiring. Progressive enhancement only.
export const STAGGER_MS=45, BENTO_ACTIVE=1.35, BENTO_DIM_OPACITY=0.72, BENTO_DIM_SCALE=0.985;
export const staggerDelay=(index,cols=4,reduced=false)=>reduced?0:Math.min(((index%cols)+Math.floor(index/cols))*STAGGER_MS,STAGGER_MS*8);
export const telemetryState=({auto=false,slaAlert=false}={})=>slaAlert?'sla':auto?'auto':'idle';
export const spotlightVars=(x,y,w,h)=>({mx:w?Math.max(0,Math.min(100,x/w*100)):50,my:h?Math.max(0,Math.min(100,y/h*100)):50});
export const bentoTracks=(count,active)=>Array.from({length:count},(_,i)=>i===active?BENTO_ACTIVE+'fr':'1fr').join(' ');
export function wireMotion(root=document){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const fine=matchMedia('(hover:hover) and (pointer:fine)').matches;
 document.addEventListener('visibilitychange',()=>document.body.classList.toggle('motion-paused',document.hidden));
 if(reduced||!fine)return{reduced,fine};
 let raf=0,pending=null;
 root.addEventListener('pointermove',e=>{
  const card=e.target.closest?.('.kpi,.card');if(!card)return;
  pending={card,x:e.clientX,y:e.clientY};
  if(raf)return;
  raf=requestAnimationFrame(()=>{raf=0;if(!pending)return;const r=pending.card.getBoundingClientRect();const v=spotlightVars(pending.x-r.left,pending.y-r.top,r.width,r.height);pending.card.style.setProperty('--mx',v.mx+'%');pending.card.style.setProperty('--my',v.my+'%');pending=null});
 },{passive:true});
 const kpis=root.querySelector?.('#kpis');
 if(kpis){kpis.addEventListener('pointerover',e=>{const cell=e.target.closest?.('.kpi');if(!cell)return;const cells=[...kpis.children];const i=cells.indexOf(cell);kpis.style.gridTemplateColumns=bentoTracks(cells.length,i);cells.forEach((c,j)=>c.classList.toggle('bento-dim',j!==i))});
 kpis.addEventListener('pointerleave',()=>{kpis.style.gridTemplateColumns='';[...kpis.children].forEach(c=>c.classList.remove('bento-dim'))})}
 return{reduced,fine};
}
export function materialize(root=document){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;if(reduced)return 0;
 const cards=[...root.querySelectorAll('.kpi,.card')];
 cards.forEach((c,i)=>{c.style.setProperty('--stagger',staggerDelay(i,4)+'ms');c.classList.remove('materialize');void c.offsetWidth;c.classList.add('materialize')});
 return cards.length;
}
