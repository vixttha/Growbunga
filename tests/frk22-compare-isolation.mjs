import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const [parent, candidate] = process.argv.slice(2);
assert.ok(parent && candidate, 'Usage: node tests/frk22-compare-isolation.mjs parent.json candidate.json');
const a = JSON.parse(readFileSync(parent)), b = JSON.parse(readFileSync(candidate));
const models = ['Frank', ...Array.from({ length: 6 }, (_, i) => 'GB-T0' + (i + 1))];
assert.deepEqual(Object.keys(a), models);
assert.deepEqual(Object.keys(b), models);
let unchanged = 0, changed = 0, target = 0;
for (const name of models) {
    const p = a[name], q = b[name], keys = Object.keys(p);
    assert.equal(keys.length, name === 'Frank' ? 1475 : 1175);
    assert.deepEqual(Object.keys(q), keys);
    const ids = new Set();
    let modelChanged = 0;
    for (const key of keys) {
        const [id] = JSON.parse(key);
        ids.add(id);
        assert.match(p[key], /^[a-f0-9]{64}$/);
        assert.match(q[key], /^[a-f0-9]{64}$/);
        if (id === 'FRK22') {
            target++;
            if (q[key] !== p[key]) {
                changed++;
                modelChanged++;
            }
        }
        else {
            assert.equal(q[key], p[key], name + ' unchanged pose differs ' + key);
            unchanged++;
        }
    }
    assert.equal(ids.size, name === 'Frank' ? 150 : 120);
    if(name==='Frank')assert.ok(modelChanged >= 4, name + ' insufficient changed target motion samples');else assert.equal(modelChanged,0,name+' must have no exclusive changes');
}
assert.equal(target, 10);
assert.ok(changed >= 4);
assert.equal(unchanged, 8515);
console.log('FRK22 ISOLATION PASS', changed, 'of', target, 'target poses changed,', unchanged, 'non-target pose matrices byte-identical');
