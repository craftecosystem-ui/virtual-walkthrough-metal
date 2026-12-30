/**
 * What cannot be seen from where: the table by which the museum leaves out what stands behind walls (src/metal/engine/unseen.ts). It is looked up in the finished rooms themselves, by the graphics chip, never in a list of doors.
 *   node scripts/look/unseen.mjs make  <folder> [--tier high] [--only round,mouth] [--card nvidia] [--most 60] [--at-once 3]   writes <folder>/<tier>.jsonl as it goes (started again it goes on from there), then public/world/unseen-<tier>.<hash>.bin and src/metal/world/unseen.json
 *   node scripts/look/unseen.mjs prove <folder> [--tier high] [--poses 3000] [--seed 1] [--only …]    draws poses by lot with the table and without it, and counts the points that differ: writes <folder>/<tier>-proof.json, red if a single pose is wrong
 *   node scripts/look/unseen.mjs page  <folder>   writes only the page's own script, unseen-app.js, to try it in a browser elsewhere
 * `--at-once`: so many browsers share the places; each needs about 3.5 GB of the graphics card. Every tier needs a table of its own, for its rooms come in other forms: without one it draws everything.
 * Rooms, works and textures have to lie in public/, as for time.mjs. It has to be made again when rooms change: until then every place that sees a changed room is drawn whole.
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), need = createRequire(path.join(root, 'package.json')), words = process.argv.slice(2), opt = {}, files = []
for (let i = 0; i < words.length; i++) if (words[i].startsWith('--')) opt[words[i].slice(2)] = words[++i]; else files.push(words[i])
const [what, folder] = files, tier = opt.tier ?? 'high', pub = path.join(root, 'public'), at = (p) => path.join(root, p).replaceAll('\\', '/')
/** Works that are named in nothing this writes. They are drawn always. */
const UNNAMED = ['02ec408b', '0d3ce81a']

