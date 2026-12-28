// README v0.3.0 verification only. Does not change game code, run network or publish.
import assert from 'node:assert/strict'
import { readFileSync, openSync, fstatSync, closeSync, statSync } from 'node:fs'
import { dirname, resolve, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const docs = ['README.md','docs/player-guide.md','docs/developer-guide.md','docs/readme-v0.3.0-review.md','docs/readme-v0.3.0-techniques.md','docs/readme-technique-review.md']
const read = p => readFileSync(resolve(root,p),'utf8')
const hashes = {
  "fighter-v0.1.5-bun-diesel.webp": "df64042c523e4a8ce9dd4ae8a33d0888c96aa8d80f51e226aa11970a51fdb624",
  "fighter-v0.1.5-fizz-kid.webp": "841f7f3f1495b19c9a162c8f9d097e375b34e003be908e3635aae58f4ef14d84",
  "fighter-v0.1.5-frank.webp": "d229457fa0eba71dcf2e5dd4bf0fb3b0dd732cdb9407f07ce8794d24b7f83c45",
  "gameplay-v0.1.5-desktop.webp": "75e2bc8d7bd8c81e00a8b1cbc012943062de22052b946371b4ac278afbe66c20",
  "gameplay-v0.1.5-growth.webp": "50b04b03805b908a7ad9769493aa0a505ffe76bb0951efe70cecc7b5afe6510e",
  "gameplay-v0.1.5-touch.webp": "d37d4db6cb24c01d564b92e52730e70bae5c8d6fa871da3ecbc5f9ee1be75d14",
  "fighter-lineup-v0.1.5.webp": "d74c6625cb36a026f653c7d421909fb53ce20a40bc97cc488686aef356b71de3",
  "growth-comparison-v0.1.5.webp": "33daa7d15beabfb194ae03636d5eac1233fe8661fec6758f666addbe56ce794a"
}
const sha256 = b => createHash('sha256').update(b).digest('hex')
function noFences(md) {
 const text=md.replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1[^\n]*$/gm,'\n')
 // Ignore comments for link/heading analysis, not for HTML sanitization.
 // Keep a separator so removed content cannot join unrelated delimiters.
 const parts=[]; let start=0
 while(start<text.length){
  const open=text.indexOf('<!--',start)
  if(open===-1){parts.push(text.slice(start));break}
  parts.push(text.slice(start,open),'\n')
  const close=text.indexOf('-->',open+4)
  if(close===-1) break
  start=close+3
 }
 return parts.join('')
}
const slug = s => s.toLowerCase().replace(/[`*_~]/g,'').replace(/[^\p{L}\p{N}\s-]/gu,'').trim().replace(/\s/g,'-')
function anchors(md) {
 const out=new Set(),counts=new Map()
 for(const m of noFences(md).matchAll(/^ {0,3}#{1,6}\s+(.+?)\s*#*\s*$/gm)){
  const k=slug(m[1]),n=counts.get(k)||0;counts.set(k,n+1);out.add(n?k+'-'+n:k)
 }
 return out
}
function ids(s) { return [...s.matchAll(/^\| `([^`]+)` \|/gm)].map(m=>m[1]) }
function checkIds(before,after) {
 assert.equal(before.length,281);assert.equal(new Set(before).size,281)
 assert.equal(after.length,281);assert.equal(new Set(after).size,281)
 assert.deepEqual([...after].sort(),[...before].sort())
}
function localTarget(source,target) {
 if(/^(https?:|mailto:)/i.test(target)) return null
 assert.ok(!/^[a-z]+:/i.test(target),'unexpected link scheme: '+target)
 const [raw,hash]=target.split('#')
 const full=raw?resolve(root,dirname(source),decodeURIComponent(raw)):resolve(root,source)
 const path=relative(root,full)
 assert.ok(path&&!path.startsWith('..'+sep)&&path!=='..'&&!path.startsWith(sep),'link outside repository: '+target)
 if(!hash){
  assert.ok(statSync(full,{throwIfNoEntry:false}),source+': missing '+target)
 }else{
  // Open once and check/read that same descriptor; never stat then reopen a path.
  let fd
  try { fd=openSync(full,'r') } catch(error) {
   if(error.code==='ENOENT'||error.code==='ENOTDIR') assert.fail(source+': missing '+target)
   throw error
  }
  try {
   assert.ok(fstatSync(fd).isFile()&&anchors(readFileSync(fd,'utf8')).has(decodeURIComponent(hash)),source+': missing anchor '+target)
  }finally{closeSync(fd)}
 }
 return path
}
// Negative controls: missing file, heading, duplicate ID, delimiter reconstruction, and directory anchor.
assert.throws(()=>localTarget('README.md','docs/__missing-readme-v030__.md'),/missing/)
assert.throws(()=>localTarget('README.md','docs/player-guide.md#__missing_v030_heading__'),/missing anchor/)
assert.ok(!noFences('A<!<!--x-->--B').includes('<!--'),'comment masking must not reconstruct a delimiter')
assert.throws(()=>localTarget('README.md','docs#invalid'),/missing anchor/)
const oldIds=ids(read('docs/readme-technique-review.md')),newIds=ids(read('docs/readme-v0.3.0-techniques.md'))
assert.throws(()=>checkIds(oldIds,[...newIds.slice(0,-1),newIds[0]]))
checkIds(oldIds,newIds)
let linkCount=0,externalCount=0,docsCount=0
for(const file of docs){
 const text=noFences(read(file));docsCount++
 for(const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
  if(localTarget(file,m[1])!==null) linkCount++;else externalCount++
 }
}
for(const [name,expected] of Object.entries(hashes)){
 const b=readFileSync(resolve(root,'docs/assets',name))
 assert.equal(b.subarray(0,4).toString(),'RIFF')
 assert.equal(b.subarray(8,12).toString(),'WEBP')
 assert.equal(sha256(b),expected,'capture mismatch: '+name)
}
const readme=read('README.md')
assert.ok(readme.includes('README v0.3.0')&&readme.includes('Game v0.1.5 source'))
assert.ok(readme.includes('There is no official standalone download or live game published yet.'))
assert.ok(readme.includes('[Build and play →](docs/player-guide.md#build-your-own-local-copy)'))
assert.equal(JSON.parse(read('package.json')).version,'0.1.5')
for(const label of ['Frank the Tank','Bun Diesel','Fizz Kid','Survival','Boss Fight','Height Race','Provenistem','A.R.C.H.','Veraphify','Code Stack','Lydite','BART','README HQ','Brand Identity']) assert.ok(readme.includes(label),'missing '+label)
const expected='0ed4719f6e190ec6b7fd684fea5794f54ee0d6da1b63b0147562d2ff985394b6'
let build='not checked (run npm run build, then pass --build)'
if(process.argv.includes('--build')){
 assert.equal(sha256(readFileSync(resolve(root,'dist/Growbunga.html'))),expected)
 build='exact verified gameplay baseline'
}
console.log(JSON.stringify({documents:docsCount,localLinks:linkCount,externalLinksNotNetworkChecked:externalCount,techniqueIds:newIds.length,captureHashes:Object.keys(hashes).length,negativeControls:5,build},null,2))
