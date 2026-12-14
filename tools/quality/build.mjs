import {build} from 'esbuild';
import {readFileSync as read, writeFileSync as write} from 'node:fs';
import Ajv from 'ajv';
import standalone from 'ajv/dist/standalone/index.js';
const schema=JSON.parse(read('summary.schema.json'));
const ajv=new Ajv({code:{source:true,esm:true}});
const validation=standalone(ajv,ajv.compile(schema));
const {outputFiles}=await build({
 stdin:{contents:validation+'\n'+read('panel.js','utf8'),resolveDir:process.cwd()},
 bundle:true,minify:true,write:false,format:'iife',globalName:'MZQuality',target:'es2020'
});
const script=outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const file='../../TaskCenter.html';
const markup=read(file,'utf8');
const start='<!-- quality:start -->',end='<!-- quality:end -->';
if(markup.split(start).length!==2||markup.split(end).length!==2)throw Error('Missing bundle boundaries');
write(file,markup.split(start)[0]+start+'\n<script>'+script+'</script>\n'+end+markup.split(end)[1]);
write('NOTICE.txt',['lucide','fuse.js','ajv'].map(name=>name+'\n'+read('node_modules/'+name+'/LICENSE','utf8')).join('\n'));