/** In the page: the museum as it is, without its site. */
async function begin(tier) { const c = document.createElement('canvas'); document.body.style.cssText = 'width:100vw;height:100vh'; document.body.append(c); window.state.set({ tier, hour: 'day', pieces: window.PIECES, phase: 'loading' }); const e = (window.e = new window.Engine(c, tier)); e.fixedScale = true; await e.load(window.PIECES, () => {}); window.state.set({ phase: 'walk' }); e.film.stop(); const g = e.gl.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)
}
/** In the page: `cells`, places of one square metre; what was asked and what was seen of each. */
function looker() {
  const { e, plan, unseen, THREE } = window, g = e.gl, G = g.getContext(), SIZE = 2048, EYES = [1.15, 1.62, 1.84], SPOTS = [[0.5, 0.5], [0.08, 0.08], [0.92, 0.92], [0.08, 0.92], [0.92, 0.08]], names = new Map(), id = (k) => { let n = names.get(k); if (n === undefined) names.set(k, (n = names.size)); return n }
  const to = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, samples: 4 }), cams = [[0, 0, -1, 0, 1, 0], [1, 0, 0, 0, 1, 0], [0, 0, 1, 0, 1, 0], [-1, 0, 0, 0, 1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, -1]].map((d) => { const c = new THREE.PerspectiveCamera(92, 1, e.camera.near, e.camera.far); c.userData.d = d; return c })
  const pool = [], tick = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r() }; c.port2.postMessage(0) })
  /** Every thing that is drawn, by its name in the table; `soft`: it must hide nothing, for it may move, open or be taken away. */
  const known = (aboard) => { const of = new Map(), soft = new Set(); for (const s of e.house.suites) for (const p of s.places) { const own = new Map(e.house.still(s, p).map((q) => [q.m, q.name])), gong = s.id === 'gong'; p.root.traverse((o) => { if (!o.isMesh && !o.isPoints && !o.isSprite) return; const m = o.name === unseen.DEEP ? o.parent : o, still = own.has(m); if (!(gong && aboard) && (gong || !still)) soft.add(o); of.set(o, { k: still ? `p|${s.id}|${own.get(m)}` : `p|${s.id}|${unseen.short(`${s.id}|rest`)}`, gong }) }) }
    for (const q of e.works.all) q.root.traverse((o) => { soft.add(o); of.set(o, { k: `w|${q.piece.id}|${unseen.nameOfWork(q.piece.id, q.slot)}` }) }); return { of, soft } }
  async function look(aboard) {
    const { of, soft } = known(aboard), undo = [], asked = [], draw = g.renderBufferDirect, E = e.camera.position.clone(), rt = g.getRenderTarget(), floor = e.house.floorAt(window.state.get().zone), name = floor ? e.house.floorId : null; let below = false
    const hide = (o) => { if (o.visible) { o.visible = false; undo.push(() => { o.visible = true }) } }
    for (const s of e.house.suites) for (const p of s.places) { for (const h of p.hinges) hide(h.node); for (const q of p.gates) if (!aboard || (q.id && e.gong.gateAt(q.id) > 0) || !q.id) hide(q.node) }
    g.renderBufferDirect = function (c, sc, geo, mat, o, gr) {
      const k = of.get(o), loose = !k || soft.has(o), wrote = mat.depthWrite; if (o.name === unseen.DEEP) { if (!loose) draw.call(this, c, sc, geo, mat, o, gr); return } if (loose) mat.depthWrite = false
      if (!k || k.gong) draw.call(this, c, sc, geo, mat, o, gr); else { const q = pool.pop() ?? G.createQuery(); G.beginQuery(G.ANY_SAMPLES_PASSED, q); draw.call(this, c, sc, geo, mat, o, gr); G.endQuery(G.ANY_SAMPLES_PASSED); asked.push([q, k.k, below]) }
      mat.depthWrite = wrote
    }
    const placed = e.scene.matrixWorldAutoUpdate; let first = true /* nothing moves between two faces: it is placed once */
    try { for (const c of cams) { const d = c.userData.d; c.position.copy(E); c.up.set(d[3], d[4], d[5]); c.lookAt(E.x + d[0], E.y + d[1], E.z + d[2]); c.updateMatrixWorld(true); below = false; g.setRenderTarget(to); g.setClearColor(0, 1); g.clear(); g.render(e.scene, c); if (first) { first = false; e.scene.matrixWorldAutoUpdate = false }
      if (floor && d[1] !== 1) { below = true; e.works.mirrored(true); e.house.mirrored(true); e.polish.draw(e.scene, c, floor, SIZE, SIZE); e.works.mirrored(false); e.house.mirrored(false) } } } finally { g.renderBufferDirect = draw; undo.forEach((f) => f()); e.scene.matrixWorldAutoUpdate = placed; g.setRenderTarget(rt) }
    G.flush(); const out = { asked: new Set(), seen: new Set(), askedBelow: new Set(), seenBelow: new Set(), floor: name }
    for (const [q, k, under] of asked) { while (!G.getQueryParameter(q, G.QUERY_RESULT_AVAILABLE)) await tick(); const n = id(k); out[under ? 'askedBelow' : 'asked'].add(n); if (G.getQueryParameter(q, G.QUERY_RESULT)) out[under ? 'seenBelow' : 'seen'].add(n); pool.push(q) }
    return out
  }
  const ready = () => e.house.idle && e.works.idle && e.post.shut === 1 && e.house.suites.some((s) => s.state === 'here' && s.places.some((p) => p.root.visible)) /* where nothing at all is here, nothing can be said */, stand = async (x, z, y) => { e.visitor.place(x, z, 0, 0, y); e.frame(1e-4); for (let k = 0; !k || (k < 4 && !ready()); k++) { await e.settle(); e.frame(0.02) } return ready() }
  /** `cell`: [x, z, y, stop of the gong if one stands on it]. */
  window.asks = async (cells) => {
    const all = [], spent = { ready: 0, looks: 0, n: 0 }; e.veils = 'never'
    for (const [cx, cz, y, stop] of cells) {
      const got = new Map(), aboard = stop !== null, near = plan.THE_GONG.stops.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a)).id
      const states = aboard ? [stop] : [near] /* its gate is open there, and the shaft behind it is asked */; let missed = 0
      for (const [n, at] of states.entries()) { if (at) e.gong.set(at)
        for (const [i, [dx, dz]] of SPOTS.entries()) for (const h of i ? [EYES[(i + n) % 3]] : EYES) {
          const t0 = performance.now(), here = await stand(cx + dx, cz + dz, y); spent.ready += performance.now() - t0; if (!here) { missed++; continue } e.visitor.eye = h; e.frame(1e-4); const p = e.camera.position, on = e.gong.aboard({ x: p.x, y: p.y - h, z: p.z }); if (on !== aboard || Math.abs(p.y - y - h) > 0.7 || Math.hypot(p.x - cx - 0.5, p.z - cz - 0.5) > 1.6) continue
          const key = `${Math.floor(p.x)},${Math.floor(p.z)}`, t1 = performance.now(), r = await look(aboard); spent.looks += performance.now() - t1; spent.n++; let c = got.get(key); if (!c) got.set(key, (c = { x: Math.floor(p.x), z: Math.floor(p.z), y: aboard ? e.gong.y : p.y - h, on: aboard, floor: r.floor, own: false, asked: new Set(), seen: new Set(), askedBelow: new Set(), seenBelow: new Set() }))
          if (c.x === cx && c.z === cz) c.own = true; for (const k of ['asked', 'seen']) r[k].forEach((v) => c[k].add(v)); if (r.floor === c.floor) for (const k of ['askedBelow', 'seenBelow']) r[k].forEach((v) => c[k].add(v)); else { c.floor = null; c.askedBelow.clear(); c.seenBelow.clear() }
        } }
      all.push({ cell: [cx, cz, y, stop], missed, got: [...got.values()].map((c) => ({ ...c, y: Math.round(c.y * 100) / 100, asked: [...c.asked], seen: [...c.seen], askedBelow: [...c.askedBelow], seenBelow: [...c.seenBelow] })) })
    }
    return { all, names: [...names.keys()], spent }
  }
  const shot = () => { const w = G.drawingBufferWidth, h = G.drawingBufferHeight, b = new Uint8Array(w * h * 4); e.frame(1e-4) /* not 0: the eye would rise to its full height */; G.bindFramebuffer(G.FRAMEBUFFER, null); G.readPixels(0, 0, w, h, G.RGBA, G.UNSIGNED_BYTE, b); g.resetState(); return b }, off = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 3 || Math.abs(a[i + 1] - b[i + 1]) > 3 || Math.abs(a[i + 2] - b[i + 2]) > 3) n++; return n }
  /** `pose`: [x, z, y, stop, yaw, pitch, eye, how long its doors had]. */
  window.compares = async (poses) => {
    const out = []; for (const [x, z, y, stop, yaw, pitch, eye, wait] of poses) {
      e.veils = 'never'; if (stop) e.gong.set(stop); if (!(await stand(x, z, y))) { out.push({ pose: [x, z, y, stop, yaw, pitch, eye], skipped: 'not all is here' }); continue }
      e.visitor.place(x, z, yaw, pitch, y); for (let k = 0; k < wait; k++) e.frame(0.05); e.visitor.eye = eye; e.frame(1e-4); const a = shot(), again = off(a, shot()), whole = e.stats.calls; e.veils = 'always'; const b = shot(), calls = e.stats.calls, knows = !!e.house.veil; e.veils = 'never'; const p = e.camera.position
      out.push({ pose: [x, z, y, stop, yaw, pitch, eye], eye: p.toArray().map((v) => +v.toFixed(2)), zone: window.state.get().zone, knows, noise: again, differ: off(a, b), whole, calls })
    } return out
  }
  return e.house.index.rooms
}

