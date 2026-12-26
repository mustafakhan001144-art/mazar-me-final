import { lstatSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { createHash } from 'node:crypto';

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

function installPrivateQr(src,anchor,hook) {
  const hookCount = (src.match(/muQrSave_\(/g)||[]).length;
  if (hookCount===1 && !src.includes(anchor) && src.includes('const inbox=muQrPrivate_(config);')) return src;
  const start = src.indexOf('function asi136SubmitComplaint(input){');
  const old = 'if(old)return {ticket:old.number};';
  const lookup = src.indexOf(old,start);
  const snapshot = src.indexOf('const snapshot=',lookup);
  const photo = src.indexOf('if(input.photo&&input.photo.base64){',snapshot);
  const store = src.indexOf('const stored=fileUpload_(',photo);
  const end = src.indexOf(anchor,store);
  if (hookCount || start<0 || lookup<start || snapshot<lookup || photo<snapshot || store<photo ||
      end<store || src.lastIndexOf(anchor)!==end || !src.slice(photo,store).includes('evidenceType_(bytes)') ||
      !src.slice(store,end).includes('row.snapshot.publicComplaint.photoId=stored.driveId;'))
    throw Error('Complaint hook mismatch in AsiV136.js');
  const newline = src.includes('\r\n')?'\r\n':'\n';
  const privateLookup = [
    'const inbox=muQrPrivate_(config);',
    "const saved=muQrInbox_(inbox).get(token.replace(/-/g,'').toUpperCase());",
    'if(saved){muComplaintCommitted_(config.book);return {ticket:saved.ticket};}'
  ].join(newline+'  ');
  const submit = [
    'const evidence=muQrPhoto_(bytes,number,config);',
    '    submission.photoId=evidence;',
    '  }',
    "  muQrSave_(inbox,number,t.now,district?n:'',input.category,submission);"
  ].join(newline);
  const payload = "const submission={id,details,phone,address,gps:loc||null,language:['fa','ps','en'].includes(input.language)?input.language:'fa',photoId:''};";
  let tail = src.slice(end+anchor.length);
  if (!tail.startsWith(newline+hook)) tail=newline+hook+tail;
  return src.slice(0,lookup+old.length)+newline+'  '+privateLookup+
    src.slice(lookup+old.length,snapshot).replace(/const photoId='';\s*/, '')+
    payload+newline+'  '+src.slice(photo,store)+submit+tail;
}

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
  if (existsSync(join(dir,name)) && read(name)!==payload &&
      createHash('sha256').update(read(name)).digest('hex')!=='dff780e3974f212779a56b65e814a77720dcc96219c4ea1fe574e55f3bbef631')
    throw Error('Unrecognized complaint service');
  const candidate = new Map([[name,payload]]);
  for (const [file,anchor,hook] of hooks) {
    const src = candidate.get(file) ?? read(file);
    if (file==='AsiV136.js') {
      candidate.set(file,installPrivateQr(src,anchor,hook));
      continue;
    }
    const newline = src.includes('\r\n') ? '\r\n' : '\n';
    const lines = src.split(newline);
    const index = lines.indexOf(anchor);
    if (index < 0 || lines.lastIndexOf(anchor) !== index) throw Error('Complaint hook mismatch in ' + file);
    if (lines[index+1] !== hook) lines.splice(index+1,0,hook);
    candidate.set(file,lines.join(newline));
  }
  for (const [file,src] of candidate) {
    new Script(src,{filename:file});
    const count = file==='AsiV136.js' ? 2 : hooks.filter(h=>h[0]===file).length;
    if (file !== name && (src.match(/muComplaintCommitted_\(/g) || []).length !== count)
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
