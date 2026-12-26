import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {Script} from 'node:vm';
import assert from 'node:assert/strict';

// Reuse the approved citizen form. The anonymous web app must never include
// the staff router, spreadsheet services or the staff project's manifest.
const [app,out]=process.argv.slice(2).map(p=>resolve(p));
assert(app&&out&&app!==out);
const read=(dir,file)=>readFileSync(join(dir,file),'utf8');
const target=JSON.parse(read(out,'.clasp.json'));
const source=JSON.parse(read(app,'.clasp.json'));
assert(target.scriptId===process.env.CITIZEN_SCRIPT_ID&&target.rootDir==='.'&&target.scriptId!==source.scriptId);
const form=read(app,'AsiComplaintForm.html');
const code=readFileSync(new URL('Code.js',import.meta.url),'utf8');
const manifest=readFileSync(new URL('appsscript.json',import.meta.url),'utf8');
assert.deepEqual([...code.matchAll(/^function (\w+)\(/gm)].map(m=>m[1]).filter(name=>!name.endsWith('_')).sort(),
  ['asi136PublicBootstrap','asi136SubmitComplaint','asi136Track','doGet']);
for(const name of ['asi136PublicBootstrap','asi136SubmitComplaint','asi136Track']) assert(form.includes(name));
assert(!/unityRpc|staffSession|<script[^>]+src=|https?:\/\//i.test(form));
new Script(code);
for(const match of form.matchAll(/<script>([\s\S]*?)<\/script>/gi)) new Script(match[1]);
const files={'Code.js':code,'AsiComplaintForm.html':form,'appsscript.json':manifest};
const current=readdirSync(out).filter(file=>!file.startsWith('.clasp'));
assert(current.every(file=>Object.hasOwn(files,file)));
const fresh=!current.includes('AsiComplaintForm.html')&&(!current.includes('Code.js')||
  /^\s*function myFunction\(\)\s*\{\s*\}\s*$/.test(read(out,'Code.js')));
assert(fresh||current.every(file=>read(out,file)===files[file]),'Citizen project changed. Inspect before publishing.');
for(const [file,body] of Object.entries(files)) writeFileSync(join(out,file),body);
console.log('Citizen project includes only the validated form, four public functions and guest manifest');
