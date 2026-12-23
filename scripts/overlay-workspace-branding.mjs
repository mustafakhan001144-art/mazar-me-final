import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const brand = 'Mazar-i-Sharif M&E Workspace';
const htmlBrand = 'Mazar-i-Sharif M&amp;E Workspace';
const scriptId = '1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww';

// Exact display-only anchors. Do not use global name substitution: database
// names, properties, IDs, OAuth, document emblems and print headers are sacred.
export const edits = Object.freeze({
  'AsiWorkspace.js': [
    [".setTitle('MAZAR ASI UNITY')", ".setTitle('"+brand+"')"],
  ],
  'AsiShell.html': [
    ['<title>MAZAR ASI — UNITY NEXT | مرکز فرماندهی شاروالی</title>', '<title>'+htmlBrand+'</title>'],
    ['<div dir="ltr">MAZAR ASI<small>UNITY NEXT</small></div>',
     '<div dir="ltr" class="asi-brand-name" aria-label="'+htmlBrand+'">Mazar-i-Sharif <small>M&amp;E Workspace</small></div>'],
    ['.identity small{display:block;color:#62e1ce;letter-spacing:3.3px;font:700 10px Arial;margin-top:6px}',
     '.identity small{display:block;color:#62e1ce;letter-spacing:3.3px;font:700 10px Arial;margin-top:6px}.identity .asi-brand-name{min-width:0;overflow-wrap:anywhere;letter-spacing:0;font-size:clamp(13px,1.35vw,17px)}.identity .asi-brand-name small{letter-spacing:.35px;font-size:11px}'],
  ],
  'MunicipalTheme.html': [
    ["brand.textContent='MAZAR ASI UNITY'", "brand.textContent='"+brand+"'"],
  ],
  'StaffGoogleSignIn.js': [
    ["<meta name=\"referrer\" content=\"no-referrer\"><main><h1>", '<meta name="referrer" content="no-referrer"><main><p dir="ltr">'+htmlBrand+'</p><h1>'],
    [".setTitle(title);", ".setTitle('"+brand+" | '+title);"],
  ],
  'MazarProductionCore.js': [
    ['.setTitle(title)', ".setTitle('"+brand+" | '+title)"],
    [".setTitle('Mazar M&E — Error')", ".setTitle('"+brand+" — Error')"],
  ],
  'Index.html': [
    ['<title>نظارت و ارزیابی شاروالی مزارشریف</title>', '<title>'+htmlBrand+'</title>'],
    ['<div class="brand-text"><strong>نظارت و ارزیابی شاروالی مزارشریف</strong>', '<div class="brand-text"><strong dir="ltr">'+htmlBrand+'</strong>'],
  ],
  'Indexen.html': [
    ['<title>Mazar-e-Sharif Municipality Monitoring and Evaluation</title>', '<title>'+htmlBrand+'</title>'],
    ['<div class="brand-text"><strong>Mazar-e-Sharif Municipality Monitoring and Evaluation</strong>', '<div class="brand-text"><strong>'+htmlBrand+'</strong>'],
  ],
  'Asifa.html': [['download="Unity-Next-Executive.html"', 'download="Mazar-i-Sharif-ME-Workspace.html"']],
  'Asips.html': [['download="Unity-Next-Executive.html"', 'download="Mazar-i-Sharif-ME-Workspace.html"']],
  'Asien.html': [['download="Unity-Next-Executive.html"', 'download="Mazar-i-Sharif-ME-Workspace.html"']],
  'MazarDeskServer.js': [[".setTitle('M&E Desk')", ".setTitle('"+brand+" | M&E Desk')"]],
  'MazarDemographicServer.js': [[".setTitle('Municipal Demographic Intelligence')", ".setTitle('"+brand+" | Municipal Demographic Intelligence')"]],
  'Code.js': [
    ["subject: 'پیگیری امور | آمریت نظارت و ارزیابی'", "subject: '"+brand+" | پیگیری امور | آمریت نظارت و ارزیابی'"],
    ['<title>دسترسی محدود</title>', '<title>'+htmlBrand+' | دسترسی محدود</title>'],
    ['<title>Restricted access</title>', '<title>'+htmlBrand+' | Restricted access</title>'],
  ],
  'OfficeOps.js': [
    ["var subject = 'خلاصۀ پیگیری شاروالی مزارشریف | '", "var subject = '"+brand+" | خلاصۀ پیگیری شاروالی مزارشریف | '"],
    ["var text = ['آمریت نظارت و ارزیابی | شاروالی مزارشریف'", "var text = ['"+brand+"','آمریت نظارت و ارزیابی | شاروالی مزارشریف'"],
    ['<div style="font-size:13px;font-weight:bold;color:#f4d18e;">شاروالی مزارشریف · آمریت نظارت و ارزیابی</div>', '<div style="font-size:13px;font-weight:bold;color:#f4d18e;">شاروالی مزارشریف · آمریت نظارت و ارزیابی</div><div dir="ltr">'+htmlBrand+'</div>'],
    ["mazarSendWhatsApp_('پیگیری معوق '", "mazarSendWhatsApp_('"+brand+"\\nپیگیری معوق '"],
  ],
  'MazarNotifySpatial.js': [
    ["lines.push('📊 گزارش عملیاتی مزار — نظارت و ارزیابی');", "lines.push('"+brand+"','📊 گزارش عملیاتی مزار — نظارت و ارزیابی');"],
  ],
  'AsiV136.js': [
    ['You are MAZAR ASI M&E assistant.', 'You are the '+brand+' assistant.'],
    ["const text='شکایت جدید شهروند\\n'", "const text='"+brand+"\\nشکایت جدید شهروند\\n'"],
  ],
});

