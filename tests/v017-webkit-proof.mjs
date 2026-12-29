import {webkit} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {frankPoseProof,actualFrankImportProof,actualFrankComboMotionProof} from './v017-frank-proof.mjs'
const browser=await webkit.launch({headless:true})
try{
 const url=pathToFileURL(resolve('dist/Growbunga.html')).href
 const {rows:frankRows,...frank}=await frankPoseProof(browser,url)
 const {rows:neutralRows,...neutral}=await frankPoseProof(browser,url,'authoring/template/Growbunga-Master-Rig.glb')
 const actual=await actualFrankImportProof(browser,url);const comboMotion=await actualFrankComboMotionProof(browser,url)
 console.log(JSON.stringify({engine:'webkit',version:browser.version(),frank,neutral,actual,comboMotion}))
}finally{await browser.close()}
