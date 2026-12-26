import { build } from 'esbuild'
import { readFile, mkdir, writeFile } from 'node:fs/promises'

const text = (path) => readFile(path, 'utf8')
const result = await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  write: false,
  minify: true,
  platform: 'browser',
  format: 'iife',
  target: 'es2022',
  legalComments: 'inline',
})
const html = await text('src/index.html')
const css = await text('src/ui/game.css')
const notice = await text('node_modules/three/LICENSE')
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const page = html
  .replace('/* STYLES */', () => css)
  .replace('<!-- THREE_NOTICE -->', () => `<!--\n${notice}\n-->`)
  .replace('/* GAME */', () => js)
await mkdir('dist', { recursive: true })
await writeFile('dist/Growbunga.html', page)
console.log('Built dist/Growbunga.html')
