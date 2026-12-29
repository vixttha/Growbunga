import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const bundle=(await build({entryPoints:['tests/v017-frank-pose-entry.ts'],bundle:true,write:false,format:'iife'})).outputFiles[0].text
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']})
try{
 const page=await b.newPage();await page.evaluate(bundle)
 const bytes=readFileSync('assets/fighters/frank.glb')
 const result=await page.evaluate(async data=>await window.probeFrank(Array.from(Uint8Array.from(atob(data),c=>c.charCodeAt(0)))),bytes.toString('base64'))
 console.log(JSON.stringify(result,null,2))
 if(!process.argv.includes('--diagnostic'))for(const row of result)assert.ok(row.min[1]>=-0.01,'Ground intersection: '+JSON.stringify(row))
}finally{await b.close()}
