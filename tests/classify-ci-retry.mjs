import { readFileSync } from 'node:fs'
import { classifyRetry } from './ci-retry-policy.mjs'
try {
  if(process.argv.length!==3)throw new Error('Usage: node tests/classify-ci-retry.mjs SNAPSHOT.json')
  console.log(JSON.stringify(classifyRetry(JSON.parse(readFileSync(process.argv[2],'utf8')))))
}catch(error){
  console.log(JSON.stringify({decision:'HOLD',reason:'INVALID_SNAPSHOT'}))
  process.exitCode=1
}
