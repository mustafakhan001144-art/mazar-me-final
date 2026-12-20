import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const [folder,mode,editor]=process.argv.slice(2);
const m=JSON.parse(fs.readFileSync(new URL('../manifest.json',import.meta.url)));
function inventory(root){
 const result=new Map();
 for(const file of fs.readdirSync(root)){
   if(file==='.clasp.json')continue;
   const name=file.replace(/\.gs$/,'.js');
   const full=path.join(root,file);
   assert.ok(!result.has(name)&&fs.lstatSync(full).isFile(),'Unexpected source entry');
   const content=fs.readFileSync(full,'utf8').replaceAll('\r\n','\n');
   result.set(name,createHash('sha256').update(content).digest('hex'));
 }
 return result;
}
const found=inventory(folder);
const candidate=inventory(fileURLToPath(new URL('../recovery/apps-script-editor/',import.meta.url)));
if(mode==='candidate')assert.deepEqual(found,candidate);
else if(mode==='unchanged')assert.deepEqual(found,inventory(editor));
else {
 assert.equal(mode,'known');
 for(const [name,hash] of found)assert.ok(hash===m.baseline[name]||hash===candidate.get(name),'Unreconciled editor file '+name);
 for(const name of Object.keys(m.baseline))if(candidate.has(name))assert.ok(found.has(name),'Missing editor file '+name);
}
