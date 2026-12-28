import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import { readFile, mkdir, writeFile } from 'node:fs/promises'

const text = (path) => readFile(path, 'utf8')
const result = await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  write: false,
  minify: true,
  metafile: true,
  platform: 'browser',
  format: 'iife',
  target: 'es2022',
  legalComments: 'inline',
})
const html = await text('src/index.html')
const css = await text('src/ui/game.css')
const notice = await text('node_modules/three/LICENSE')
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
let page = html
  .replace('/* STYLES */', () => css)
  .replace('<!-- THREE_NOTICE -->', () => `<!--\n${notice}\n-->`)
  .replace('/* GAME */', () => js)
const script=page.match(/<script>([\s\S]*?)<\/script>/i)?.[1]
if(!script || (page.match(/<script>/gi)||[]).length!==1)throw new Error('Expected one inline script')
const hash=createHash('sha256').update(script).digest('base64')
const policy=`default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src blob:; connect-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'; worker-src 'none'`
page=page.replace('/* CSP */',()=>policy)
const inputs=Object.entries(result.metafile.inputs).map(([path,meta])=>({path,bytes:meta.bytes})).sort((a,b)=>a.path.localeCompare(b.path,'en'))
await mkdir('dist', { recursive: true })
await writeFile('dist/build-inputs.json',JSON.stringify(inputs,null,2)+'\n')
await writeFile('dist/Growbunga.html', page)
console.log('Built dist/Growbunga.html')
