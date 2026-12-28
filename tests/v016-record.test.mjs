import test from 'node:test'
import assert from 'node:assert/strict'
import { parseRecord,parseLegacyRecord,RecordStore } from '../src/game/record.ts'
test('BT16-03 reject malformed, noncanonical, nonfinite and incompatible record values',()=>{
 for(const s of ['Infinity','NaN','-1','181','0180','180.0',' 180','1e8','9007199254740992','9'.repeat(65)]) assert.equal(parseRecord(s),null,s)
 for(const s of ['0','180','201','600','621'])assert.equal(parseRecord(s),Number(s))
 for(const s of ['Infinity','NaN','1.81','1e3','-1',' 1.8'])assert.equal(parseLegacyRecord(s),null,s)
 for(const [s,cm] of [['0',0],['1.8',180],['2.01',201],['6.21',621]])assert.equal(parseLegacyRecord(s),cm)
})
test('P16-06 records survive denied storage and accept only increasing legitimate live survival scores',()=>{
 const values=new Map([['growbunga-record','2.01'],['growbunga-record-v2','180']]);let count=0
 const store=new RecordStore(()=>({getItem:k=>values.get(k)??null,setItem:(k,v)=>{count++;values.set(k,v)}}))
 assert.equal(store.best,201);assert.equal(store.commit(2,'practice','Survival'),false);assert.equal(store.commit(2,'live','Height Race'),false);assert.equal(store.commit(2,'live','Survival'),true);assert.equal(store.best,222);assert.equal(count,1);assert.equal(store.commit(1,'live','Survival'),false);assert.equal(count,1)
 const denied=new RecordStore(()=>{throw Error('blocked')});assert.equal(denied.best,0);assert.equal(denied.commit(1,'live','Survival'),true);assert.equal(denied.best,201);assert.equal(denied.sessionOnly,true)
})
