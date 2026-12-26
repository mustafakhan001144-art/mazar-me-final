// Public reads only. No municipal inputs, OAuth credentials or logged feed content.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({});
vm.runInContext(readFileSync(new URL('../src/MazarRadar.js',import.meta.url),'utf8'),ctx);
await Promise.all(ctx.mzRadarSources_().map(async f=>{
  try{
    const res=await fetch(f.url,{redirect:'manual',signal:AbortSignal.timeout(9000)});
    const raw=await res.text();
    const usable=res.ok&&Buffer.byteLength(raw)<=700000&&
      (f.kind==='comments'?Array.isArray(JSON.parse(raw).hits):f.kind==='social'?Array.isArray(JSON.parse(raw).posts):/<channel[\s>]/i.test(raw)&&!/<!(DOCTYPE|ENTITY)/i.test(raw));
    console.log('Public source',f.source,res.status,usable?'has feed structure':'unavailable');
  }catch{console.log('Public source',f.source,'transport or format unavailable')}
}));
