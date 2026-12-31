import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
// M01 was itself repaired in batch 03. Use the immutable approved batch 02
// measured rest reference, rather than allowing a changing animation to
// silently redefine the denominator for every previously approved role.
const fixtureBytes=readFileSync(new URL('./fixtures/batch03-frozen-strain-reference.json',import.meta.url));
assert.equal(createHash('sha256').update(fixtureBytes).digest('hex'),'312493d12c9eedecabb35accb45e0312c1e7f3d43223330cfdf9c6d741e8122f');
const fixture=JSON.parse(fixtureBytes);
assert.equal(fixture.source,'0ce43c3ffcff7b719f6d8618ab173a948a014dbf');
assert.equal(fixture.role,'M01');
assert.equal(fixture.phase,0);
assert.equal(fixture.modelSha256,'6e0726501a1a994b3bb629cfb0278bb8e8f1e1ef5fa1bad64bc1da26b606968b');
assert.equal(fixture.refs.length,8);
assert.equal(createHash('sha256').update(readFileSync('assets/fighters/frank.glb')).digest('hex'),fixture.modelSha256);
export function applyFrozenStrainReference(root,levels){
  const ref=fixture.refs.find(x=>JSON.stringify(x.levels)===JSON.stringify(levels));
  assert.ok(ref,'Unknown frozen growth profile');
  const nodes=[];
  const walk=(o,path)=>{nodes.push({o,path});o.children.forEach((ch,i)=>walk(ch,[...path,i]));};
  walk(root,[]);
  assert.equal(nodes.length,ref.nodes.length);
  nodes.forEach(({o,path},i)=>{
    const v=ref.nodes[i];
    assert.deepEqual({name:o.name,type:o.type,path},{name:v.name,type:v.type,path:v.path});
    o.position.fromArray(v.p);o.quaternion.fromArray(v.q);o.scale.fromArray(v.s);
  });
  root.updateMatrixWorld(true);
}
