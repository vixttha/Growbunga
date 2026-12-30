import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { decodeFighter, guessJoints } from '../src/characters/import.ts';
import { Arena, Fighter } from '../src/game/arena.ts';
import { MotionTimeline } from '../src/characters/motion-timeline.ts';
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() { } });
const profiles = [[0, 0, 0, 0, 0], [0, 0, 2, 0, 0], [0, 0, 0, 2, 0], [0, 0, 4, 8, 0], [0, 0, 8, 4, 0], [12, 4, 8, 12, 4], [4, 12, 12, 8, 4], [12, 12, 12, 12, 12]];
async function witness() {
    const asset = await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer), c = asset.create(guessJoints(asset.names)), f = new Fighter(0, 0, 0, 0), v = new T.Vector3();
    f.facing = 0;
    c.poseMotion(f, { id: 'M01', phase: 0 });
    c.root.updateMatrixWorld(true);
    const lists = [[], []];
    c.root.traverse(o => {
        if (!o.isSkinnedMesh)
            return;
        const ix = o.geometry.getAttribute('skinIndex'), wt = o.geometry.getAttribute('skinWeight');
        for (let i = 0; i < ix.count; i++)
            for (let k = 0; k < 2; k++) {
                let w = 0;
                const side = k ? 'Right' : 'Left';
                for (let j = 0; j < 4; j++)
                    if ([side + 'Foot', side + 'Toe'].includes(o.skeleton.bones[ix.getComponent(i, j)]?.name))
                        w += wt.getComponent(i, j);
                if (w > .5)
                    lists[k].push({ o, i, p: o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).clone() });
            }
    });
    const groups = lists.map(a => { const y = Math.min(...a.map(x => x.p.y)), low = a.filter(x => x.p.y <= y + .025), lo = Math.min(...low.map(x => x.p.z)), hi = Math.max(...low.map(x => x.p.z)); assert.ok(hi - lo > .08); return [low.filter(x => x.p.z < lo + (hi - lo) * .25), low.filter(x => x.p.z > hi - (hi - lo) * .25)]; });
    for (const g of groups)
        for (const a of g)
            assert.ok(a.length >= 20, 'missing actual outsole witness');
    const centers = () => groups.map(g => g.map(a => a.reduce((sum, x) => sum.add(x.o.getVertexPosition(x.i, v).applyMatrix4(x.o.matrixWorld)), new T.Vector3()).multiplyScalar(1 / a.length)));
    const pitch = () => centers().map(([heel, toe]) => { const d = toe.clone().sub(heel); return 180 / Math.PI * Math.atan2(d.y, Math.hypot(d.x, d.z)); });
    const sole = () => lists.map(a => Math.min(...a.map(x => x.o.getVertexPosition(x.i, v).applyMatrix4(oMatrix(x)).y)));
    function oMatrix(x) { return x.o.matrixWorld; }
    const pose = (actor, selection) => { const before = JSON.stringify(actor); c.poseMotion(actor, selection); c.root.updateMatrixWorld(true); assert.equal(JSON.stringify(actor), before, 'presentation mutates authority'); };
    const row = (phase, base) => ({ phase, pitch: pitch().map((x, k) => x - base[k]), sole: sole(), centers: centers().map(g => g.map(v => v.toArray())) });
    return { f, pose, pitch, row, dispose() { c.dispose(); asset.dispose(); } };
}

for (const levels of profiles) {
 const w=await witness();
 try {
   w.f.levels=[...levels]; w.f.moving=false; w.pose(w.f,{id:'M01',phase:0});
   const base=w.pitch(),rest=w.row(0,base),rows=[];
   for(let i=0;i<=100;i++){
     const phase=i/100;w.pose(w.f,{id:'FRK22',phase});
     const r=w.row(phase,base);
     rows.push({phase,pitch:r.pitch,sole:r.sole,delta:r.centers.map((g,k)=>g.map((q,j)=>q.map((v,i)=>v-rest.centers[k][j][i])))});
   }
   const beats=[.18,.58].map((at,k)=>{
     const i=k%2,selected=rows.filter(r=>Math.abs(r.phase-at)<.08),p=selected.reduce((a,b)=>Math.min(...a.delta[i].map(q=>q[1]))>Math.min(...b.delta[i].map(q=>q[1]))?a:b);
     return {at,phase:p.phase,swing:i,heel:p.delta[i][0][1],toe:p.delta[i][1][1],support:p.sole[1-i],supportDrift:Math.max(...p.delta[1-i].map(x=>Math.hypot(...x))),swingPitch:p.pitch[i]};
   });
   console.log(JSON.stringify({levels,beats,minFloor:Math.min(...rows.flatMap(x=>x.sole)),bothUnsupported:rows.filter(r=>Math.min(...r.sole)>.012).length,rows}));
 } finally {w.dispose();}
}
