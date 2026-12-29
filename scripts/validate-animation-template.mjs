/** Read-only canonical authoring preflight. This tool never modifies a GLB,
 * launches a network request, or treats declared evidence as actual evidence.
 */
import {readFileSync,openSync,fstatSync,readSync,closeSync,realpathSync,constants} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {validateMasterRig,REQUIRED_PARENTS,OPTIONAL_PARENTS} from '../src/characters/master-rig.ts'
import {GLB_LIMITS} from '../src/characters/glb-policy.ts'
import {ASSET_LIMITS} from '../src/characters/assets.ts'
import {estimateGlb,validateGlb} from '../src/characters/import.ts'
const hash = b => createHash('sha256').update(b).digest('hex')
const registryUrl=new URL('../authoring/template/role-registry.csv',import.meta.url)
const rigUrl=new URL('../authoring/template/rig-schema.json',import.meta.url)
export function checkCreatorContract() {
 const data=readFileSync(registryUrl)
 const registrySha=hash(data)
 if(registrySha!=='49946c34eba5ad17c36e6de42e9ed4b02697303865b8b8b5c4f89e2ae7d3b1b4')throw new Error('Role registry hash mismatch; contract revision required')
 const lines=data.toString('utf8').trimEnd().split(/\r?\n/), header=lines.shift()
 if(header!=='role_id,scope,milestone,working_name,mode,production_method,trigger_or_context')throw new Error('Wrong registry format')
 // The first three columns of this version are unquoted stable ASCII fields.
 // The SHA check binds the remainder, including quoted names/event descriptions.
 const rows=lines.map(line=>line.split(',',3))
 if(rows.length!==240||new Set(rows.map(r=>r[0])).size!==240)throw new Error('Wrong role count or duplicate ID')
 const names=['Frank the Tank','Bun Diesel','Fizz Kid','Clackodile']
 const shared = rows.filter(r=>r[1]==='shared')
 if(shared.length!==120||shared.filter(r=>r[2]==='100').length!==88)throw new Error('Wrong shared role count')
 for(const fighter of names){
  const sig=rows.filter(r=>r[1]===fighter)
  if(sig.length!==30||sig.filter(r=>r[2]==='100').length!==12)throw new Error('Wrong signature role count')
 }
 if(rows.some(r=>!['100','150'].includes(r[2])||!['shared',...names].includes(r[1])))throw new Error('Invalid role scope')
 const schema=JSON.parse(readFileSync(rigUrl,'utf8'))
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 if(!same(schema.requiredParents,REQUIRED_PARENTS)||!same(schema.optionalParents,OPTIONAL_PARENTS)||!same(schema.glbLimits,GLB_LIMITS)||!same(schema.resourceLimits,ASSET_LIMITS)||schema.animationTracksInPublicGlb!==false||schema.gameRoot.skinJoint!==false||schema.gameRoot.name!=='GAME_ROOT'||!same(schema.growthRegions,['LeftUpperArm','RightUpperArm','LeftUpperLeg','RightUpperLeg','Neck'])||!same(schema.coordinateSystem,{blender:{up:'+Z',forward:'-Y'},gltf:{up:'+Y',forward:'+Z'},left:'actor-relative +X'})||!same(schema.roleTargets,{firstShared:88,firstSignature:12,fullShared:120,fullSignature:30}))throw new Error('Creator rig schema disagrees with installed game contract')
 return {registrySha,distinctRoleIds:240,firstRoleCells:400,fullRoleCells:600}
}
export function inspectCreatorGlb(data){
 const bytes=new Uint8Array(data)
 const contract=checkCreatorContract()
 const profile=validateGlb(data)
 const structure=validateMasterRig(data)
 const estimate=estimateGlb(data)
 return {schema:'growbunga-creator-preflight-v0.1.0',assetSha256:hash(bytes),bytes:bytes.byteLength,canonicalStructure:'PASS',publicGlbStructure:'PASS',requiredRoles:structure.required,optionalRoles:structure.optional,skinnedMeshCount:structure.meshCount,skinCount:profile.skins?.length,estimatedResources:estimate,roleContract:contract,visualQualification:'UNQUALIFIED',motionQualification:'UNQUALIFIED',gameReady:false}
}
// Open once, inspect and read the SAME descriptor. The extra byte bounds
// concurrent growth; no path-based check/read window and no unbounded read.
function boundedRead(path,max) {
 const fd=openSync(path,constants.O_RDONLY|(constants.O_NONBLOCK??0))
 try{
  const before=fstatSync(fd)
  if(!before.isFile()||before.size<=0||before.size>max)throw new Error('File size outside permitted profile')
  const b=Buffer.alloc(before.size+1)
  let length=0
  while(length<b.length){
   const n=readSync(fd,b,length,b.length-length,null)
   if(n===0)break
   length+=n
  }
  const after=fstatSync(fd)
  if(length!==before.size||after.size!==before.size||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs)throw new Error('File changed during read')
  return b.subarray(0,length)
 }finally{closeSync(fd)}
}
function checkManifest(path,asset){
 const m=JSON.parse(boundedRead(path,65536).toString('utf8'))
 if(!m||typeof m!=='object'||Array.isArray(m)||m.schema!=='growbunga-creator-template-v0.1.0'||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(m.characterId??'')||m.characterId==='replace-with-unique-character-id'||typeof m.displayName!=='string'||m.displayName.trim().length<1||m.displayName.length>128||m.rigProfile!=='canonical-17-plus-4-v1')throw new Error('Incomplete or invalid creator manifest')
 if(m.runtimeSha256!==asset.assetSha256)throw new Error('Manifest runtime hash mismatch')
 if(m.qualification!=='UNQUALIFIED')throw new Error('Creator manifest cannot declare qualification')
 if(m.capabilities?.sharedRoleTarget!==120||m.capabilities?.signatureRoleTarget!==30)throw new Error('Manifest role target mismatch')
 if(m.sourceSha256!==null&&!/^[a-f0-9]{64}$/.test(m.sourceSha256??''))throw new Error('Invalid source identity')
 return {characterId:m.characterId,manifestRuntimeIdentity:'PASS',sourceIdentity:'UNVERIFIED',capabilityClaims:'UNVERIFIED'}
}
function main(){
 const [file,manifest,...extra]=process.argv.slice(2)
 if(!file||extra.length)throw new Error('Usage: node --experimental-transform-types scripts/validate-animation-template.mjs fighter.glb [manifest.json]')
 const b=boundedRead(file,GLB_LIMITS.fileBytes)
 const asset=inspectCreatorGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
 if(manifest)Object.assign(asset,checkManifest(manifest,asset))
 console.log(JSON.stringify(asset,null,2))
}
if(process.argv[1]&&pathToFileURL(realpathSync(resolve(process.argv[1]))).href===import.meta.url) {
 try{main()}catch(e){console.error(JSON.stringify({canonicalStructure:'FAIL',visualQualification:'UNQUALIFIED',motionQualification:'UNQUALIFIED',gameReady:false,error:String(e?.message??e)}));process.exitCode=1}
}
