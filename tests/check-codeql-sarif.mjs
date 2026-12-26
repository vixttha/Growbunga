import { readFileSync } from 'node:fs'
import { enforceCodeqlPolicy } from './codeql-policy.mjs'

const reportPath = process.argv[2]
if (!reportPath) throw new Error('Provide a CodeQL SARIF report path')
enforceCodeqlPolicy(JSON.parse(readFileSync(reportPath, 'utf8')))
console.log('CodeQL gate PASS: successful scan, zero findings')
