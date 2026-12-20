import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

export function inventory(root) {
  const result = new Map();
  for (const file of fs.readdirSync(root).sort()) {
    if (file === '.clasp.json') continue;
    const name = file.replace(/\.gs$/, '.js');
    const full = path.join(root, file);
    assert.ok(!result.has(name) && fs.lstatSync(full).isFile(), `Unexpected source entry: ${file}`);
    const content = fs.readFileSync(full, 'utf8').replaceAll('\r\n', '\n');
    result.set(name, createHash('sha256').update(content).digest('hex'));
  }
  return result;
}

export function equals(a, b) {
  return a.size === b.size && [...a].every(([name, hash]) => b.get(name) === hash);
}

export function compare(found, baseline, candidate) {
  const names = [...new Set([...found.keys(), ...baseline.keys(), ...candidate.keys()])].sort();
  return {
    exactBaseline: equals(found, baseline),
    exactCandidate: equals(found, candidate),
    found: found.size,
    files: names.map(name => {
      const actual = found.get(name) ?? null;
      const base = baseline.get(name) ?? null;
      const final = candidate.get(name) ?? null;
      const status = !actual ? 'MISSING' : actual === final ? 'FINAL_MATCH' : actual === base ? 'BASELINE_MATCH' : 'REVIEW_REQUIRED';
      return {name, status, actual, baseline: base, candidate: final};
    }),
  };
}

export function assertKnown(found, baseline, candidate) {
  assert.ok(equals(found, baseline) || equals(found, candidate), 'Editor is not the complete recovered baseline or final candidate. Review all differences before synchronization.');
}

export function reviewedInventory(lock, expected) {
  assert.equal(lock.schema, 1, 'Invalid review schema');
  assert.equal(lock.status, 'REVIEWED', 'Historical source is not reviewed');
  for (const key of ['project', 'deployment', 'version', 'candidateCommit']) {
    assert.equal(lock[key], expected[key], `Reviewed source does not match ${key}`);
  }
  assert.ok(lock.files && typeof lock.files === 'object' && !Array.isArray(lock.files), 'Missing reviewed source inventory');
  const files = new Map(Object.entries(lock.files));
  assert.ok(files.has('appsscript.json') && files.has('Code.js'), 'Incomplete reviewed source inventory');
  for (const [name, hash] of files) {
    assert.match(name, /^[A-Za-z0-9_.-]+$/);
    assert.ok(!name.endsWith('.gs') && name !== '.clasp.json', 'Noncanonical reviewed source filename');
    assert.match(hash, /^[a-f0-9]{64}$/);
  }
  return files;
}

function main() {
  const [folder,mode,arg,project,deployment,version,reviewHash] = process.argv.slice(2);
  const m = JSON.parse(fs.readFileSync(new URL('../manifest.json', import.meta.url)));
  const found = inventory(folder);
  const candidate = inventory(fileURLToPath(new URL('../recovery/apps-script-editor/', import.meta.url)));
  const baseline = new Map(Object.entries(m.baseline));
  switch (mode) {
    case 'candidate': assert.ok(equals(found, candidate), 'Candidate inventory mismatch'); break;
    case 'unchanged': assert.ok(equals(found, inventory(arg)), 'Source changed during synchronization'); break;
    case 'known': assertKnown(found, baseline, candidate); break;
    case 'report': console.log(JSON.stringify(compare(found, baseline, candidate), null, 2)); break;
    case 'reviewed': {
      const bytes = fs.readFileSync(arg);
      assert.equal(createHash('sha256').update(bytes).digest('hex'), reviewHash.toLowerCase(), 'Reviewed inventory checksum mismatch');
      const lock = JSON.parse(bytes.toString('utf8'));
      const expected = {project, deployment, version: Number(version), candidateCommit: m.source};
      assert.ok(equals(found, reviewedInventory(lock, expected)), 'Deployed source differs from reviewed historical inventory');
      break;
    }
    default: throw new Error('Unknown inventory mode');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
