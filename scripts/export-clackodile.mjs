// Export the original authored built-in geometry as a rigid standalone creator GLB.
// No downloaded assets or external resources. The five pivots match the importer contract.
import * as T from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { createMascot } from '../src/characters/mascot.ts'
import { Fighter } from '../src/game/arena.ts'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export async function exportClackodile() {
  const fighter=new Fighter(0,3,0,0)
  fighter.facing=0
  const model=createMascot(3,true)
  model.pose(fighter,0)
  const root=model.root
  root.name='Clackodile'
  // Silhouette edge meshes are a procedural rendering aid; export actual surfaces.
  const outlines=[]
  root.traverse(o=>{if(o.isMesh&&o.material.side===T.BackSide)outlines.push(o)})
  for(const o of outlines)o.removeFromParent()
  const children=[...root.children]
  const pivots=[
    ['Neck',0,0.924,0,[1,2]],
    ['LeftLeg',0.22,0.604,0,[3,4,5,6]],
    ['LeftArm',0.394,0.954,0,[7,8,9,10]],
    ['RightLeg',-0.22,0.604,0,[11,12,13,14]],
    ['RightArm',-0.394,0.954,0,[15,16,17,18]],
  ]
  for(const [name,x,y,z,parts] of pivots){
    // Existing visible mesh becomes the named joint; no synthetic marker geometry.
    const anchor=children[parts[1]]
    const placement=new T.Matrix4().makeTranslation(x,y,z)
    root.updateMatrixWorld(true)
    const geometry=anchor.geometry.clone().applyMatrix4(placement.clone().invert().multiply(anchor.matrix))
    const pivot=new T.Mesh(geometry,anchor.material)
    pivot.name=name;pivot.position.set(x,y,z);root.add(pivot)
    root.updateMatrixWorld(true)
    for(const i of parts)if(children[i]!==anchor)pivot.attach(children[i])
    anchor.removeFromParent()
  }
  // Use canonical float32 linear colors in the exported material only. V8
  // may differ in the final bit of the sRGB conversion between Node patches;
  // glTF material values are floats. Never mutate the shared game materials.
  const exportMaterials=new Map()
  root.traverse(o=>{
    if(!o.isMesh)return
    if(!exportMaterials.has(o.material)){
      const copy=o.material.clone()
      copy.color.setRGB(Math.fround(copy.color.r),Math.fround(copy.color.g),Math.fround(copy.color.b))
      exportMaterials.set(o.material,copy)
    }
    o.material=exportMaterials.get(o.material)
  })
  root.updateMatrixWorld(true)
  // GLTFExporter uses FileReader for Blob serialization; this Node-only adapter
  // does not alter the game runtime or the browser importer.
  const previous=globalThis.FileReader
  globalThis.FileReader=class {
    readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.({target:this})},e=>this.onerror?.(e))}
    readAsDataURL(blob){blob.arrayBuffer().then(result=>{this.result='data:'+blob.type+';base64,'+Buffer.from(result).toString('base64');this.onloadend?.({target:this})},e=>this.onerror?.(e))}
  }
  try{return await new GLTFExporter().parseAsync(root,{binary:true,onlyVisible:true,trs:true})}
  finally{if(previous===undefined)delete globalThis.FileReader;else globalThis.FileReader=previous}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const filename=process.argv[2]??'Clackodile.glb'
  writeFileSync(filename,Buffer.from(await exportClackodile()))
  console.log(filename)
}
