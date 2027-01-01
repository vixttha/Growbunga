// Exact image evidence set for the fixed-camera artist witness. This is not a
// model admission or runtime authority. Keep the stage count equal to the
// implemented Frank signature registry; tests bind it to actual source IDs.
import assert from 'node:assert/strict'
import {artistSignatureCount} from './artist-sample-plan.mjs'
export {artistSignatureCount}
const orientations=['front','side','back']
const ids=(prefix,start,count)=>Array.from({length:count},(_,i)=>prefix+String(start+i).padStart(2,'0'))
const always=['M01','M02','M02-P25','M02-P75','M09','M09-P25','M09-P75','M18','M18-P25','M18-P75','M19','M19-P25','M19-P75','M20','M20-P25','M20-P75','M21','M21-P25','M21-P75','M03','M03-P25','M03-P75','M04','M04-P25','M04-P75','M05','M05-P25','M05-P75','M06','M06-P25','M06-P75','M07','M07-P25','M07-P75','M08','M08-P25','M08-P75','M10','M10-P25','M10-P75','M11','M11-P25','M11-P75','M12','M12-P25','M12-P75','M13','M13-P25','M13-P75','E08-P35','E08-P75','E11-P18','E11-P36','E11-P53','E11-P72','E15-P20','E15-P32','E15-P46','E15-P58','E15-P72','E23-P19','E23-P28','E23-P37','E23-P46','E23-P55','E23-P64','E23-P73','E27-P22','E27-P25','E27-P35','E27-P65','E27-P72','E27-P76','E32-P20','E32-P31','E32-P42','E32-P52','E32-P61','E32-P71','E32-P80','E29-P29','E29-P51','E29-P73','A01','S03']
const shared=[...ids('M',16,6).filter(id=>id!=='M18'&&id!=='M19'&&id!=='M20'&&id!=='M21'),...ids('H',8,6),...ids('H01+H',8,4),...ids('S',8,4),'M01+S10',...ids('U',1,4),...ids('M01+U',1,4),...ids('E',1,36)]
export function expectedArtistImageKeys(name,signatureCount=artistSignatureCount){
 if(name!=='Frank'&&!/^GB-T0[1-6]$/.test(name))throw Error('Unknown artist asset')
 if(!Number.isInteger(signatureCount)||signatureCount<1||signatureCount>30)throw Error('Invalid Frank signature count')
 const frank=name==='Frank'
 return [...always.flatMap(id=>orientations.map(view=>id+'-'+view)),...shared.flatMap(id=>(frank?orientations:['front']).map(view=>id+'-'+view)),...(frank?ids('FRK',1,signatureCount).flatMap(id=>orientations.map(view=>id+'-'+view)):[]),...(frank&&signatureCount>=2?['FRK02-P25','FRK02-P75'].flatMap(id=>orientations.map(view=>id+'-'+view)):[]),...(frank&&signatureCount>=22?['FRK22-P14','FRK22-P18','FRK22-P39','FRK22-P58','FRK22-P80'].flatMap(id=>orientations.map(view=>id+'-'+view)):[]),...(frank&&signatureCount>=27?['FRK27-P10','FRK27-P15','FRK27-P31','FRK27-P43','FRK27-P69','FRK27-P86'].flatMap(id=>orientations.map(view=>id+'-'+view)):[])]
}
export function verifyArtistImageKeys(name,keys,signatureCount=artistSignatureCount){
 const expected=expectedArtistImageKeys(name,signatureCount)
 assert.ok(Array.isArray(keys),'Artist image keys must be an array')
 assert.equal(new Set(keys).size,keys.length,'Duplicate artist image identity')
 assert.deepEqual([...keys].sort(),expected.sort(),'Missing or unexpected artist image identity')
 return expected.length
}
export function decodeArtistPng(url){
 assert.equal(typeof url,'string')
 assert.match(url,/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/)
 const bytes=Buffer.from(url.slice('data:image/png;base64,'.length),'base64')
 assert.ok(bytes.length>33,'Truncated artist PNG')
 assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
 assert.equal(bytes.subarray(12,16).toString('ascii'),'IHDR')
 assert.equal(bytes.readUInt32BE(16),256);assert.equal(bytes.readUInt32BE(20),256)
 return bytes
}

// The complete rendered row identities are independent of PNG retention:
// these four prior witnesses have always been rendered but not saved.
const unretained=['A02','A05','B03','K06']
const rowKey=(id,phase,grown,orient)=>JSON.stringify([id,phase,grown,orient])
export function expectedArtistRowKeys(name,signatureCount=artistSignatureCount){
 const poses=new Set(expectedArtistImageKeys(name,signatureCount).map(key=>key.replace(/-(front|side|back)$/,'')))
 for(const key of unretained)poses.add(key)
 return [...poses].flatMap(key=>{
  const match=key.match(/-P(\d+)$/),id=match?key.slice(0,match.index):key
  const phase=match?Number(match[1])/100:id==='M01'?0:id==='K06'?1:.5
  return [false,true].flatMap(grown=>orientations.map(orient=>rowKey(id,phase,grown,orient)))
 })
}
export function verifyArtistRows(name,rows,signatureCount=artistSignatureCount){
 assert.ok(Array.isArray(rows),'Artist rows must be an array')
 const actual=rows.map(({id,phase,grown,orient})=>rowKey(id,phase,grown,orient))
 const expected=expectedArtistRowKeys(name,signatureCount)
 assert.equal(new Set(actual).size,actual.length,'Duplicate artist row identity')
 assert.deepEqual(actual.sort(),expected.sort(),'Missing or unexpected artist row identity')
 return actual.length
}
