import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Copies that must stay byte-identical until a canonical-copy refactor lands.
// Workflow.html root vs client/ is intentionally excluded: they are known to
// differ and need an owner decision on the canonical copy first.
const pairs=[
  ['UnifiedCenter.html','client/UnifiedCenter.html'],
  ['OfficeOps.gs','server/OfficeOps.gs'],
  ['Cipher.gs','server/Cipher.gs'],
];
for(const [a,b] of pairs){
  test(`${a} and ${b} remain identical`,()=>{
    const left=readFileSync(new URL('../'+a,import.meta.url));
    const right=readFileSync(new URL('../'+b,import.meta.url));
    assert.ok(left.equals(right),`${a} drifted from ${b}; update both copies or remove one`);
  });
}
