import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cells, runContext, verifyReceipt } from './receipt-policy.mjs';

// This is deliberately NOT the full release certification gate.
const context=runContext(process.env);
const developmentCells=cells.filter(cell=>cell.os!=='macos-26');
const entries=await readdir('hashes',{withFileTypes:true});
assert.ok(entries.every(entry=>entry.isDirectory()),'Unexpected file in development receipt root');
assert.deepEqual(entries.map(entry=>entry.name).sort(),developmentCells.map(cell=>cell.name).sort(),'Expected exactly four Windows/Linux receipt directories');
const records=await Promise.all(developmentCells.map(async cell=>{
  const dir=join('hashes',cell.name);
  const receipt=JSON.parse(await readFile(join(dir,'receipt.json'),'utf8'));
  const bytes=await readFile(join(dir,'Growbunga.html'));
  return verifyReceipt(receipt,bytes,cell,context);
}));
assert.equal(new Set(records).size,1,'Four development build hashes differ');
console.log('DEVELOPMENT PASS: four real Linux/Windows cells match '+records[0]+' (exact checkout '+context.sha+', run '+context.runId+'); macOS DEFERRED; NOT release-certified.');
