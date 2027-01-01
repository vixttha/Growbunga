// Planned A06 regression fixture, not part of in-flight A05 source or CI.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {decodeFighter,guessJoints} from '../src/characters/import.ts';
import {motionRoles,motionSources,sampleMotion} from '../src/characters/motion-foundation.ts';
const rows=readFileSync(new URL('../authoring/template/role-registry.csv',import.meta.url),'utf8').split(/\r?\n/).map(x=>x.split(','));
const ids=rows.filter(x=>/^FRK(?:0[1-9]|1[0-9]|2[0-9]|30)$/.test(x[0])).map(x=>x[0]);
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const root=new URL('../',import.meta.url);
test('A06 implements exactly 30 Frank signature roles and preserves all shared roles',()=>{
 const shared=rows.filter(x=>x[1]==='shared'&&(x[2]==='100'||/^M(?:1[6-9]|2[01])$/.test(x[0])||/^H(?:0[89]|1[0-3])$/.test(x[0])||/^S(?:08|09|10|11)$/.test(x[0])||/^U0[1-4]$/.test(x[0])||/^E[23]\d$/.test(x[0]))).map(x=>x[0]);
 assert.deepEqual(Object.keys(motionRoles).sort(),[...shared,...ids].sort());
 const seen=new Set();
 for(const id of ids){
  const r=motionRoles[id];assert.equal(r.method,'authored');assert.ok(Object.hasOwn(motionSources,r.source));
  const samples=[0,.125,.25,.5,.75,.875,1].map(t=>sampleMotion(id,t));
  for(const p of samples)for(const q of Object.values(p))assert.ok(q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<1e-6,id);
  assert.ok(new Set(samples.map(s=>JSON.stringify(s))).size>1,id);
  const trace=JSON.stringify(samples);assert.ok(!seen.has(trace),id);seen.add(trace);
 }
 assert.equal(seen.size,30);
});
test('A06 exact Frank identity and master identity are distinct, independently of display name',async()=>{
 for(const [filename,profile] of [['assets/fighters/frank.glb','frank'],['authoring/template/Growbunga-Master-Rig.glb','shared']]){
  const bytes=readFileSync(new URL(filename,root)),asset=await decodeFighter(Uint8Array.from(bytes).buffer),costume=asset.create(guessJoints(asset.names));
  try{assert.equal(costume.motionProfile,profile);assert.ok(costume.poseMotion);}
  finally{costume.dispose();asset.dispose();}
 }
});
test('A06 renamed imports cannot impersonate Frank, and lease wrapper preserves genuine signed identity',async()=>{
 const {AssetManager}=await import('../src/characters/assets.ts');
 const m=new AssetManager();
 for(const [path,name,profile] of [['authoring/template/Growbunga-Master-Rig.glb','Frank the Tank','shared'],['assets/fighters/frank.glb','Different display name','frank']]){
  const draft=await m.prepare(new File([readFileSync(new URL(path,root))],name+'.glb'));const c=m.commit(draft,guessJoints([...draft.names]),name);draft.release();
  const instance=m.create(c.model);
  try{assert.equal(instance.motionProfile,profile);}
  finally{instance.dispose();m.remove(c.model);}
 }
});
test('A06 contextual signatures preserve exact phase and canonical terminal hold while opting out restores 88-role behavior',async()=>{
 const {selectSignatureMotion}=await import('../src/characters/signature-sources.ts');
 for(const [shared,signature] of [['M01','FRK01'],['S01','FRK02'],['S03','FRK03'],['K05','FRK04']]){
  const s={id:shared,phase:.37};
  assert.deepEqual(selectSignatureMotion(s,'frank',true),{id:signature,phase:.37});
  assert.deepEqual(selectSignatureMotion(s,'frank',false),s);
  assert.deepEqual(selectSignatureMotion(s,'shared',true),s);
 }
 const terminal={id:'S04',phase:1,holdSource:'K05'};
 assert.deepEqual(selectSignatureMotion(terminal,'frank',true),{...terminal,holdSource:'FRK04'});
 assert.deepEqual(selectSignatureMotion(terminal,'shared',true),terminal);
 for(const id of ['M03','A01','K01','K06','H01','E01']){
  const s={id,phase:.5};assert.deepEqual(selectSignatureMotion(s,'frank',true),s);
 }
});
test('A06 shared master rejects direct Frank-only motion before pose mutation',async()=>{
 const {Fighter}=await import('../src/game/arena.ts');
 const path='authoring/template/Growbunga-Master-Rig.glb';
 const asset=await decodeFighter(Uint8Array.from(readFileSync(new URL(path,root))).buffer),costume=asset.create(guessJoints(asset.names));
 try{const f=new Fighter(0,0,0,0);costume.poseMotion(f,{id:'M01',phase:0});const snap=()=>{const q=[];costume.root.traverse(o=>q.push([o.uuid,...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray()]));return q};const before=snap();
  assert.throws(()=>costume.poseMotion(f,{id:'FRK05',phase:.5}),/signature|profile|role/i);
  assert.deepEqual(snap(),before);
  assert.throws(()=>costume.poseMotion(f,{id:'S04',phase:1,holdSource:'FRK04'}),/signature|profile|role/i);
  assert.deepEqual(snap(),before);
 }finally{costume.dispose();asset.dispose();}
});
test('A06 manual signatures require exact Frank profile and no contextual role is selectable as an emote',async()=>{
 const {Fighter}=await import('../src/game/arena.ts');
 const {MotionTimeline}=await import('../src/characters/motion-timeline.ts');
 const f=new Fighter(0,0,0,0),timeline=new MotionTimeline();
 const ctx=(profile,ready=true)=>({wave:1,session:'practice',combatCt:0,playerReady:ready,emoteAllowed:ready,motionProfile:profile,signatureContext:false,combo:{lastCombo:null,lastComboAt:0,lastAbility:null,comboCount:0,chain:''}});
 for(let i=0;i<60;i++)timeline.update([f],1/60,undefined,ctx('shared'));
 for(const id of ids)assert.equal(timeline.requestEmote(f,id,ctx('shared')),false,id);
 for(let i=0;i<60;i++)timeline.update([f],1/60,undefined,ctx('frank'));
 for(const id of ids.filter(id=>/^FRK(?:0[1-4]|1[3-6])$/.test(id)))assert.equal(timeline.requestEmote(f,id,ctx('frank')),false,id);
 for(const id of ids.filter(id=>/^FRK(?:0[5-9]|1[0-2])$/.test(id))){assert.equal(timeline.requestEmote(f,id,ctx('frank',false)),false,id);assert.equal(timeline.requestEmote(f,id,ctx('frank')),true,id);timeline.update([f],1/60,undefined,ctx('frank'));assert.equal(timeline.selection(f).id,id);timeline.cancelEmote(f);for(let i=0;i<30;i++)timeline.update([f],1/60,undefined,ctx('frank'));}
});
test('A06 shared role and authored source bytes remain identical to fully qualified A05',async()=>{
 const {createHash}=await import('node:crypto')
 const originalIds=new Set(rows.filter(x=>x[1]==='shared'&&x[2]==='100').map(x=>x[0]))
 const sharedRoles=Object.fromEntries(Object.entries(motionRoles).filter(([id])=>originalIds.has(id)))
 const originalSources=new Set(Object.values(sharedRoles).map(r=>r.source))
 const sharedSources=Object.fromEntries(Object.entries(motionSources).filter(([id])=>originalSources.has(id)))
 assert.equal(Object.keys(sharedRoles).length,88);assert.equal(Object.keys(sharedSources).length,64)
 assert.equal(createHash('sha256').update(JSON.stringify({roles:sharedRoles,sources:sharedSources})).digest('hex'),'59ecc4bb672a0d5e5de4d0a3feaf5d4d982e5775220c00c2e9af77b47255be7e')
})
test('A06 exact fighter profile controls intro, idle, victory and knockout including terminal hold, not the model number',async()=>{
 const {Fighter}=await import('../src/game/arena.ts'),{MotionTimeline}=await import('../src/characters/motion-timeline.ts')
 const a=new Fighter(0,0,0,0),b=new Fighter(1,0,0,0),timeline=new MotionTimeline()
 const context={wave:1,session:'live',combatCt:0,playerReady:true,emoteAllowed:true,signatureContext:true,profileFor:f=>f===a?'frank':'shared',combo:{lastCombo:null,lastComboAt:0,lastAbility:null,comboCount:0,chain:''}}
 timeline.update([a,b],0,undefined,context);assert.equal(timeline.selection(a).id,'FRK02');assert.equal(timeline.selection(b).id,'S01')
 for(let i=0;i<30;i++)timeline.update([a,b],1/60,undefined,context)
 assert.equal(timeline.selection(a).id,'FRK01');assert.equal(timeline.selection(b).id,'M01')
 timeline.update([a,b],1/60,a,context);assert.equal(timeline.selection(a).id,'FRK03')
 a.hp=0;a.death={part:4,stomp:false,age:.2,duration:.6,angle:0,startX:0,startZ:0}
 timeline.update([a,b],1/60,undefined,context);assert.equal(timeline.selection(a).id,'FRK04')
 a.death.age=.6;timeline.update([a,b],1/60,undefined,context);assert.equal(timeline.selection(a).id,'S04');assert.equal(timeline.selection(a).holdSource,'FRK04')
})
test('A06 signature presentation and manual emotes cannot alter actual Arena simulation',async()=>{
 const {Arena}=await import('../src/game/arena.ts'),{MotionTimeline}=await import('../src/characters/motion-timeline.ts')
 const a=new Arena('Survival',0,()=>{},{kind:'practice',drill:'duel'}),b=new Arena('Survival',0,()=>{},{kind:'practice',drill:'duel'}),ta=new MotionTimeline(),tb=new MotionTimeline()
 const ctx=(g,enabled)=>({wave:g.wave,session:g.session.kind,combatCt:g.combatCt,practiceTarget:g.enemies[0]?.id,playerReady:g.playerReady,emoteAllowed:g.playerReady,signatureContext:enabled,profileFor:f=>f===g.player?'frank':'shared',combo:g.combos.snapshot(g.combatCt,g.player.kills)})
 const tick=(g,t,enabled)=>{g.stepFixed(0,0,0,[]);t.update(g.visualFighters,1/60,undefined,ctx(g,enabled))}
 const snap=g=>({player:g.player,enemies:g.enemies,corpses:g.corpses,time:g.time,combatTick:g.combatTick,wave:g.wave,result:g.result,combos:g.combos.snapshot(g.combatCt,g.player.kills)})
 for(let i=0;i<60;i++){tick(a,ta,true);tick(b,tb,false)}
 for(const id of ids.filter(id=>/^FRK(?:0[5-9]|1[0-2])$/.test(id))){assert.ok(ta.requestEmote(a.player,id,ctx(a,true)),id);for(let i=0;i<180;i++){tick(a,ta,true);tick(b,tb,false);assert.deepEqual(snap(a),snap(b),id)}}
 assert.ok(ta.requestEmote(a.player,'FRK05',ctx(a,true)));tick(a,ta,true);tick(b,tb,false);assert.ok(a.queueAttack(0,0));assert.ok(b.queueAttack(0,0));tick(a,ta,true);tick(b,tb,false);assert.equal(ta.selection(a.player).id,'A01');assert.deepEqual(snap(a),snap(b))
})
test('A06 actual Frank knockout pose reaches the same stable terminal pose and never advances authoritative death time',async()=>{
 const {Fighter}=await import('../src/game/arena.ts')
 const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0)
 const pose=()=>{const v=[];c.root.traverse(o=>v.push(...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray()));assert.ok(v.every(Number.isFinite));return v}
 try{f.hp=0;f.death={part:4,stomp:false,age:0,duration:.6,angle:0,startX:0,startZ:0}
 const frames=[]
 for(const phase of [0,.25,.5,.75,1]){f.death.age=phase*.6;const before=JSON.stringify(f);c.poseMotion(f,{id:'FRK04',phase});assert.equal(JSON.stringify(f),before);frames.push(pose())}
 assert.ok(new Set(frames.map(JSON.stringify)).size>1)
 const before=JSON.stringify(f);c.poseMotion(f,{id:'S04',phase:1,holdSource:'FRK04'});assert.deepEqual(pose(),frames.at(-1));assert.equal(JSON.stringify(f),before)
 for(let i=0;i<4;i++){c.poseMotion(f,{id:'S04',phase:1,holdSource:'FRK04'});assert.deepEqual(pose(),frames.at(-1))}
 }finally{c.dispose();a.dispose()}
})
test('A06 digest-proven identity uses a stable snapshot of the exact bytes, not a caller-mutated buffer',async()=>{
 const bytes=Uint8Array.from(readFileSync('assets/fighters/frank.glb')),decode=decodeFighter(bytes.buffer);bytes[bytes.length-1]^=1
 const a=await decode,c=a.create(guessJoints(a.names))
 try{assert.equal(c.motionProfile,'frank')}finally{c.dispose();a.dispose()}
 const {canonicalMotionProfile}=await import('../src/characters/canonical-pose.ts')
 assert.equal(await canonicalMotionProfile(bytes.buffer),undefined)
})

test('A13 preserves exact prior 132 role and 104 source payloads and prohibits contextual overlay injection',async()=>{
 const roles=Object.fromEntries(Object.entries(motionRoles).filter(([id])=>!/^FRK(?:1[3-9]|2[0-9]|30)$/.test(id))),used=new Set(Object.values(roles).map(x=>x.source))
 const sources=Object.fromEntries(Object.entries(motionSources).filter(([id])=>used.has(id)))
 assert.equal(Object.keys(roles).length,132);assert.equal(Object.keys(sources).length,104)
 assert.equal(createHash('sha256').update(JSON.stringify({roles,sources})).digest('hex'),'bb45c4199ed6c3db68cdc9beb0eacd528f1680f4178a645bf6344eaa675354a9')
 const {composeMotion}=await import('../src/characters/motion-expansion.ts')
 for(const id of ['FRK13','FRK14','FRK15','FRK16'])assert.deepEqual(composeMotion({id,phase:.5,overlay:{id:'C01',phase:.6}}),composeMotion({id,phase:.5}))
})
