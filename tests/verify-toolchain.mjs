import { verifyNode } from './receipt-policy.mjs'
verifyNode(process.version, process.argv[2])
console.log(`Qualified Node ${process.version}`)
