import { readFileSync } from 'node:fs'
import { classifyMacDeferral } from './ci-retry-policy.mjs'
try {
  if(process.argv.length!==3)throw new Error('Usage: node tests/classify-ci-mac-deferral.mjs SNAPSHOT.json')
  console.log(JSON.stringify(classifyMacDeferral(JSON.parse(readFileSync(process.argv[2],'utf8')))))
}catch{
  console.log(JSON.stringify({decision:'HOLD',reason:'INVALID_SNAPSHOT'}))
  process.exitCode=1
}
