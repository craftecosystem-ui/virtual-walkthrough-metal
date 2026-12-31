import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), need = createRequire(path.join(root, 'package.json')), words = process.argv.slice(2), opt = {}, files = []
for (let i = 0; i < words.length; i++) if (words[i].startsWith('--')) opt[words[i].slice(2)] = words[i + 1]?.startsWith('--') || words[i + 1] === undefined ? true : words[++i]; else files.push(words[i])
const WHOLE = 33, OWN = 20, KINDS = ['standing', 'worst', 'turning', 'walking'], sorted = (l) => [...l].sort((a, b) => a - b), middle = (l) => { const s = sorted(l); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 }, say = (n) => n.toFixed(1).padStart(6)

export function judged(turns) {
  const out = []
  for (const place of Object.keys(turns[0].places)) { const l = turns.map((t) => t.places[place]).filter(Boolean), row = { place }; for (const k of KINDS) { row[k] = middle(l.map((r) => r[k])); row[`${k}Own`] = middle(l.map((r) => r[k] - r[`${k}Empty`])); row[`${k}Spread`] = Math.max(...l.map((r) => r[k])) - Math.min(...l.map((r) => r[k])) }
    row.tris = Math.max(...l.map((r) => r.tris)); row.calls = Math.max(...l.map((r) => r.calls)); row.programs = Math.max(...l.map((r) => r.programs)); row.memory = l.map((r) => r.memory).filter(Boolean).sort((a, b) => b.pictures + b.solid - a.pictures - a.solid)[0]; row.faults = [...(l.some((r) => r.dark) ? ['empty picture'] : []), ...KINDS.filter((k) => row[k] > WHOLE).map((k) => `${k} over ${WHOLE}`), ...KINDS.filter((k) => row[`${k}Own`] > OWN).map((k) => `${k} own share over ${OWN}`)]; out.push(row) }
  return out
}
const table = (turns) => { const rows = judged(turns); console.log(`${turns.length} turn(s) on ${[...new Set(turns.map((t) => t.card))].join(' and ')}, ${turns[0].tier}, ${turns[0].size}\nms a picture, in brackets the room's own share\n${'place'.padEnd(12)}${KINDS.map((k) => k.padEnd(18)).join('')}triangles  draws  programs`); for (const r of rows) console.log(r.place.padEnd(12) + KINDS.map((k) => `${say(r[k])} (${say(r[`${k}Own`]).trim()}) ±${(r[`${k}Spread`] / 2).toFixed(1)}`.padEnd(18)).join('') + String(r.tris).padStart(9) + String(r.calls).padStart(7) + String(r.programs).padStart(10) + (r.faults.length ? `   TOO SLOW: ${r.faults.join(', ')}` : '')); const held = rows.filter((r) => r.memory); if (held.length) { console.log(`\nMB held\n${'place'.padEnd(12)}pictures  shapes  together   works`); for (const { place, memory: m } of held) console.log(place.padEnd(12) + say(m.pictures).padStart(8) + say(m.solid).padStart(8) + say(m.pictures + m.solid).padStart(10) + say(m.works).padStart(8)) } return rows.some((r) => r.faults.length) ? 1 : 0 }

