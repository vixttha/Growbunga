import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { cells, qualifiedNode, runnerOS } from './receipt-policy.mjs';

const yaml=readFileSync(new URL('../.github/workflows/verify.yml',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const condition="github.event_name == 'pull_request' && github.event.pull_request.draft == true && github.event.pull_request.number == 16 && github.head_ref == 'pipeline/v0.1.7-assets-animation' && github.event.pull_request.head.repo.full_name == github.repository";
const section=id=>yaml.match(new RegExp('\\n  '+id+':\\n([\\s\\S]*?)(?=\\n  [a-z][a-z-]*:\\n|$)'))?.[1]??'';
test('MAC-DEFER-02 scope: draft PR16 only, no Mac allocations or release certification during animation development',()=>{
 assert.ok(yaml.includes("group: ${{ "+condition+" && 'growbunga-animation-development' || 'growbunga-qualification' }}"));
 assert.ok(yaml.includes('types: [opened, synchronize, reopened, ready_for_review]'));
 for(const id of ['verify-macos','macos-receipts','cross-platform-reproducibility'])assert.ok(section(id).includes('if: ${{ !('+condition+') }}'),id);
 assert.ok(section('animation-development-reproducibility').includes('if: ${{ '+condition+' }}'));
 assert.ok(section('animation-development-reproducibility').includes('needs: [verify, dependency-audit, sast-codeql]'));
 assert.ok(section('cross-platform-reproducibility').includes('needs: [verify, verify-macos, macos-receipts, dependency-audit, sast-codeql]'));
 assert.ok(section('cross-platform-reproducibility').includes('run: node tests/check-cross-platform-hashes.mjs'));
 assert.ok(section('animation-development-reproducibility').includes('run: node tests/check-animation-development-hashes.mjs'));
 assert.match(yaml,/cancel-in-progress: false\n  queue: max/);
 assert.doesNotMatch(yaml,/continue-on-error: true/);
});
const sha='a'.repeat(40),runId='1234',attempt='1',bytes=Buffer.from('<html>development fixture</html>'),digest=createHash('sha256').update(bytes).digest('hex');
const selected=cells.filter(c=>c.os!=='macos-26');
function fixture(t,mutate){
 const cwd=mkdtempSync(join(tmpdir(),'growbunga-animation-dev-'));t.after(()=>rmSync(cwd,{recursive:true,force:true}));
 for(const c of selected){
  const dir=join(cwd,'hashes',c.name);mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,'Growbunga.html'),bytes);
  writeFileSync(join(dir,'receipt.json'),JSON.stringify({schema:1,sha,runId,attempt,os:c.os,nodeVersion:qualifiedNode[c.node],runnerOS:runnerOS[c.os],sha256:digest}));
 }
 mutate?.(cwd);
 const cmd=fileURLToPath(new URL('./check-animation-development-hashes.mjs',import.meta.url));
 return spawnSync(process.execPath,[cmd],{cwd,encoding:'utf8',env:{...process.env,GITHUB_SHA:sha,GITHUB_RUN_ID:runId,GITHUB_RUN_ATTEMPT:attempt}});
}
test('MAC-DEFER-03 development four exact build receipts pass and explicitly defer Mac',t=>{
 const r=fixture(t);assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/DEVELOPMENT PASS/);assert.match(r.stdout,/macOS DEFERRED/);assert.match(r.stdout,/NOT release-certified/);
});
for(const [name,mutate] of [
 ['missing cell',cwd=>rmSync(join(cwd,'hashes',selected[0].name),{recursive:true})],
 ['extra cell',cwd=>mkdirSync(join(cwd,'hashes','growbunga-hash-macos-26-node-24'))],
 ['wrong bytes',cwd=>writeFileSync(join(cwd,'hashes',selected[0].name,'Growbunga.html'),'modified')],
 ['stale source',cwd=>{const p=join(cwd,'hashes',selected[0].name,'receipt.json');const x=JSON.parse(readFileSync(p));x.sha='b'.repeat(40);writeFileSync(p,JSON.stringify(x));}],
 ['different build with valid receipt',cwd=>{const d=join(cwd,'hashes',selected[0].name),p=join(d,'receipt.json');const b=Buffer.from('other build'),x=JSON.parse(readFileSync(p));x.sha256=createHash('sha256').update(b).digest('hex');writeFileSync(join(d,'Growbunga.html'),b);writeFileSync(p,JSON.stringify(x));}],
])test('MAC-DEFER-03 rejects '+name,t=>assert.notEqual(fixture(t,mutate).status,0));