function replaceExact(text, from, to, name) {
  const count = text.split(from).length-1;
  // A replacement may contain the old source as a substring: use a distinct
  // marker or a strict reverse check to distinguish already-patched files.
  if (text.split(to).length === 2 && (count === 0 || to.includes(from)&&count===1)) return text;
  if (count !== 1 || text.includes(to)) throw new Error('Missing or ambiguous branding anchor: '+name);
  return text.replace(from,()=>to);
}

export function patchBranding(sources) {
  const result = {...sources};
  for (const [name, pairs] of Object.entries(edits)) {
    if (typeof sources[name] !== 'string') throw new Error('Missing source: '+name);
    for (const [from,to] of pairs) result[name]=replaceExact(result[name],from,to,name);
    if (name.endsWith('.js')) new vm.Script(result[name],{filename:name});
  }
  return result;
}

export function applyToExport(directory) {
  const root=fs.realpathSync(directory);
  const config=JSON.parse(fs.readFileSync(path.join(root,'.clasp.json'),'utf8').replace(/^\uFEFF/,''));
  if(config.scriptId!==scriptId || (config.rootDir||'.')!=='.') throw new Error('Wrong Apps Script project or root');
  const source=Object.fromEntries(Object.keys(edits).map(name=>{
    const file=path.join(root,name);
    if (!fs.lstatSync(file).isFile() || fs.lstatSync(file).isSymbolicLink()) throw new Error('Unsafe file '+name);
    return [name,fs.readFileSync(file,'utf8')];
  }));
  // All anchors and JavaScript syntax checked before any file changes.
  const output=patchBranding(source);
  const changed=Object.keys(output).filter(name=>output[name]!==source[name]);
  for(const name of changed) fs.writeFileSync(path.join(root,name),output[name]);
  console.log('Branding-only overlay: '+changed.length+' changed files; no Sheets, deployment or network calls.');
  return changed;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv.length!==3) throw new Error('Specify the isolated V139 CLASP source directory');
  applyToExport(process.argv[2]);
}
