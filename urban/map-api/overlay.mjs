import {readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {Script} from 'node:vm';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Missing/ambiguous map source anchor '+a.slice(0,70));return s.replace(a,()=>b)};
export function applyMapApi(dir){
 dir=resolve(dir);const read=f=>readFileSync(join(dir,f),'utf8');const cfg=JSON.parse(read('.clasp.json').replace(/^\uFEFF/,''));
 if(cfg.scriptId!=='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'||cfg.rootDir!=='.')throw Error('Wrong target');
 const f='MazarRadar.js',st=lstatSync(join(dir,f));if(!st.isFile()||st.isSymbolicLink())throw Error('Invalid target');
 let s=read(f);if(s.includes('MZ_MAP_API_V162'))return;
 if(!s.includes('MZ_RADAR_EXPANDED_V4'))throw Error('Missing radar V4');
 s=once(s,"const bbox='66.95,36.60,67.25,36.81', osmBox='36.60,66.95,36.81,67.25';", "const bbox='66.95,36.60,67.25,36.81', osmBox='36.63,67.07,36.82,67.39';\n  // MZ_MAP_API_V162: the same approximate Sentinel screening footprint, not official boundaries.\n  const mapBBox='67.07,36.63,67.39,36.82';\n  const changesets='https://api.openstreetmap.org/api/0.6/changesets.json?bbox='+mapBBox+'&time='+encodeURIComponent(start+','+utc.toISOString());");
 s=once(s,"{...src('OpenStreetMap · recent edits','https://overpass-api.de/api/interpreter?data='+encodeURIComponent(osm),'geo','osm'),coverage:'api'}","{...src('OpenStreetMap · recent edits',changesets,'geo','osm'),coverage:'api',fallbackUrl:'https://overpass-api.de/api/interpreter?data='+encodeURIComponent(osm)}");
 s=once(s,"'/VIIRS_SNPP_NRT/'+bbox+'/3'","'/VIIRS_SNPP_NRT/'+mapBBox+'/3'");
 s=once(s,"    const raw=p.elements?.find(e=>e.type==='count')?.tags?.total;",`    if(Array.isArray(p.changesets)){
      if(p.changesets.length>100)throw Error('FORMAT');
      const valid=p.changesets.every(x=>Number.isSafeInteger(x?.id)&&x.id>0&&Number.isFinite(Date.parse(x.created_at)));
      if(!valid)throw Error('FORMAT');
      // Broad/global changeset envelopes can intersect the city without a single local edit.
      // Only envelopes wholly inside the screening box contribute to the local count.
      const local=p.changesets.filter(x=>[x.min_lat,x.min_lon,x.max_lat,x.max_lon].every(Number.isFinite)&&36.63<=x.min_lat&&x.min_lat<=x.max_lat&&x.max_lat<=36.82&&67.07<=x.min_lon&&x.min_lon<=x.max_lon&&x.max_lon<=67.39);
      const unique=new Map(local.map(x=>[x.id,x.created_at]));
      const latest=[...unique.values()].sort().reverse()[0];
      return {count:unique.size,detail:'local map changesets / 14d'+(latest?' · latest '+latest.slice(0,10):'')+' · '+p.changesets.length+' intersecting'+(p.changesets.length===100?' (capped)':'')+'; map edits, not physical change'};
    }
    const raw=p.elements?.find(e=>e.type==='count')?.tags?.total;`);
 s=once(s,"detail:'edited map objects / 14d'","detail:'Overpass fallback · edited map objects / 14d; not physical change'");
 s=once(s,"  fetchGroup(ordinary);\n  const api=sources.map((_,i)=>i).filter(i=>['stac','osm','firms'].includes(sources[i].format));\n  fetchGroup(api);","  const api=sources.map((_,i)=>i).filter(i=>['stac','osm','firms'].includes(sources[i].format));\n  fetchGroup(api);\n  fetchGroup(ordinary);");
 s=once(s,"      const res=replies[i];\n      if(!res)throw Error('NETWORK');",`      let res=replies[i];
      if(feed.format==='osm'&&feed.fallbackUrl){
        let usable=false;
        try{if(res?.getResponseCode()===200&&res.getContent().length<=700000){mzRadarMetadata_(feed,res.getContentText('UTF-8'));usable=true;}}catch(_){}
        if(!usable&&Date.now()-started<45000){
          try{const alt=UrlFetchApp.fetchAll([{...requests[i],url:feed.fallbackUrl}])[0];if(alt)res=alt;}catch(_){}
        }
      }
      if(!res)throw Error('NETWORK');`);
 s=s.replaceAll('collector!==4','collector!==5').replaceAll('collector===4','collector===5').replaceAll('snapshot.collector=4','snapshot.collector=5');
 new Script(s);writeFileSync(join(dir,f),s);
}
if(process.argv[2])applyMapApi(process.argv[2]);