async function measure() {
  const tier = opt.tier ?? 'medium', [w, h] = (opt.size ?? '1920x1080').split('x').map(Number), dpr = Number(opt.dpr ?? 1), size = `${w}x${h}${dpr === 1 ? '' : ` at ${dpr}`}`, out = files[0]; if (!out) { console.log('node scripts/look/time.mjs <file.json> [--rooms round,gong,bidri] [--tier medium] [--size 1920x1080] [--dpr 1.25] [--also "pit:5.9,10.2,-9;name:x,z,y,gong"] [--card radeon] [--adapter 0,12345]\nnode scripts/look/time.mjs --table <a.json> <b.json> …'); return 1 }
  if (os.freemem() < 4e9) { console.log(`only ${(os.freemem() / 1e9).toFixed(1)} GB free: not started`); return 1 }
  const esbuild = need('esbuild'), puppeteer = (await import(pathToFileURL(need.resolve('puppeteer-core')).href)).default, at = (p) => path.join(root, p).replaceAll('\\', '/')
  const entry = `import { Engine } from '${at('src/metal/engine/engine')}'\nimport * as state from '${at('src/metal/engine/state')}'\nimport * as plan from '${at('src/metal/world/plan')}'\nimport { PIECES } from '${at('src/metal/world/collection')}'\nObject.assign(window, { Engine, state, plan, PIECES })`
  const app = (await esbuild.build({ stdin: { contents: entry, resolveDir: root, loader: 'ts' }, bundle: true, plugins: [{ name: 'open', setup(b) { if (opt.open) b.onLoad({ filter: /[\\/]world[\\/]drawn\.json$/ }, (a) => ({ contents: JSON.stringify({ ...JSON.parse(fs.readFileSync(a.path, 'utf8')), finished: String(opt.open).split(',') }), loader: 'json' })) } }], write: false, format: 'iife', target: 'es2022', loader: { '.wasm': 'binary' }, define: { 'process.env.NODE_ENV': '"production"', 'import.meta.url': '"http://127.0.0.1/"' }, jsx: 'automatic', logLevel: 'error', alias: { '@': at('src') } })).outputFiles[0].contents
  const KIND = { '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.png': 'image/png' }, pub = path.join(root, 'public')
  const server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:hidden;background:#000}canvas{display:block}</style><body><script src="/time-app.js"></script>') }
    if (u === '/time-app.js') { r.writeHead(200, { 'content-type': KIND['.js'] }); return r.end(app) }
    if (u === '/rooms/index.json' && opt.rooms) { const v = JSON.parse(fs.readFileSync(path.join(pub, u), 'utf8')), on = String(opt.rooms).split(','); for (const [id, k] of Object.entries(v.rooms)) if (on.includes(id) || on.includes('all')) delete k.waits; r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify(v)) }
    const f = path.normalize(path.join(pub, u)); if (!f.startsWith(pub + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end() }
    const size = fs.statSync(f).size, part = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? ''), head = { 'content-type': KIND[path.extname(f)] ?? 'application/octet-stream', 'accept-ranges': 'bytes' }
    if (part) { const a = Number(part[1]), b = Math.min(size - 1, part[2] ? Number(part[2]) : size - 1); r.writeHead(206, { ...head, 'content-range': `bytes ${a}-${b}/${size}`, 'content-length': b - a + 1 }); return fs.createReadStream(f, { start: a, end: b }).pipe(r) }
    r.writeHead(200, { ...head, 'content-length': size }); fs.createReadStream(f).pipe(r)
  })
  await new Promise((k) => server.listen(0, '127.0.0.1', k))
  const kept = fs.mkdtempSync(path.join(path.dirname(path.resolve(out)), 'time-')), own = opt.adapter ? [`--use-adapter-luid=${opt.adapter}`] : []
  const browser = await puppeteer.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), headless: true, userDataDir: kept, protocolTimeout: 1200000, defaultViewport: { width: w, height: h, deviceScaleFactor: dpr }, args: ['--ignore-gpu-blocklist', '--mute-audio', '--disable-frame-rate-limit', '--disable-gpu-vsync', ...own] })
  let wrong = 0
  try {
    const page = await browser.newPage(); page.on('pageerror', (e) => { wrong++; console.log('WRONG error:', String(e.message ?? e).slice(0, 600)) }); page.on('console', (m) => { if (['error', 'warn', 'warning'].includes(m.type())) console.log('page:', m.text().slice(0, 600)) }); await page.goto(`http://127.0.0.1:${server.address().port}/`)
    const card = await page.evaluate(async (tier) => {
      const c = document.createElement('canvas'); document.body.style.cssText = 'width:100vw;height:100vh'; document.body.append(c); state.set({ tier, hour: 'gold' }); const e = (window.e = new Engine(c, tier)); e.fixedScale = true; const g = e.gl.getContext(), x = g.getExtension('WEBGL_debug_renderer_info')
      return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)
    }, tier)
    console.log(card); if (opt.card && !card.toLowerCase().includes(String(opt.card).toLowerCase())) { console.log(`this is not ${opt.card}: nothing timed`); return 1 }
    const t0 = Date.now(), names = await page.evaluate(async () => {
      state.set({ phase: 'loading', pieces: PIECES }); await e.load(PIECES, () => {}); state.set({ phase: 'walk' }); const g = e.gl.getContext(), px = new Uint8Array(4), breath = () => new Promise((r) => setTimeout(r)), mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, mid = (l) => { const s = [...l].sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 }
      const done = () => { g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(g.drawingBufferWidth >> 1, g.drawingBufferHeight >> 1, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px) }, one = (dt) => { const a = performance.now(); e.frame(dt); done(); return performance.now() - a }
      const without = async (f) => { const l = e.scene.children.filter((o) => o.name !== 'sky'), was = l.map((o) => o.visible); l.forEach((o) => (o.visible = false)); const calm = [e.works.show]; e.works.show = () => {}; try { return await f() } finally { e.works.show = calm[0]; l.forEach((o, i) => (o.visible = was[i])) } }
      const lit = () => { const n = 32, a = new Uint8Array(n * n * 4); let s = 0; g.bindFramebuffer(g.FRAMEBUFFER, null); for (let k = 0; k < 9; k++) { g.readPixels(Math.floor((((k % 3) + 0.5) / 3) * g.drawingBufferWidth) - 16, Math.floor(((Math.floor(k / 3) + 0.5) / 3) * g.drawingBufferHeight) - 16, n, n, g.RGBA, g.UNSIGNED_BYTE, a); for (let i = 0; i < a.length; i += 4) s = Math.max(s, a[i], a[i + 1], a[i + 2]) } return s }
      const memory = () => { const MB = 1048576, seen = new Set(); let works = 0; for (const q of e.placed.values()) q.root.traverse((o) => { for (const k of ['uMap', 'uNrm', 'uMR']) { const t = o.material?.uniforms?.[k]?.value; if (!t || seen.has(t)) continue; seen.add(t); const i = t.image; works += t.isCompressedTexture ? t.mipmaps.reduce((n, m) => n + m.data.byteLength, 0) : i?.width ? (i.width * i.height * 16) / 3 : 0 } }); return { pictures: e.house.pictures.weight / MB, solid: e.house.suites.reduce((n, s) => n + s.solid, 0) / MB, works: works / MB } }
      window.place = async (x, z, y, gong) => {
        if (gong) e.gong.set(gong); const put = (px, pz, deg, pitch = 0) => e.visitor.place(px, pz, deg, pitch, y), many = async (n, dt) => { const l = []; for (let k = 0; k < n; k++) l.push(one(dt)); return l }
        e.film.stop(); put(x, z, 0); e.frame(0.02); await e.settle(); const stand = [], none = []; let tris = 0, calls = 0, dark = false
        for (const pitch of [0, 35, -35]) for (let k = 0; k < (pitch ? 4 : 12); k++) { put(x, z, k * (pitch ? 90 : 30), pitch); e.frame(0.02); await e.settle(); await many(6, 0.02); const t = mid(await many(9, 0.02)); if (lit() < 8) dark = true; tris = Math.max(tris, e.stats.triangles); calls = Math.max(calls, e.stats.calls); stand.push(t); none.push(await without(async () => { await many(3, 0.02); return mid(await many(7, 0.02)) })); await breath() }
        const course = async (n, way) => { const l = []; for (let k = 0; k < n; k++) { way(k); const t = one(0.05); if (k > 3) l.push(t); await breath() } return mean(l) }, turn = (k) => put(x, z, k * 4.5), walk = (k) => { const b = k / 6; put(x + Math.sin(b) * 0.6, z + Math.cos(b) * 0.6 - 0.6, k * 4.5) }
        await course(84, turn); const turning = await course(84, turn), walking = await course(244, walk), empty = await without(() => course(84, turn)), k = stand.indexOf(Math.max(...stand))
        return { standing: mid(stand), standingEmpty: mid(none), worst: stand[k], worstEmpty: none[k], worstLook: k < 12 ? `${k * 30}°` : k < 16 ? `${(k - 12) * 90}° up` : `${(k - 16) * 90}° down`, turning, turningEmpty: empty, walking, walkingEmpty: empty, tris, calls, programs: e.stats.programs, dark, drawn: `${g.drawingBufferWidth}x${g.drawingBufferHeight}`, memory: memory() }
      }
      const l = plan.ZONES.map((q) => ({ id: q.id, x: q.arrive[0], z: q.arrive[1], y: q.floor, gong: q.id === 'gong' ? 'mouth' : null })); const G = l.find((q) => q.id === 'gong'); if (G) for (const s of plan.THE_GONG.stops.filter((q) => q.id !== 'mouth')) l.push({ ...G, id: `gong-${s.id}`, y: s.y, gong: s.id }); return l
    })
    const more = String(opt.also ?? '').split(';').filter(Boolean).map((t) => { const [id, l] = t.split(':'), [x, z, y, gong] = l.split(','); return { id, x: +x, z: +z, y: +y, gong: gong ?? null } }), list = [...names.filter((q) => !opt.rooms || opt.rooms.split(',').includes(q.id)), ...more], places = {}; console.log(`loaded in ${((Date.now() - t0) / 1000).toFixed(0)} s, ${list.length} place(s)`)
    for (const q of list) { places[q.id] = await page.evaluate((q) => place(q.x, q.z, q.y, q.gong), q); fs.writeFileSync(out, JSON.stringify({ card, tier, size, places })); console.log(q.id, JSON.stringify(places[q.id])) }
    if (!list.length) { console.log('no such place'); return 1 } const slow = table([{ card, tier, size, places }]); return wrong ? 1 : slow
  } finally { await browser.close(); server.close(); fs.rmSync(kept, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = opt.table ? table([opt.table, ...files].map((f) => JSON.parse(fs.readFileSync(f, 'utf8')))) : await measure()
