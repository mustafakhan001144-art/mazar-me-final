import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';

const root = fileURLToPath(new URL('../',import.meta.url));
const read = path => readFileSync(path,'utf8');

function replaceOnce(source, pattern, replacement, name) {
  const regexp = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g');
  assert.equal([...source.matchAll(regexp)].length,1,'Unexpected production source at ' + name);
  return source.replace(regexp,replacement);
}

export function patchCore(source) {
  const route = /    if \(params\.staffLogin === '1' \|\| \(params\.state && \(params\.code \|\| params\.error\)\)\) return mzStaffOAuthPage_\(params\);/;
  assert(source.includes('if (verifiedEmail) mzStaffOAuthCheckRole_(user);'),'Production staff role check is missing');
  return replaceOnce(source,route, "    const staffPage = mzStaffRoute_(params);\n    if (staffPage) return staffPage;",'doGet');
}

export function patchCanonical(source, center) {
  const context = /function ucContext_\(keys\) \{([\s\S]*?)\n\}/;
  const session = /const email = cleanEmail_\(Session\.getActiveUser\(\)\.getEmail\(\)(?: \|\| '')?\);/;
  const actor = /const user = actor_\(loaded\.db, email, config\.domain\);/;
  const updatedCenter = replaceOnce(center,context,(_match,body) => {
    const identity = replaceOnce(body,session,'const email = mzStaffIdentityEmail_();','ucContext_ identity');
    return 'function ucContext_(keys) {' + replaceOnce(identity,actor,
      'const user = actor_(loaded.db, email, config.domain);\n  if (mzVerifiedStaffEmail_) mzStaffOAuthCheckRole_(user);',
      'ucContext_ role check') + '\n}';
  },'ucContext_');
  const execute = /function execute_\(config, input\) \{\n  const email = cleanEmail_\(Session\.getActiveUser\(\)\.getEmail\(\)\);/;
  const updatedCode = replaceOnce(source,execute, match => match.replace(
    '  const email = cleanEmail_(Session.getActiveUser().getEmail());',
    "  check_(!mzVerifiedStaffEmail_ || input?.action === 'save', 'access', 'Staff record action is not allowed.');\n" +
    '  const email = mzStaffIdentityEmail_();'),'execute_');
  return {code:updatedCode,center:updatedCenter};
}

export function patchClient(file, source) {
  const task = file === 'TaskCenter.html';
  const center = file === 'UnifiedCenter.html';
  if (task || center) {
    const name = task ? 'rpc' : 'call';
    const wrapper = new RegExp('function ' + name + '\\(\\s*([\\w$]+)\\s*,\\s*\\.\\.\\.([\\w$]+)\\s*\\)\\s*\\{\\s*return\\b');
    source = replaceOnce(source,wrapper,(match,method,args) => match.replace(/\breturn$/,
      'if (window.MZStaffSession) return window.MZStaffSession.call(' + method + ',' + args + ');\n  return'),file + ' main RPC');
  } else {
    const wrapper = /const call\s*=\s*\(\s*([\w$]+)\s*,\s*\.\.\.([\w$]+)\s*\)\s*=>\s*new Promise/;
    source = replaceOnce(source,wrapper,(match,method,args) => match.replace(/new Promise$/,
      'window.MZStaffSession ? window.MZStaffSession.call(' + method + ',' + args + ') : new Promise'),file + ' main RPC');
  }
  if (!task) {
    // The embedded StaffWorkflow is scoped inside an IIFE and its wrapper
    // variable may have been renamed by the HTML minifier.
    const shared = /const [\w$]+\s*=\s*\(\s*([\w$]+)\s*,\s*([\w$]+)\s*\)\s*=>\s*new Promise(?=\(\s*\(\s*[\w$]+\s*,\s*[\w$]+\s*\)\s*=>\s*\{\s*if\s*\(!\s*\(?\s*window\.google\s*&&\s*google\.script\s*&&\s*google\.script\.run)/;
    source = replaceOnce(source,shared,(match,method,arg) => match.replace(/new Promise$/,
      'window.MZStaffSession ? window.MZStaffSession.call(' + method + ',' + arg + ' === undefined ? [] : [' + arg + ']) : new Promise'),
      file + ' embedded RPC');
  }
  const location = /(?:window\.google\?\.script\?\.url\?\.getLocation|google\.script\.url\.getLocation)\s*\(/g;
  assert.equal([...source.matchAll(location)].length,center ? 2 : 1,file + ' routes differ');
  return source.replace(location,() =>
    '(callback => window.MZStaffSession ? window.MZStaffSession.location(callback) : window.google?.script?.url?.getLocation(callback))(');
}

function useServerFile(name) {
  const matches = [name + '.gs',name + '.js'].filter(existsSync);
  assert.equal(matches.length,1,'Expected one production ' + name);
  return matches[0];
}

function verifyScripts(source) {
  for (const [,attributes,script] of source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (attributes.includes('application/json')) JSON.parse(script);
    else new Script(script);
  }
}

function replaceInstalledAuth(auth) {
  const source = read(auth).replace(/\r\n/g,'\n').trimEnd() + '\n';
  const hash = createHash('sha1').update('blob ' + Buffer.byteLength(source) + '\0').update(source).digest('hex');
  const reviewed = [
    '52e87821615f3f683046d1ad4f5696a4771a69b2',
    '8e735bd9efdaf405c7cce59d40c16365444bff10',
    '0590608c46c0d2e6f93b5b8f4b1f567a34bdefc3'
  ];
  assert(reviewed.includes(hash), 'The live staff module differs from the reviewed baseline (' + hash + ').');
  assert.equal(read('StaffSession.html'), read(resolve(root,'StaffSession.html')),
    'The live staff session page differs from the reviewed source.');
  const core = read(useServerFile('MazarProductionCore'));
  assert(core.includes('const staffPage = mzStaffRoute_(params);'), 'The verified staff route is missing.');
  const updated = read(resolve(root,'server/StaffGoogleSignIn.gs'));
  new Script(updated);
  writeFileSync(auth, updated);
  console.log('Verified the live staff baseline and replaced only the staff sign-in module.');
}

function main() {
  const manifest = JSON.parse(read('appsscript.json'));
  assert.equal(manifest.webapp?.executeAs,'USER_DEPLOYING');
  assert.equal(manifest.webapp?.access,'ANYONE');
  const auth = useServerFile('StaffGoogleSignIn');
  if (process.argv[2] === '--auth-only') {
    replaceInstalledAuth(auth);
    return;
  }
  assert(read(auth).includes('const configuredClientId') && read(auth).includes('const calls = {'),
    'Expected the V114 staff pilot source');
  const hub = read(useServerFile('WorkflowHubServer')).match(/function workflowHubContext_\(\) \{([\s\S]*?)\n\}/);
  assert(hub?.[1].includes('mzRequireStaff_()') && !hub[1].includes('catch'),'Workflow Hub must stop on denied access');
  assert(!existsSync('StaffSession.html'),'Staff session adapter is already installed');
  const core = useServerFile('MazarProductionCore');
  const canonical = useServerFile('Code');
  const center = useServerFile('UnifiedCenterServer');
  const updated = patchCanonical(read(canonical),read(center));
  const server = {
    [core]:patchCore(read(core)),
    [canonical]:updated.code,
    [center]:updated.center,
    [auth]:read(resolve(root,'server/StaffGoogleSignIn.gs'))
  };
  const html = {'StaffSession.html':read(resolve(root,'StaffSession.html'))};
  for (const file of ['UnifiedCenter.html','TaskCenter.html','Workflow.html']) html[file] = patchClient(file,read(file));
  for (const code of Object.values(server)) new Script(code);
  for (const page of Object.values(html)) verifyScripts(page);
  for (const [file,contents] of Object.entries({...server,...html})) writeFileSync(file,contents);
  console.log('Verified staff sign-in overlay. The manifest and unrelated project files were preserved.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
