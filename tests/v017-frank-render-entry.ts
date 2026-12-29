import * as T from 'three'
import {decodeFighter, guessJoints} from '../src/characters/import.ts'
import {Fighter} from '../src/game/arena.ts'
declare global { interface Window { initFrank: (data:number[])=>Promise<void>; renderFrank: (levels:number[],angle:number)=>string } }
window.initFrank=async raw=>{
 const asset=await decodeFighter(Uint8Array.from(raw).buffer)
 const costume=asset.create(guessJoints(asset.names))
 const scene=new T.Scene();scene.background=new T.Color(0x182037);scene.add(costume.root)
 scene.add(new T.HemisphereLight(0xf8f4dc,0x43506d,2))
 const key=new T.DirectionalLight(0xffeee0,2.3);key.position.set(4,7,5);scene.add(key)
 const fill=new T.DirectionalLight(0xa0abff,1.8);fill.position.set(-3,4,-4);scene.add(fill)
 const ground=new T.Mesh(new T.PlaneGeometry(15,15),new T.MeshStandardMaterial({color:0x4c5365}));ground.rotation.x=-Math.PI/2;ground.position.y=-.006;scene.add(ground)
 const grid=new T.GridHelper(12,24,0x798293,0x5c6576);scene.add(grid)
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(700,700);renderer.setPixelRatio(1);document.body.replaceChildren(renderer.domElement);document.body.style.margin='0'
 const camera=new T.PerspectiveCamera(38,1,.01,100)
 window.renderFrank=(levels,angle)=>{
  const f=new Fighter(0,0,0,0);f.levels=levels;f.facing=0;costume.pose(f,0);costume.root.updateMatrixWorld(true)
  const b=new T.Box3().setFromObject(costume.root,true),center=b.getCenter(new T.Vector3())
  const size=b.getSize(new T.Vector3()),range=Math.max(size.x,size.y,size.z)*2.35
  camera.position.copy(center).add(new T.Vector3(Math.sin(angle)*range,range*.19,Math.cos(angle)*range));camera.lookAt(center)
  renderer.render(scene,camera);return renderer.domElement.toDataURL("image/png")
 }
}
