import {REQUIRED_PARENTS,OPTIONAL_PARENTS} from '../src/characters/master-rig.ts'
import {GLB_LIMITS} from '../src/characters/glb-policy.ts'
import {ASSET_LIMITS} from '../src/characters/assets.ts'
import {readFileSync,writeFileSync} from 'node:fs'
const target=new URL('../authoring/template/rig-schema.json',import.meta.url)
const schema={schema:'growbunga-canonical-rig-v1',requiredParents:REQUIRED_PARENTS,optionalParents:OPTIONAL_PARENTS,gameRoot:{name:'GAME_ROOT',skinJoint:false},coordinateSystem:{blender:{up:'+Z',forward:'-Y'},gltf:{up:'+Y',forward:'+Z'},left:'actor-relative +X'},growthRegions:['LeftUpperArm','RightUpperArm','LeftUpperLeg','RightUpperLeg','Neck'],glbLimits:GLB_LIMITS,resourceLimits:ASSET_LIMITS,roleTargets:{firstShared:88,firstSignature:12,fullShared:120,fullSignature:30},animationTracksInPublicGlb:false}
const value=JSON.stringify(schema,null,2)+'\n'
const args=process.argv.slice(2)
if(args.length===0||args.length===1&&args[0]==='--check'){
 if(readFileSync(target,'utf8')!==value)throw new Error('Creator rig schema drift')
 console.log('Creator rig schema is current.')
}else if(args.length===1&&args[0]==='--write'){
 writeFileSync(target,value)
 console.log('Creator rig schema regenerated from game contract.')
}else throw new Error('Usage: generate-creator-rig-schema.mjs [--check|--write]')
