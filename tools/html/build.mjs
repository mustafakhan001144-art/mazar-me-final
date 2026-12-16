import {execFileSync} from 'node:child_process';
import {minify} from 'html-minifier-terser';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {Script} from 'node:vm';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const out=resolve(process.argv[2]||'dist');
assert.notEqual(out,root);
mkdirSync(out,{recursive:true});
function inspect(html){
  const tags=[];
  for(const [,attrs,code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
    if(attrs.includes('application/json'))tags.push(JSON.parse(code));
    else {new Script(code);tags.push('classic');}
  }
  return tags;
}
const bytes=s=>Buffer.byteLength(s);
const zipped=s=>gzipSync(s,{level:9}).length;
const letterhead=readFileSync(resolve(root,'OfficialLetterhead.html'),'utf8').trim();
for(const name of ['UnifiedCenter','Workflow','OrganizationChart','TaskCenter','DistrictIntake']){
  const file=name+'.html',original=readFileSync(resolve(root,file),'utf8');
  let source=original;
  if(['UnifiedCenter','Workflow','OrganizationChart'].includes(name)){
    assert(source.includes(letterhead),file + ' must use the shared official letterhead');
  }
  if(name==='UnifiedCenter'||name==='Workflow'){
    // The sample database only runs outside Apps Script. Keep it in the source for offline testing.
    const demos=[...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].filter(m=>
      m[1].includes('if(window.google&&google.script&&google.script.run)return;') &&
      m[1].includes('window.google={script:{run:run,url:'));
    assert.equal(demos.length,1);
    source=source.replace(demos[0][0],'');
  }
  const html=await minify(source,{
    caseSensitive:true,keepClosingSlash:true,removeComments:false,
    minifyCSS:false,collapseWhitespace:false,decodeEntities:false,
    minifyJS:{compress:false,mangle:{toplevel:false},keep_fnames:true,keep_classnames:true,format:{comments:'some'}}
  });
  assert.deepEqual(inspect(html),inspect(source),file);
  const assets=s=>[...s.matchAll(/data:image\/[\w+.-]+;base64,([A-Za-z0-9+/=&#;]+)/g)].map(m=>m[1].replaceAll('&#43;','+'));
  assert.deepEqual(assets(html),assets(source),file+' images');
  const built=zipped(html)<zipped(source)&&bytes(html)<bytes(source)?html:source;

  const dest=resolve(out,file);
  writeFileSync(dest,built);
  execFileSync('python3',[resolve(root,'tools/html/assets.py'),dest]);
  const final=readFileSync(dest,'utf8');
  assert.deepEqual(inspect(final),inspect(source));
  assert(zipped(final)<=zipped(source));
  console.log(file,bytes(original),bytes(built),bytes(final),'gzip',zipped(original),zipped(built),zipped(final));
}
