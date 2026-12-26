// Probe fixed public URLs with no municipal inputs or response bodies in the logs.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({Intl});
vm.runInContext(readFileSync(new URL('../src/MazarRadar.js',import.meta.url),'utf8'),ctx);
await Promise.all(ctx.mzRadarSources_().map(async f=>{
  try{
    const res=await fetch(f.url,{redirect:'manual',signal:AbortSignal.timeout(10000)});
    const raw=await res.text();
    const rss=!f.format&&f.kind!=='comments'&&f.kind!=='social'||f.format==='rss';
    let status='unavailable';
    if(res.ok&&Buffer.byteLength(raw)<=700000){
      if(rss)status=/<channel[\s>]/i.test(raw)&&!/<!(DOCTYPE|ENTITY)/i.test(raw)?'RSS':'format';
      else try{status='parsed '+ctx.mzRadarParse_(f,raw).length}catch{status='format'}
    }
    console.log('Public source',f.source,res.status,status);
  }catch{console.log('Public source',f.source,'transport unavailable')}
}));
