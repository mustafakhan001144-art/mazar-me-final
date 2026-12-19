import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';

const read = path => readFileSync(path,'utf8');

function replaceOnce(source, pattern, replacement, label) {
  assert.equal([...source.matchAll(pattern)].length,1,'Unexpected Apps Script source at ' + label);
  return source.replace(pattern,replacement);
}

export function patchRecordAttachmentLimit(code) {
  const limit = 'const MZ_RECORD_ATTACHMENT_LIMIT_ = 10 * 1024 * 1024;';
  const upload = /^function fileUpload_\([\s\S]*?^\}/gm;
  const download = /^function fileDownload_\([\s\S]*?^\}/gm;
  if (code.includes(limit)) {
    const usesLimit = (pattern,count) => {
      const [block] = [...code.matchAll(pattern)];
      assert.equal(block?.[0].match(/\bMZ_RECORD_ATTACHMENT_LIMIT_\b/g)?.length,count,'Unexpected deployed attachment size check');
    };
    usesLimit(upload,2);
    usesLimit(download,1);
    return code;
  }
  const changeLimit = (block,times) => {
    assert.equal([...block.matchAll(/\bMAX_FILE_\b/g)].length,times,'Unexpected attachment size check');
    return block.replace(/\bMAX_FILE_\b/g,'MZ_RECORD_ATTACHMENT_LIMIT_')
      .replace(/سه\s*میگابایت|[3۳]\s*(?:مگابایت|MB)/g,'10 MB');
  };
  assert(!code.includes('const MZ_RECORD_ATTACHMENT_LIMIT_'), 'Attachment overlay is already installed');
  code = replaceOnce(code,upload,block =>limit + '\n' + changeLimit(block,2), 'fileUpload_');
  return replaceOnce(code,download,block=>changeLimit(block,1),'fileDownload_');
}

export function patchLegacyLetterhead(source) {
  const assets = /<style data-mz-official-print-lock="1">[\s\S]*?<\/style>\s*<template id="mz-official-print-template">[\s\S]*?<\/template>/g;
  assert(source.includes('function mzOfficialPrintInject_(') && source.includes('const injected = String.raw'),
    'Unexpected legacy print wrapper');
  const template = '$' + "{HtmlService.createHtmlOutputFromFile('OfficialLetterhead').getContent()}";
  if (source.includes(template)) return source;
  return replaceOnce(source,assets,()=>template,'legacy letterhead');
}

function patchOfficeReports(source, reviewed) {
  for (const name of ['mazarTestOpenAiConnection','mazarAnalyzeRecordPdf']) {
    const method = new RegExp('^function ' + name + '\\([\\s\\S]*?^\\}', 'gm');
    const matches = [...reviewed.matchAll(method)];
    assert.equal(matches.length,1,'Expected one reviewed ' + name);
    const replacement = matches[0][0];
    if ([...source.matchAll(method)].length) {
      source = replaceOnce(source,method,()=>replacement,name);
    } else {
      source = replaceOnce(source,/^function mazarStaffLink\(/gm,
        match=>replacement+'\n\n'+match,'OfficeOps entry point');
    }
  }
  return source;
}

function installedServer(name) {
  const files = [name+'.gs',name+'.js'].filter(existsSync);
  assert.equal(files.length,1,'Expected one deployed '+name);
  return files[0];
}

function main() {
  const root = fileURLToPath(new URL('../',import.meta.url));
  const canonical = installedServer('Code');
  const legacyPrint = installedServer('MazarOfficialPrintHeader');
  const office = installedServer('OfficeOps');
  const updates = {
    [canonical]: patchRecordAttachmentLimit(read(canonical)),
    [legacyPrint]: patchLegacyLetterhead(read(legacyPrint)),
    [office]: patchOfficeReports(read(office),read(resolve(root,'OfficeOps.gs')))
  };
  for (const source of Object.values(updates)) new Script(source);
  for (const [file,source] of Object.entries(updates)) writeFileSync(file,source);
  console.log('Verified attachment limits and the shared letterhead in the legacy print routes.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
