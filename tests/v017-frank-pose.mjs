import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {frankPoseProof} from './v017-frank-proof.mjs'
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{console.log(JSON.stringify(await frankPoseProof(browser,pathToFileURL(resolve('dist/Growbunga.html')).href,process.argv[2]),null,2))}
finally{await browser.close()}
