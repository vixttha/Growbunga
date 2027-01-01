import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {decodeFighter,guessJoints} from '../src/characters/import.ts';
import {Arena,Fighter} from '../src/game/arena.ts';
import {MotionTimeline} from '../src/characters/motion-timeline.ts';
import {selectMotion} from '../src/characters/motion-foundation.ts';
import {selectSignatureMotion} from '../src/characters/signature-sources.ts';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names));
const profiles=[[0,0,0,0,0],[0,9,0,9,9],[9,0,9,0,9],[12,4,8,12,4],[12,12,12,12,12]];
const context=g=>({wave:g.wave,session:g.session.kind,mode:g.mode,combatCt:g.combatCt,playerReady:g.playerReady,emoteAllowed:true,signatureContext:false,motionProfile:'frank',presentationAllowed:true,practiceTarget:g.enemies[0]?.id,combo:g.combos.snapshot(g.combatCt,g.player.kills)});
function posed(f,s){const before=JSON.stringify(f);c.poseMotion(f,s);c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before);const box=new T.Box3().setFromObject(c.root,true);assert.ok([...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));assert.ok(box.min.y>=-.0091,JSON.stringify({id:s.id,overlay:s.overlay?.id,levels:f.levels,phase:s.phase,floor:box.min.y}));return box;}
function fixture(levels,targetFacing=0){const t=new MotionTimeline(),events=[],g=new Arena('Survival',0,e=>{events.push(e);t.observeImpact(e);},{kind:'practice',drill:'duel'}),f=g.player,v=new Fighter(20,0,0,1.2,10000);f.x=f.z=0;f.facing=0;f.levels=[...levels];v.levels=[...levels];v.facing=targetFacing;v.wait=99999;g.enemies=[v];const tick=()=>{g.stepFixed(0,0,0,[]);t.update(g.visualFighters,1/60,undefined,context(g));return {a:t.selection(f),b:t.selection(v)};};for(let i=0;i<60;i++)tick();return {g,t,events,f,v,tick};}
for(const [part,stomp,recoil,attack] of [[0,false,'H01','A01'],[1,false,'H02','A02'],[2,false,'H03','A03'],[3,false,'H04','A04'],[4,false,'H05','A05'],[2,true,'H06','A06'],[3,true,'H07','A07']])test(recoil+' hit and '+attack+' real accepted Arena presentation',()=>{
 for(const levels of profiles){const {g,f,v,tick,events}=fixture(levels);if(part===2||part===3)f.levels[part]=stomp?Math.max(4,f.levels[part]):Math.min(3,f.levels[part]);assert.ok(g.queueAttack(part,0));let ac=0,hc=0,seenImpact=false,released=false;
 for(let i=0;i<100;i++){const s=tick();if(s.a?.id===attack){posed(f,s.a);ac++;seenImpact||=f.attacks.some(x=>x.landed);}if(s.b?.id===recoil){posed(v,s.b);hc++;}if(s.b?.id==='H12'){posed(v,s.b);released=true;assert.equal(v.stun,0);}}
 assert.ok(ac>=5&&hc>=3&&seenImpact,JSON.stringify({recoil,levels,ac,hc,seenImpact}));assert.equal(events.length,1);assert.equal(events[0].stomp,stomp);assert.equal(g.faulted,false);assert.ok(released,'stun release missing');
 }
});
for(const [facing,role] of [[Math.PI,'H08'],[0,'H09'],[Math.PI/2,'H10'],[-Math.PI/2,'H11']])test(role+' actual direction-specific overlay across growth',()=>{
 for(const levels of profiles){const {g,v,tick}=fixture(levels,facing);assert.ok(g.queueAttack(0,0));let samples=0;for(let i=0;i<70;i++){const s=tick().b;if(s?.overlay?.id===role){posed(v,s);samples++;}}assert.ok(samples>=3,role);}
});
test('H13 real low health guard, actual attack override and recovery',()=>{for(const levels of profiles){const {g,f,tick}=fixture(levels);f.hp=f.maxHP*.25;for(let i=0;i<20;i++)tick();assert.equal(tick().a.id,'H13');const hp=f.hp;posed(f,tick().a);assert.equal(f.hp,hp);assert.ok(g.queueAttack(0,0));assert.equal(tick().a.id,'A01');f.hp=f.maxHP;for(let i=0;i<75;i++)tick();assert.notEqual(tick().a.id,'H13');}});
for(const [first,second,role] of [[1,0,'M16'],[0,1,'M17']])test(role+' actual guard switch and stable floor',()=>{for(const levels of profiles){const {g,f,v,tick}=fixture(levels);v.x=v.z=10;const run=part=>{assert.ok(g.queueAttack(part,0));let n=0;for(let i=0;i<70;i++){const s=tick().a;if(s?.id===role){posed(f,s);n++;}}return n;};assert.equal(run(first),0);assert.ok(run(second)>0);}});
test('S01 actual spawn and S02 ready hold are stable and not fabricated',()=>{for(const levels of profiles){const t=new MotionTimeline(),g=new Arena('Survival',0),f=g.player;f.levels=[...levels];t.update(g.visualFighters,0,undefined,context(g));const sel=t.selection(f);assert.ok(sel);assert.equal(sel.id,'S01');posed(f,sel);for(let i=0;i<60;i++){g.stepFixed(0,0,0,[]);t.update(g.visualFighters,1/60,undefined,context(g));}const a=selectSignatureMotion(selectMotion({facing:f.facing,walk:f.walk,moving:f.moving,time:0,ready:true,lobby:false,attacks:f.attacks,death:f.death}),'frank',false),b={id:'S02',phase:1};assert.equal(a.id,'S02');posed(f,a);const first=c.root.getObjectByName('LeftHand').getWorldPosition(new T.Vector3());posed(f,b);assert.ok(first.distanceTo(c.root.getObjectByName('LeftHand').getWorldPosition(new T.Vector3()))<1e-8);}});
test.after(()=>{c.dispose();asset.dispose();});
