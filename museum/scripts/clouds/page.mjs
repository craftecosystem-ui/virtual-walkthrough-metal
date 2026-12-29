/** A page without a server: its files are handed to it by the browser's own request hook. */
import fs from 'node:fs'
import path from 'node:path'
import { build } from 'esbuild'
import pp from 'puppeteer-core'
export async function open(entry, { w = 640, h = 360, files = {}, chip = false } = {}) {
  const js = (await build({ entryPoints: [entry], bundle: true, write: false, format: 'iife', define: { 'import.meta.url': '"http://localhost/x/"', 'process.env.NODE_ENV': '"development"' }, logLevel: 'error' })).outputFiles[0].text, state = { wrong: 0 }
  const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 1800000, defaultViewport: { width: w, height: h }, args: ['--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', ...(chip ? (process.env.CHROME_ARGS ?? '').split(' ').filter(Boolean) : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])] }), p = await b.newPage()
  p.on('pageerror', (e) => { state.wrong++; console.log('WRONG', String(e).slice(0, 3000)) }); p.on('console', (m) => { console.log('page:', m.text().slice(0, 3000)); if (/error|invalid/i.test(m.text())) state.wrong++ })
  await p.setRequestInterception(true); p.on('request', (r) => {
    if (/^(blob|data):/.test(r.url())) return void r.continue(); const f = new URL(r.url()).pathname; if (f === '/favicon.ico') return void r.respond({ status: 204 }); if (f === '/') return void r.respond({ contentType: 'text/html', body: '<!doctype html><body></body>' })
    const from = files[f] ?? path.join('public', f); if (fs.existsSync(from)) r.respond({ body: fs.readFileSync(from), contentType: f.endsWith('.wasm') ? 'application/wasm' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webp') ? 'image/webp' : 'application/octet-stream' }); else { console.log('not here', f); r.respond({ status: 404 }) }
  })
  await p.goto('http://localhost/'); await p.addScriptTag({ content: js }); return { b, p, state }
}
