import {readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {Script} from 'node:vm';
const one=(source,old,value)=>{if(source.split(old).length!==2)throw Error('Missing/ambiguous spatial anchor: '+old.slice(0,130));return source.replace(old,()=>value)};
const read=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8');
export function applySpatialIntelligence(dir){
  dir=resolve(dir);const cfg=JSON.parse(readFileSync(join(dir,'.clasp.json'),'utf8').replace(/^\uFEFF/,''));
  if(cfg.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||cfg.rootDir!=='.')throw Error('Wrong deployment target');
  const file=join(dir,'MazarUrbanUI.html');const stat=lstatSync(file);if(!stat.isFile()||stat.isSymbolicLink())throw Error('Invalid candidate file');
  let ui=readFileSync(file,'utf8');if(ui.includes('MZ_SPATIAL_EVIDENCE_V1'))return;
  if(!ui.includes('MZ_MANAGER_AGENT_V1')||!ui.includes('MZ_RADAR_PANEL_V4'))throw Error('V154/155 prerequisites missing');
  // Public OSM data only; prevent closing script or injecting markup through public names.
  const data=JSON.parse(read('public-lines.json'));if(data.version!==1||!Array.isArray(data.features)||data.features.length!==445||!data.sourceAt||data.bbox.length!==4)throw Error('Invalid source snapshot');
  const publicJson=JSON.stringify(data).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  // Scope existing dashboard map CSS to the full spatial workspace too; never replace the combined UI.
  const start='<style>\n#muicRoot .muSpatial{';const end='</style>\n<script>\nwindow.MazarSpatial=(()=>{';
  if(ui.split(start).length!==2||ui.split(end).length!==2)throw Error('MazarSpatial style block missing');
  let i=ui.indexOf(start),j=ui.indexOf(end,i);if(j<=i)throw Error('Invalid map style ordering');
  ui=ui.slice(0,i)+ui.slice(i,j).replaceAll('#muicRoot',':is(#muicRoot,#muicSpatialRoute)')+read('spatial-style.txt')+ui.slice(j);
  ui=one(ui,'window.MazarSpatial=(()=>{',`window.MazarSpatial=(()=>{/* MZ_SPATIAL_EVIDENCE_V1 · public OSM snapshot only */\n  const PUBLIC_LINES=${publicJson};`);
  ui=one(ui,'function mount(host,api,esc,number){','function mount(host,api,esc,number,full=false){');
  ui=one(ui,"const title=T('نقشۀ نواحی','د ناحیو نقشه','District map');","const title=T('هوشمندی مکانی شهر','ښاري مکاني ځیرکتیا','City spatial intelligence');");
  ui=one(ui,'      <div class="muCanvas" dir="ltr" role="region" aria-label="${title}"></div>',read('spatial-controls.txt')+'      <div class="muCanvas" dir="ltr" role="region" aria-label="${title}"></div>');
  ui=one(ui,'maxZoom:16,scrollWheelZoom:false','maxZoom:19,scrollWheelZoom:false');
  ui=one(ui,"L.control.attribution({prefix:false}).addAttribution('Leaflet · MSF / REACH 2022').addTo(map);","L.control.attribution({prefix:false}).addAttribution('Leaflet · MSF / REACH 2022 · © OpenStreetMap contributors (ODbL)').addTo(map);");
  ui=one(ui,"      map.on('zoomend moveend',placeLabels);","      map.on('zoomend moveend',placeLabels);\n"+read('spatial-logic.txt'));
  ui=one(ui,'fillOpacity:selected&&!active?0.47:0.92','fillOpacity:selected&&!active?0.08:active?0.21:0.13');
  ui=one(ui,'        selected?.shape.bringToFront();\n        placeLabels();','        if(layerActive.district)selected?.shape.bringToFront();\n        placeLabels();\n        geoSummary();');
  ui=one(ui,'  return {mount,clear};\n})();\n</script>',read('route.txt')+'  return {mount,clear,mountRoute};\n})();\n</script>');
  ui=one(ui,'    if(mayor)return;\n    if(compact)',"    if(mayor)return;\n    if(page==='map')window.MazarSpatial?.mountRoute(api,esc,num);\n    if(compact)");
  // All embedded scripts must remain parseable. No auth, GIS register or existing data changes.
  for(const match of ui.matchAll(/<script>([\s\S]*?)<\/script>/gi))new Script(match[1],{filename:'MazarUrbanUI.html'});
  writeFileSync(file,ui);
}
if(process.argv[2])applySpatialIntelligence(process.argv[2]);