async function pageScript() {
  const esbuild = need('esbuild')
  const entry = `import * as THREE from 'three'\nimport { Engine } from '${at('src/metal/engine/engine')}'\nimport * as state from '${at('src/metal/engine/state')}'\nimport * as plan from '${at('src/metal/world/plan')}'\nimport * as own from '${at('src/metal/engine/unseen')}'\nimport { DEEP } from '${at('src/metal/engine/deep')}'\nimport { PIECES } from '${at('src/metal/world/collection')}'\nObject.assign(window, { THREE, Engine, state, plan, PIECES, unseen: { ...own, DEEP }, looker: ${looker}, begin: ${begin} })`
  return (await esbuild.build({ stdin: { contents: entry, resolveDir: root, loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', loader: { '.wasm': 'binary' }, define: { 'process.env.NODE_ENV': '"production"', 'import.meta.url': '"http://127.0.0.1/"' }, jsx: 'automatic', logLevel: 'error', alias: { '@': at('src') } })).outputFiles[0].contents
}
async function open() {
  const app = await pageScript(), puppeteer = (await import(pathToFileURL(need.resolve('puppeteer-core')).href)).default
  const KIND = { '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.png': 'image/png' }
  const server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:hidden;background:#000}canvas{display:block}</style><body><script src="/unseen-app.js"></script>') }
    if (u === '/unseen-app.js') { r.writeHead(200, { 'content-type': KIND['.js'] }); return r.end(app) }
    const f = path.normalize(path.join(pub, u)); if (!f.startsWith(pub + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end() }
    const size = fs.statSync(f).size, part = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? ''), head = { 'content-type': KIND[path.extname(f)] ?? 'application/octet-stream', 'accept-ranges': 'bytes' }
    if (part) { const a = Number(part[1]), b = Math.min(size - 1, part[2] ? Number(part[2]) : size - 1); r.writeHead(206, { ...head, 'content-range': `bytes ${a}-${b}/${size}`, 'content-length': b - a + 1 }); return fs.createReadStream(f, { start: a, end: b }).pipe(r) }
    r.writeHead(200, { ...head, 'content-length': size }); fs.createReadStream(f).pipe(r)
  })
  await new Promise((k) => server.listen(0, '127.0.0.1', k)); const kept = fs.mkdtempSync(path.join(path.resolve(folder), 'chrome-'))
  const browser = await puppeteer.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), headless: true, userDataDir: kept, protocolTimeout: 3600000, defaultViewport: { width: 1280, height: 800 }, args: ['--ignore-gpu-blocklist', '--mute-audio', '--disable-frame-rate-limit', '--disable-gpu-vsync'] })
  const close = async () => { await browser.close(); server.close(); fs.rmSync(kept, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  try {
    const page = await browser.newPage(); page.on('pageerror', (x) => console.log('error:', String(x.message ?? x).slice(0, 600))); page.on('console', (m) => { if (['error', 'warn', 'warning'].includes(m.type())) console.log('page:', m.text().slice(0, 300)) }); await page.goto(`http://127.0.0.1:${server.address().port}/`)
    const card = await page.evaluate((tier) => window.begin(tier), tier)
    console.log(card); if (opt.card && !card.toLowerCase().includes(opt.card.toLowerCase())) throw new Error(`this is not ${opt.card}`)
    return { page, close, rooms: await page.evaluate(() => window.looker()) }
  } catch (x) { await close(); throw x }
}
/** Every square metre of floor, those that lie together one after another, and the plate of the gong at each of its stops. */
const places = (page, only) => page.evaluate((only) => {
  const m = plan.MUSEUM, out = new Map(), waits = e.house.index.rooms; for (let x = -100; x < 100; x++) for (let z = -90; z < 160; z++) for (const s of m.spaces) { if (s.id === 'gong' || (only && !only.some((k) => s.id.startsWith(k))) || !s.out.holds(x + 0.5, z + 0.5, 0)) continue; for (const f of s.floors(x + 0.5, z + 0.5)) { const y = Math.round(f * 100) / 100, k = `${x},${z},${Math.round(y)}`; if (!out.has(k)) out.set(k, [x, z, y, null]) } }
  if (!only || only.includes('gong')) for (const s of plan.THE_GONG.stops) if (!waits[s.id]?.waits) for (let x = -10; x < 10; x++) for (let z = -10; z < 10; z++) { const r = Math.hypot(x + 0.5, z + 0.5); if (r > plan.PLAN.gong.table && r < plan.PLAN.gong.edge) out.set(`${s.id} ${x},${z}`, [x, z, s.y, s.id]) }
  const tile = ([x, z, y, on]) => [on ?? '', Math.round(y / 3), Math.floor(x / 8), Math.floor(z / 8)]; return [...out.values()].map((c) => [tile(c), c]).sort(([a], [b]) => a.reduce((n, v, i) => n || (v < b[i] ? -1 : v > b[i] ? 1 : 0), 0)).map(([, c]) => c)
}, only)
const only = opt.only?.split(',') ?? null, stampOf = (r) => [r.glb, r.far].map((f) => f?.match(/\.([0-9a-f]{8})\./)?.[1] ?? '').join('-')

async function make() {
  fs.mkdirSync(folder, { recursive: true }); const { page, close, rooms } = await open(), more = [], kept = path.join(folder, `${tier}.jsonl`), stamp = createHash('sha256').update(JSON.stringify(Object.entries(rooms).map(([id, r]) => [id, stampOf(r)]))).digest('hex').slice(0, 16)
  try {
    const rows = fs.existsSync(kept) ? fs.readFileSync(kept, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { const r = JSON.parse(l); return r.stamp === stamp ? [r] : [] } catch { return [] } }) : [], done = new Set(rows.map((r) => r.cell.join())), all = (await places(page, only)).slice(0, Number(opt.most ?? Infinity)), left = all.filter((c) => !done.has(c.join())); console.log(`${all.length} places, ${left.length} to look from`)
    const t0 = Date.now(), many = Math.max(1, Math.min(Number(opt['at-once'] ?? 1), Math.ceil(left.length / 24))), share = Math.ceil(left.length / many); let n = 0, told = 0
    // each browser has its own part of the building, so that rooms stay in it
    const walk = async (page, l) => { for (let i = 0; i < l.length; i += 12) {
      const { all: got, names, spent } = await page.evaluate((c) => asks(c), l.slice(i, i + 12)), say = (q) => q.map((n) => names[n]).filter((k) => !UNNAMED.some((u) => k.startsWith(`w|${u}`)))
      const lines = got.map((r) => ({ stamp, cell: r.cell, missed: r.missed, got: r.got.map((c) => ({ ...c, asked: say(c.asked), seen: say(c.seen), askedBelow: say(c.askedBelow), seenBelow: say(c.seenBelow) })) })); fs.appendFileSync(kept, lines.map((l) => JSON.stringify(l) + '\n').join('')); rows.push(...lines); n += got.length
      if (n >= told) { told = n + 120; const s = (Date.now() - t0) / 60000; console.log(`${n} of ${left.length}, ${s.toFixed(1)} min, about ${((s / n) * (left.length - n)).toFixed(0)} more; a look ${(spent.looks / (spent.n || 1)).toFixed(0)} ms, until all is here ${(spent.ready / (spent.n || 1)).toFixed(0)} ms; missed ${got.reduce((k, r) => k + r.missed, 0)}`) }
    } }
    while (more.length < many - 1) more.push(await open()); await Promise.all([page, ...more.map((m) => m.page)].map((p, k) => walk(p, left.slice(k * share, (k + 1) * share))))
    const wrong = rows.filter((r) => r.missed).length, ids = Object.keys(rooms), parts = new Map(), works = new Map(), floors = [], of = [], cells = new Map()
    for (const r of rows) for (const c of r.got) for (const k of [...c.asked, ...c.askedBelow]) { const [kind, own, name] = k.split('|'); if (kind === 'w') works.set(name, works.get(name) ?? works.size); else if (!parts.has(name)) { parts.set(name, parts.size); const n = ids.indexOf(own); of.push(n < 0 ? ids.push(own) - 1 : n) } }
    const number = (k) => { const [kind, , name] = k.split('|'); return kind === 'w' ? parts.size + works.get(name) : parts.get(name) }
    for (const r of rows) for (const c of r.got) { const y = c.on ? c.y : Math.round(c.y * 2) / 2, key = [c.x, c.z, y, c.on].join(); let k = cells.get(key); const f = c.floor === null ? 0 : floors.includes(c.floor) ? floors.indexOf(c.floor) + 1 : floors.push(c.floor); if (!k) cells.set(key, (k = { x: c.x, z: c.z, y: c.y, on: c.on, floor: f, own: false, sets: { asked: new Set(), seen: new Set(), askedBelow: new Set(), seenBelow: new Set() } })); k.own ||= c.own && !r.missed; for (const s of ['asked', 'seen']) c[s].forEach((v) => k.sets[s].add(number(v))); if (k.floor === f) for (const s of ['askedBelow', 'seenBelow']) c[s].forEach((v) => k.sets[s].add(number(v))); else { k.floor = 0; k.sets.askedBelow.clear(); k.sets.seenBelow.clear() } }
    // a place that was only grazed from beside it, or where something was missing, tells its neighbours what it saw and hides nothing itself
    const list = [...cells.values()].map((c) => ({ x: c.x, z: c.z, y: c.y, on: c.on, floor: c.floor, asked: c.own ? [...c.sets.asked] : [], seen: [...c.sets.seen], askedBelow: c.own ? [...c.sets.askedBelow] : [], seenBelow: [...c.sets.seenBelow] }))
    const head = { tier, rooms: ids.map((id) => [id, stampOf(rooms[id.replace(/-far$/, '')])]), parts: [...parts.keys()], of, works: [...works.keys()], floors }, bytes = Buffer.from(await page.evaluate(([h, l]) => Array.from(unseen.packed(h, l)), [head, list])), zipped = gzipSync(bytes, { level: 9 }), name = `unseen-${tier}.${createHash('sha256').update(zipped).digest('hex').slice(0, 8)}.bin`, says = path.join(root, 'src/metal/world/unseen.json')
    for (const f of fs.readdirSync(path.join(pub, 'world'))) if (f.startsWith(`unseen-${tier}.`)) fs.rmSync(path.join(pub, 'world', f)); fs.writeFileSync(path.join(pub, 'world', name), zipped); fs.writeFileSync(says, JSON.stringify({ ...JSON.parse(fs.readFileSync(says, 'utf8')), [tier]: `/world/${name}` }, null, 2) + '\n')
    const mean = (k) => (list.reduce((n, c) => n + c[k].length, 0) / list.length).toFixed(0); console.log(`${name}: ${zipped.length} bytes, ${list.length} places, ${parts.size} parts, ${works.size} works; of ${mean('asked')} asked ${mean('seen')} are seen; ${wrong} places where something was missing`)
  } finally { await Promise.all([close, ...more.map((m) => m.close)].map((f) => f())) }
}
async function prove() {
  fs.mkdirSync(folder, { recursive: true }); const { page, close } = await open()
  try {
    let seed = Number(opt.seed ?? 1); const lot = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff }, stops = await page.evaluate(() => plan.THE_GONG.stops.filter((s) => !e.house.index.rooms[s.id]?.waits).map((s) => s.id)), all = (await places(page, only)).slice(0, Number(opt.most ?? Infinity)), n = Number(opt.poses ?? 3000), l = []
    // ten poses about one spot, so that the rooms do not have to come anew for each
    for (let k = 0; k < n; k += 10) { const [x, z, y, on] = all[Math.floor(lot() * all.length)]; for (let i = 0; i < 10; i++) l.push([x + lot() * (i ? 3 : 1) - (i ? 1 : 0), z + lot() * (i ? 3 : 1) - (i ? 1 : 0), y, on ?? stops[Math.floor(lot() * stops.length)], lot() * 360, lot() * 120 - 60, [1.15, 1.62, 1.84][Math.floor(lot() * 3)], Math.floor(lot() * 24)]) }
    await page.evaluate(() => e.house.learn()); const out = []; for (let i = 0; i < l.length; i += 10) { out.push(...(await page.evaluate((p) => compares(p), l.slice(i, i + 10)))); if (i % 200 === 0) console.log(`${i + 10} of ${l.length}, wrong so far ${out.filter((r) => r.differ > r.noise).length}`) }
    const drawn = out.filter((r) => !r.skipped), wrong = drawn.filter((r) => r.differ > r.noise).sort((a, b) => b.differ - a.differ), knows = drawn.filter((r) => r.knows), mean = (l, k) => (l.reduce((a, r) => a + r[k], 0) / (l.length || 1)).toFixed(0)
    fs.writeFileSync(path.join(folder, `${tier}-proof.json`), JSON.stringify({ drawn: drawn.length, skipped: out.length - drawn.length, knows: knows.length, wrong, all: drawn }, null, 1)); console.log(`${drawn.length} poses drawn, ${out.length - drawn.length} skipped, the table knew ${knows.length}; calls ${mean(knows, 'whole')} without it, ${mean(knows, 'calls')} with it; wrong: ${wrong.length}`)
    for (const r of wrong.slice(0, 20)) console.log(`${r.differ} points (noise ${r.noise}) in ${r.zone}, ${r.pose.map((v) => (typeof v === 'number' ? +v.toFixed(2) : v)).join(' ')}`); if (wrong.length || knows.length < drawn.length / 3) process.exitCode = 1
  } finally { await close() }
}
if (!folder || !['make', 'prove', 'page'].includes(what)) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]); process.exitCode = 1 } else await (what === 'make' ? make() : what === 'prove' ? prove() : pageScript().then((b) => { fs.mkdirSync(folder, { recursive: true }); fs.writeFileSync(path.join(folder, 'unseen-app.js'), b) }))
