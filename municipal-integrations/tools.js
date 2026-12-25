// Inserted inside the existing staff router. No global record index.
const mzCache=new Map();
async function mzLoad(name) {
  if(mzCache.has(name))return mzCache.get(name);
  const promise=(async()=>{
    const r=await timeout(call('unityRpc',{op:'alienAssets',asset:name}));
    if(!r?.ok || !mzHashes[name])throw Error('Unavailable');
    const packed=Uint8Array.from(atob(r.value.packed),c=>c.charCodeAt(0));
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',packed)),v=>v.toString(16).padStart(2,'0')).join('');
    if(digest!==mzHashes[name])throw Error('Integrity');
    if(['fas','pus','eng'].includes(name))return packed;
    const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).text();
  })();
  mzCache.set(name,promise);
  try{return await promise}catch(e){mzCache.delete(name);throw e}
}
const mzURL=s=>URL.createObjectURL(new Blob([s],{type:'text/javascript'}));
async function mzModule(name){
  const key='module:'+name;
  if(!mzCache.has(key))mzCache.set(key,(async()=>{
    const url=mzURL(await mzLoad(name));
    try{return await import(url)}finally{URL.revokeObjectURL(url)}
  })());
  try{return await mzCache.get(key)}catch(e){mzCache.delete(key);throw e}
}
function mzAction(el,name,title,run){
  const b=act(el,title,async()=>{
    if(b.disabled)return;
    b.disabled=true;b.setAttribute('aria-busy','true');b.textContent=title+' …';
    try{await run(b)}catch(e){
      console.warn('Tool unavailable',name,e?.name);
      b.textContent=title+' · '+tr('تلاش دوباره','بیا هڅه','Retry');
      return;
    }finally{b.disabled=false;b.removeAttribute('aria-busy')}
    b.textContent=title;
  });
  b.dataset.tool=name;return b;
}
function fuzzy(el,q,d){
  const query=fold(q);
  if(!query||query.length<3||query.length>100||!d?.records?.length||d!==profile?.live)return;
  const panel=document.createElement('div');el.append(panel);
  mzAction(panel,'fuse',tr('جستجوی مشابه','ورته لټون','Find similar records'),async()=>{
    const {default:Fuse}=await mzModule('fuse');
    if(!panel.isConnected||d!==profile.live)return;
    const rows=d.records.filter(operational).map(o=>({o,keys:[o.title,o.id,o.serial,o.number,o.unit,o.contractor,o.subject].filter(Boolean).map(fold)}));
    const hits=new Fuse(rows,{keys:['keys'],threshold:.32,ignoreLocation:true}).search(query,{limit:10});
    panel.replaceChildren();
    alienNote(panel,tr('پیشنهاد جستجو · بدون ایجاد ارتباط','د لټون وړاندیزونه','Suggestions only · no links created')+' · '+hits.length);
    for(const hit of hits)sourceRow(panel,hit.item.o);
  });
}
function mzGraph(el,g){
  if(!g.edges.length)return;
  const out=document.createElement('div');out.style.cssText='overflow:auto;width:100%';
  const ids=new Map(g.nodes.map((n,i)=>[n.key,i]));
  mzAction(el,'mermaid',tr('نمودار روابط','د اړیکو دیاګرام','Relationship diagram'),async()=>{
    if(out.childElementCount){out.hidden=!out.hidden;return}
    if(!window.mermaid){
      const s=document.createElement('script');s.textContent=await mzLoad('mermaid');document.head.append(s);s.remove();
    }
    const m=window.mermaid;
    m.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false,flowchart:{htmlLabels:false},theme:'neutral'});
    const lines=['flowchart TB'];
    // Labels in the diagram grammar are integers. Record text only enters textContent.
    g.nodes.forEach((n,i)=>lines.push('n'+i+'["'+(i+1)+'"]'));
    for(const e of g.edges)if(ids.has(e.source)&&ids.has(e.target))lines.push('n'+ids.get(e.source)+' --- n'+ids.get(e.target));
    const {svg}=await m.render('relation'+Date.now(),lines.join('\n'));
    if(!el.isConnected)return;
    const graph=new DOMParser().parseFromString(svg,'image/svg+xml').documentElement;
    if(graph.localName!=='svg'||graph.querySelector('script,foreignObject,a,image'))throw Error('Invalid diagram');
    graph.style.display='block';graph.style.margin='auto';
    out.append(document.importNode(graph,true));
    g.nodes.forEach((n,i)=>act(out,(i+1)+' · '+n.title+' · '+n.id,()=>open('center',{kind:n.kind,id:n.id})));
  });
  el.append(out);
}
function mzAtlas(el,features){
  // Preserve registered geometry and avoid external tile requests.
  function coords(v,depth){
    if(!Array.isArray(v)||!v.length)return false;
    if(depth)return v.every(p=>coords(p,depth-1));
    return Number.isFinite(v[0])&&Number.isFinite(v[1])&&Math.abs(v[0])<=180&&Math.abs(v[1])<=90;
  }
  const rows=features.filter(f=>{
    const depths={Point:0,LineString:1,Polygon:2,MultiPoint:1,MultiLineString:2,MultiPolygon:3};
    return f.geometry&&Object.hasOwn(depths,f.geometry.type)&&coords(f.geometry.coordinates,depths[f.geometry.type]);
  });
  if(!rows.length)return;
  const host=document.createElement('div'),info=document.createElement('p');
  let map;
  mzAction(el,'maplibre',tr('نمای تعاملی عوارض','متقابله نقشه','Interactive features'),async()=>{
    if(map){map.resize();return}
    const [gl,worker,css]=await Promise.all([mzModule('map'),mzLoad('mapWorker'),mzLoad('mapCss')]);
    if(!el.isConnected)return;
    if(!by('mz-map-css')){
      const style=document.createElement('style');style.id='mz-map-css';style.textContent=css;document.head.append(style);
      gl.setWorkerUrl(mzURL(worker));gl.setWorkerCount(1);
    }
    host.style.cssText='height:350px;width:100%;direction:ltr';
    const bounds=new gl.LngLatBounds();
    function extend(a){if(Array.isArray(a[0]))a.forEach(extend);else bounds.extend([a[0],a[1]])}
    const data={type:'FeatureCollection',features:rows.map(({geometry},i)=>{
      extend(geometry.coordinates);return {type:'Feature',properties:{i},geometry:{type:geometry.type,coordinates:geometry.coordinates}};
    })};
    const layers=[{id:'base',type:'background',paint:{'background-color':'#edf4f5'}},
      {id:'areas',type:'fill',source:'records',filter:['==','$type','Polygon'],paint:{'fill-color':'#0d9488','fill-opacity':.28}},
      {id:'streets',type:'line',source:'records',filter:['!=','$type','Point'],paint:{'line-width':2,'line-color':'#126181'}},
      {id:'sites',type:'circle',source:'records',filter:['==','$type','Point'],paint:{'circle-radius':7,'circle-color':'#a93d13','circle-stroke-color':'#fff','circle-stroke-width':2}}];
    try{
      map=new gl.Map({container:host,style:{version:8,sources:{records:{type:'geojson',data}},layers},bounds,fitBoundsOptions:{padding:28,maxZoom:15},attributionControl:false});
      map.addControl(new gl.NavigationControl());
      map.on('click',e=>{
        const hit=map.queryRenderedFeatures(e.point,{layers:['sites','streets','areas']})[0];
        const f=rows[hit?.properties.i];
        if(f)info.textContent=[f.name||f.label,f.source,f.confidence,f.state].filter(Boolean).join(' · ');
      });
      by('modal').addEventListener('close',()=>map?.remove(),{once:true});
      await new Promise((ok,no)=>{map.once('load',ok);map.once('error',no)});
      info.textContent=tr('برای دیدن منبع، عارضه را انتخاب کنید','سرچینه وګورئ','Select a feature to see its source')+' · '+rows.length+'/'+features.length;
    }catch(e){map?.remove();map=null;host.replaceChildren();host.style.height='auto';info.textContent=tr('نمای نقشه در دسترس نیست؛ GIS را باز کنید','GIS پرانیزئ','Map unavailable. Open GIS below.');throw e}
  });
  el.append(host,info);
}
