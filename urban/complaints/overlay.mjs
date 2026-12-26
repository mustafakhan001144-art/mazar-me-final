import { lstatSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

const scriptId = '1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww';
const feedback = "  if(name==='Citizen_Feedback'&&typeof muComplaintCommitted_==='function')muComplaintCommitted_(book.getId());";
const hooks = [
  ['AsiV136.js', '  Sheets.Spreadsheets.batchUpdate({requests:batchRequests_(config,loaded.indexes,changes)},config.book);',
    "  if(typeof muComplaintCommitted_==='function')muComplaintCommitted_(config.book);"],
  ['Code.js', '  mzSheetBatchUpdate_(config.book, batchRequests_(config, indexes, changes));',
    "  if(changes.some(x=>x.kind==='complaints')&&typeof muComplaintCommitted_==='function')muComplaintCommitted_(config.book);"],
  ['AdminRecordCleanup.js', '    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);',
    "    if(q.kind==='complaints'&&typeof muComplaintCommitted_==='function')muComplaintCommitted_(ctx.config.book);"],
  ['WorkflowHubServer.js', '  sheet.getRange(sheet.getLastRow() + 1, 1, 1, headers.length).setValues([row]);',feedback],
  ['WorkflowHubServer.js', '  workflowHubSheet_(book, name).getRange(current._row, 1, 1, headers.length).setValues([values]);',feedback]
];

export function applyComplaints(directory) {
  const dir = resolve(directory);
  if (!lstatSync(dir).isDirectory()) throw Error('Invalid candidate directory');
  const read = name => {
    const path = join(dir,name);
    if (!lstatSync(path).isFile()) throw Error('Expected file ' + name);
    return readFileSync(path,'utf8');
  };
  const config = JSON.parse(read('.clasp.json').replace(/^\uFEFF/,''));
  if (config.scriptId !== scriptId || (config.rootDir || '.') !== '.') throw Error('Unexpected Apps Script target');
  const name = 'MazarComplaints.js';
  const payload = readFileSync(new URL('./' + name,import.meta.url),'utf8');
  if (existsSync(join(dir,name)) && read(name)!==payload) throw Error('Unrecognized complaint service');
  const candidate = new Map([[name,payload]]);
  for (const [file,anchor,hook] of hooks) {
    const src = candidate.get(file) ?? read(file);
    const newline = src.includes('\r\n') ? '\r\n' : '\n';
    const lines = src.split(newline);
    const index = lines.indexOf(anchor);
    if (index < 0 || lines.lastIndexOf(anchor) !== index) throw Error('Complaint hook mismatch in ' + file);
    if (lines[index+1] !== hook) lines.splice(index+1,0,hook);
    candidate.set(file,lines.join(newline));
  }
  for (const [file,src] of candidate) {
    new Script(src,{filename:file});
    if (file !== name && (src.match(/muComplaintCommitted_\(/g) || []).length !== hooks.filter(h=>h[0]===file).length)
      throw Error('Unexpected complaint hook in ' + file);
  }
  for (const [file,src] of candidate) {
    const path = join(dir,file);
    if (!existsSync(path)) writeFileSync(path,src,{flag:'wx'});
    else if (read(file) !== src) writeFileSync(path,src);
  }
  return [...candidate.keys()];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3) throw Error('Supply isolated CLASP candidate directory');
  applyComplaints(process.argv[2]);
}
