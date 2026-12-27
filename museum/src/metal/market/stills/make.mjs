/**
 * Takes the pictures of the bazaar's cards: `node src/metal/market/stills/make.mjs [lota ...]`, with the bazaar's own
 * turntable, on a clear ground. Run it again after a shape in forms.ts has changed.
 */
import fs from 'node:fs'
import path from 'node:path'
import { buildSync } from 'esbuild'
import pp from 'puppeteer-core'

const here = import.meta.dirname, root = path.resolve(here, '../../../..')
const src = `import { openStage } from './src/metal/market/stage.ts'
import { WARE_IDS, modelOf } from './src/metal/market/wares.ts'
window.ids = WARE_IDS
window.shoot = async (id) => { const s = await openStage(modelOf(id)); s.size(640, 800); const c = document.createElement('canvas'); c.width = 640; c.height = 800; c.getContext('2d').drawImage(s.canvas, 0, 0, 640, 800); s.dispose(); return c.toDataURL('image/webp', 0.86) }`
const js = buildSync({ stdin: { contents: src, resolveDir: root, loader: 'ts' }, bundle: true, write: false, format: 'iife', logLevel: 'error', define: { 'import.meta.url': '"about:blank"' } }).outputFiles[0].text
const win = process.platform === 'win32', b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? (win ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome'), headless: true, args: [...(win ? ['--use-angle=d3d11'] : []), '--enable-gpu', '--ignore-gpu-blocklist'] })
try {
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('page error', e.message)); await p.addScriptTag({ content: js }); await p.waitForFunction('window.shoot')
  const want = process.argv.slice(2), ids = want.length ? want : await p.evaluate('ids')
  for (const id of ids) { const buf = Buffer.from((await p.evaluate((x) => window.shoot(x), id)).split(',')[1], 'base64'); fs.writeFileSync(path.join(here, `${id}.webp`), buf); console.log(id, Math.round(buf.length / 1024), 'KB') }
} finally { await b.close() }
