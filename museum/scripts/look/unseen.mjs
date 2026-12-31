/**
 * What cannot be seen from where: the table by which the museum leaves out what stands behind walls (src/metal/engine/unseen.ts). It is looked up in the finished rooms themselves, by the graphics chip, never in a list of doors.
 *   node scripts/look/unseen.mjs make  <folder> [--tier high] [--part 3/20] [--only round,mouth] [--most 60] [--at-once 3]   looks from every place, or from its share of them, and writes <folder>/<tier>….jsonl as it goes: started again it goes on from there
 *   node scripts/look/unseen.mjs make  <folder> --forms […]   once more from every place in the folder that saw the great hull in its form for afar, now with the full one, which follows it in a walk: <tier>…-forms.jsonl. Both looks count. `prove --forms`: poses with the full one
 *   node scripts/look/unseen.mjs join  <folder> [--tier high]   all <tier>….jsonl of the folder together: public/world/unseen-<tier>.<hash>.bin and src/metal/world/unseen.json. A `make` without --part does this itself
 *   node scripts/look/unseen.mjs prove <folder> [--tier high] [--part 3/20] [--poses 3000] [--seed 1] [--only …]   draws poses by lot with the table and without it, and counts the dots that differ: <folder>/<tier>…-proof.json, red if in a single pose more than three do, or two that touch. `--tier medium --table high`: whether the table of High holds for Medium too, for the rooms have the same files on every step; it is entered for Medium only if nothing is wrong. Before it the same picture is drawn twice without the table; it has to be the same. `--view 640x400` is for machines without a card. `--why 5`: for five wrong poses the things that bring the dots back, by name, and whether the look itself sees them from there
 *   node scripts/look/unseen.mjs fetch <folder> --from https://…   the files of all rooms and works, once, into public/, for machines that have none; the largest file of each work is left out, for the others do for this
 *   node scripts/look/unseen.mjs page  <folder>   only the page's own script, unseen-app.js, to try it in a browser elsewhere
 * `--from https://…`: what does not lie in public/ is fetched there. `--kept`: a file that is missing ends the run, but for the largest of a work. `--size`: points across one of the six pictures of a look. `--card nvidia`: stops if it is another card.
 * `--at-once`: so many browsers share the places; each needs about 3.5 GB of the graphics card. Every tier needs a table of its own, for its rooms come in other forms: without one it draws everything.
 * The table has to be made again when rooms change: until then every place that sees a changed room is drawn whole.
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), need = createRequire(path.join(root, 'package.json')), words = process.argv.slice(2), opt = {}, files = []
for (let i = 0; i < words.length; i++) if (words[i] === '--kept' || words[i] === '--forms') opt[words[i].slice(2)] = true; else if (words[i].startsWith('--')) opt[words[i].slice(2)] = words[++i]; else files.push(words[i])
const [what, folder] = files, tier = opt.tier ?? 'high', pub = path.join(root, 'public'), at = (p) => path.join(root, p).replaceAll('\\', '/')
const [part, parts] = (opt.part ?? '1/1').split('/').map(Number), mine = opt.part ? `${tier}-${part}-of-${parts}` : tier
/** Works that are named in nothing this writes and fetched from nowhere. They are drawn always. */
const UNNAMED = ['02ec408b', '0d3ce81a']

/** In the page: the museum as it is, without its site. */
async function begin(tier, held = []) { window.PIECES = window.PIECES.filter((p) => !held.some((h) => p.id.startsWith(h) || String(p.model).includes(h))); const c = document.createElement('canvas'); document.body.style.cssText = 'width:100vw;height:100vh'; document.body.append(c); window.state.set({ tier, hour: 'day', pieces: window.PIECES, phase: 'loading' }); const e = (window.e = new window.Engine(c, tier)); e.fixedScale = true; await e.load(window.PIECES, () => {}); window.state.set({ phase: 'walk' }); e.film.stop(); const g = e.gl.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)
}
/** In the page: `cells`, places of one square metre; what was asked and what was seen of each. */
function looker(SIZE = 2048) {
  const { e, plan, unseen, THREE } = window, g = e.gl, G = g.getContext(), EYES = [1.15, 1.62, 1.84], names = new Map(), id = (k) => { let n = names.get(k); if (n === undefined) names.set(k, (n = names.size)); return n }
  const to = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4 }), cams = [[0, 0, -1, 0, 1, 0], [1, 0, 0, 0, 1, 0], [0, 0, 1, 0, 1, 0], [-1, 0, 0, 0, 1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, -1]].map((d) => { const c = new THREE.PerspectiveCamera(92, 1, e.camera.near, e.camera.far); c.userData.d = d; return c })
  const pool = [], tick = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r() }; c.port2.postMessage(0) })
  /** Everything a picture settles, without the picture: only where things are and which of their forms is due. */
  const draws = g.render, quiet = (dt) => { g.render = () => {}; try { e.frame(dt) } finally { g.render = draws } }
  /** The shape of a skin without what lights it: many times quicker, and every dot of a sheet counts as seen, its holes too. */
  const plain = new Map(), bare = (m) => { if (!m.isRawShaderMaterial || m.glslVersion !== THREE.GLSL3) return m; let p = plain.get(m); if (!p) { p = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: m.vertexShader, fragmentShader: 'precision mediump float;out vec4 o;void main(){o=vec4(1.);}', uniforms: m.uniforms, defines: { ...m.defines }, colorWrite: false }); p.uniformsGroups = m.uniformsGroups; plain.set(m, p) } p.side = m.side; p.polygonOffset = m.polygonOffset; p.polygonOffsetFactor = m.polygonOffsetFactor; p.polygonOffsetUnits = m.polygonOffsetUnits; return p }
  /** Whether one may see through it: then it hides nothing. */
  const open = (m) => m.transparent || !m.depthWrite || !m.isRawShaderMaterial || 'CUT' in (m.defines ?? {}) || m.fragmentShader.replace(/#ifdef FOLK[\s\S]*?#endif/g, '').replace(/if\(edge<\.02\)discard;/g, '').includes('discard')
  /** Everything that is drawn, by its name in the table; `soft`: it hides nothing, for it may move, open or be taken away. Only for whoever rides the gates of the shaft are shut, and hide. */
  const known = (aboard) => { const of = new Map(), soft = new Set(); for (const s of e.house.suites) for (const p of s.places) { const own = new Map(e.house.still(s, p).map((q) => [q.m, q.name])), gong = s.id === 'gong', shut = aboard ? p.gates.filter((q) => q.id && !e.gong.gateAt(q.id)).map((q) => q.node) : []; p.root.traverse((o) => { if (!o.isMesh && !o.isPoints && !o.isSprite) return; const m = o.name === unseen.DEEP ? o.parent : o, still = own.has(m); let up = m; while (up && !shut.includes(up)) up = up.parent; if (gong ? !aboard : !still && !up) soft.add(o); of.set(o, { k: still ? `p|${s.id}|${own.get(m)}` : `p|${s.id}|${unseen.short(`${s.id}|rest`)}`, gong }) }) }
    for (const q of e.works.all) q.root.traverse((o) => { soft.add(o); of.set(o, { k: `w|${q.piece.id}|${unseen.nameOfWork(q.piece.id, q.slot)}` }) }); return { of, soft } }
  async function look(aboard) {
    const { of, soft } = known(aboard), asked = [], draw = g.renderBufferDirect, E = e.camera.position.clone(), rt = g.getRenderTarget(), floor = e.house.floorAt(window.state.get().zone), name = floor ? e.house.floorId : null; let below = false
    g.renderBufferDirect = function (c, sc, geo, mat, o, gr) {
      if (sc !== e.scene) return draw.call(this, c, sc, geo, mat, o, gr); const k = of.get(o); if (!k) return; const copy = o.name === unseen.DEEP, own = copy ? o.parent.material : mat, loose = soft.has(o) || open(own); if ((k.gong || copy) && loose) return
      const m = copy ? mat : bare(mat), wrote = m.depthWrite, how = m.depthFunc; if (!copy) { m.depthWrite = !loose; m.depthFunc = THREE.LessEqualDepth }
      // the copy lies a little farther than the thing: either of them seen is enough
      if (k.gong) draw.call(this, c, sc, geo, m, o, gr); else { const q = pool.pop() ?? G.createQuery(); G.beginQuery(G.ANY_SAMPLES_PASSED, q); draw.call(this, c, sc, geo, m, o, gr); G.endQuery(G.ANY_SAMPLES_PASSED); asked.push([q, k.k, below]) }
      m.depthWrite = wrote; m.depthFunc = how
    }
    const placed = e.scene.matrixWorldAutoUpdate; let first = true /* nothing moves between two faces: it is placed once */
    try { for (const c of cams) { const d = c.userData.d; c.position.copy(E); c.up.set(d[3], d[4], d[5]); c.lookAt(E.x + d[0], E.y + d[1], E.z + d[2]); c.updateMatrixWorld(true); below = false; g.setRenderTarget(to); g.setClearColor(0, 1); g.clear(); g.render(e.scene, c); if (first) { first = false; e.scene.matrixWorldAutoUpdate = false }
      if (floor && d[1] !== 1) { below = true; e.works.mirrored(true); e.house.mirrored(true); e.polish.draw(e.scene, c, floor, SIZE, SIZE); e.works.mirrored(false); e.house.mirrored(false) } } } finally { g.renderBufferDirect = draw; e.scene.matrixWorldAutoUpdate = placed; g.setRenderTarget(rt) }
    G.flush(); const out = { asked: new Set(), seen: new Set(), askedBelow: new Set(), seenBelow: new Set(), floor: name }
    for (const [q, k, under] of asked) { while (!G.getQueryParameter(q, G.QUERY_RESULT_AVAILABLE)) await tick(); const n = id(k); out[under ? 'askedBelow' : 'asked'].add(n); if (G.getQueryParameter(q, G.QUERY_RESULT)) out[under ? 'seenBelow' : 'seen'].add(n); pool.push(q) }
    return out
  }
  /** What of all that is in sight from here has no shape yet. Pictures are not waited for: they hide nothing, and where the memory is full they never end. */
  const lacks = () => { const h = e.house, sees = e.sees(window.state.get().zone), l = h.suites.filter((s) => s.state !== 'here' && s.places.some((p) => h.seen(s, p, sees, e.sight))).map((s) => s.id); if (h.bare(sees, e.sight)) l.push('rooms'); if (e.works.bare(sees)) l.push('works'); if (e.post.shut !== 1) l.push('cover'); if (window.forms) for (const s of h.suites) if (s.far && h.isHull(s.far) && h.bridgeIn(e.sight) && s.far.state !== 'here') { l.push(s.far.id); if (s.far.state === 'away') void h.bring(s.far) } if (!h.entire) l.push('middle forms'); if (!h.suites.some((s) => s.state === 'here' && s.places.some((p) => p.root.visible))) l.push('all'); return l }
  const wait = async (f = e.frame.bind(e)) => { const t0 = performance.now(); let k = 0; while (lacks().length) { if (performance.now() - t0 > 180000) { console.warn('not here', window.state.get().zone, lacks().join(' ')); return false } const sees = e.sees(window.state.get().zone); e.works.stream(sees, 6); e.house.stream(sees, e.sight); if (++k % 8 === 0) { f(0.02); e.house.aim() } await new Promise((r) => setTimeout(r, 15)) } if (k) f(0.02); return true }
  const fresh = (x) => ({ ...x, own: false, asked: new Set(), seen: new Set(), askedBelow: new Set(), seenBelow: new Set() })
  const add = (c, r) => { for (const k of ['asked', 'seen']) r[k].forEach((v) => c[k].add(v)); if (r.floor === c.floor) for (const k of ['askedBelow', 'seenBelow']) r[k].forEach((v) => c[k].add(v)); else { c.floor = null; c.askedBelow.clear(); c.seenBelow.clear() } }
  /** `cell`: [x, z, y, how, spots]. How: null, or the stop of the gong if one stands on it, or 'goes' while it is under way: then the whole plate is one place. Spots: [across, along, eye]. */
  window.asks = async (cells) => {
    const all = [], spent = { ready: 0, looks: 0, n: 0 }; e.veils = 'never'
    for (const [cx, cz, y, how, spots] of cells) {
      const got = new Map(), goes = how === 'goes', aboard = how !== null, stops = plan.THE_GONG.stops, near = stops.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a)); let missed = 0
      for (const [i, [dx, dz, h]] of spots.entries()) {
        // its gate stands open for whoever is not on it; under way they are all shut, and both the storeys above and those below are asked
        if (goes) Object.assign(e.gong, { state: 'moving', y, v: 0, dy: 0, gate: 0, after: null, to: i % 2 ? stops.length - 1 : 0, at: i % 2 ? 0 : stops.length - 1 }); else e.gong.set(aboard ? how : near.id)
        const t0 = performance.now(); e.visitor.place(cx + dx, cz + dz, 0, 0, y); quiet(1e-4); const here = await wait(quiet); if (goes) { e.gong.y = y; e.gong.state = 'moving' } e.visitor.eye = h; quiet(1e-4); spent.ready += performance.now() - t0; if (!here) { missed++; continue }
        const p = e.camera.position, on = e.gong.aboard({ x: p.x, y: p.y - h, z: p.z }); if (on !== aboard || Math.abs(p.y - y - h) > 0.7 || Math.hypot(p.x - cx - dx, p.z - cz - dz) > 1.2 || (!goes && (Math.floor(p.x) !== cx || Math.floor(p.z) !== cz))) continue /* where nobody can stand: whoever is set down there stands in another place, which has looks of its own */
        const t1 = performance.now(), tall = e.post.scene.height; /* which form of a room stands there goes by the lines of the screen: phones, laptops and large screens in turn, for the forms do not hide the same */ e.post.scene.height = [500, 1080, 2160][(((cx + 2 * cz + i) % 3) + 3) % 3]; e.visitor.eye = h; quiet(1e-4); const r = await look(aboard); e.post.scene.height = tall; spent.looks += performance.now() - t1; spent.n++; const X = goes ? 0 : Math.floor(p.x), Z = goes ? 0 : Math.floor(p.z), key = `${X},${Z}`; let c = got.get(key); if (!c) got.set(key, (c = fresh({ x: X, z: Z, y: aboard ? e.gong.y : p.y - h, on: goes ? 2 : aboard ? 1 : 0, floor: r.floor }))); if (goes || (X === cx && Z === cz)) c.own = true; add(c, r)
      }
      all.push({ cell: [cx, cz, y, how], missed, got: [...got.values()].map((c) => ({ ...c, y: Math.round(c.y * 100) / 100, asked: [...c.asked], seen: [...c.seen], askedBelow: [...c.askedBelow], seenBelow: [...c.seenBelow] })) })
    }
    return { all, names: [...names.keys()], spent }
  }
  /** What each picture of one pose begins with. */
  let held = null
  const W = () => G.drawingBufferWidth, shot = () => { const w = W(), h = G.drawingBufferHeight, b = new Uint8Array(w * h * 4); if (held) { e.visitor.eye = held.eye /* it rises to the visitor's own height, half a millimetre with each picture */; e.u.uTime.value = held.time; if (held.gong) Object.assign(e.gong, held.gong) } e.frame(1e-4) /* not 0: the eye would rise at once */; G.bindFramebuffer(G.FRAMEBUFFER, null); G.readPixels(0, 0, w, h, G.RGBA, G.UNSIGNED_BYTE, b); g.resetState(); return b }
  const unlike = (a, b) => { const l = new Set(); for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 3 || Math.abs(a[i + 1] - b[i + 1]) > 3 || Math.abs(a[i + 2] - b[i + 2]) > 3) l.add(i / 4); return l }
  /** Dots that differ and touch: then something is lacking, however small. */
  const touch = (l) => { const w = W(); let n = 0; for (const i of l) if ([i + 1, i + w - 1, i + w, i + w + 1].some((k) => l.has(k))) n++; return n }
  /* what turns goes by the time of the day, so that all visitors see it alike: both clocks stand */ const clock = performance.now, day = Date.now, stop = () => { const t = clock.call(performance), d = day.call(Date); performance.now = () => t; Date.now = () => d }, go = () => { delete performance.now; Date.now = day }
  /** Only these of the things the table hides are hidden, for a while: numbers, the works' among them. Null: all of them. */
  const only = (set) => { const t = e.house.unseen; delete t.hidden; if (set) { const own = t.hidden.bind(t), cut = (l) => new Set([...l].filter((n) => set.has(n))); let was = null, out = null; t.hidden = (...a) => { const h = own(...a); if (!h) return h; if (h !== was) { was = h; out = { ...h, eye: cut(h.eye), below: cut(h.below) } } return out } } }
  /** What brings the dots back: the hidden things are parted in halves as long as a half still changes the picture. */
  const culprits = (a) => {
    const t = e.house.unseen, h = e.house.veil, told = []; if (!h) return []; let left = 160; const parts = t.head.parts.length, names = [...t.head.parts, ...t.head.works]
    const lack = (l) => { only(new Set(l)); left--; return unlike(a, shot()) }, go = (l) => { if (!l.length || left < 0 || told.length > 11) return; const d = lack(l); if (d.size <= 3 && !touch(d)) return; if (l.length === 1) { told.push([l[0], d.size]); return } const m = l.length >> 1; go(l.slice(0, m)); go(l.slice(m)) }
    go([...new Set([...h.eye, ...h.below])].sort((x, y) => x - y)); only(null)
    return told.map(([n, dots]) => {
      const name = names[n], q = { name, dots, eye: h.eye.has(n), below: h.below.has(n) }; if (n >= parts) { const w = e.works.all.find((k) => unseen.nameOfWork(k.piece.id, k.slot) === name); return { ...q, work: w?.piece.id, form: w && (w.full ? 'full' : w.near ? 'near' : 'far') } }
      for (const s of e.house.suites) for (const p of s.places) for (const k of e.house.still(s, p)) if (k.name === name && (!q.room || k.m.visible)) { const i = p.cells.findIndex((c) => c.lists.some((l) => l.includes(k.m))), c = p.cells[i]; Object.assign(q, { room: s.id, mesh: k.m.name, material: k.m.material.name, cell: c && `${c.id} form ${c.at} of ${c.lists.length}`, whole: !!p.veiled, points: k.m.geometry.getAttribute('position')?.count }) } if (!q.room && unseen) q.room = e.house.suites.find((s) => unseen.short(`${s.id}|rest`) === name)?.id + ' (rest)'; return q
    })
  }
  /** `pose`: [x, z, y, stop, yaw, pitch, eye, how long its doors had]. `most`: for so many wrong poses it is said what brings the dots back, and whether the look sees it from that very point. */
  window.compares = async (poses, most = 0) => {
    const out = []; for (const [x, z, y, at, yaw, pitch, eye, steps] of poses) {
      const pose = [x, z, y, at, yaw, pitch, eye, steps]; e.veils = 'never'; const l = plan.THE_GONG.stops.length - 1, goes = at === 'up' || at === 'down' ? { state: 'moving', y, v: 0, dy: 0, gate: 0, after: null, to: at === 'up' ? l : 0, at: at === 'up' ? 0 : l } : null, sets = () => { if (goes) Object.assign(e.gong, goes) }
      if (goes) sets(); else if (at) e.gong.set(at); e.visitor.place(x, z, yaw, pitch, y); quiet(1e-4); if (!(await wait((d) => { sets(); quiet(goes ? 1e-4 : d); sets() } /* nothing is drawn before all is here: on a machine without a card that took minutes */))) { out.push({ pose, skipped: 'not all is here' }); continue }
      // as a visitor has them: the works close by in their finer shape. Asked for as in a walk: behind a cover only the light ones are
      for (const t0 = performance.now(); e.works.owing() && performance.now() - t0 < 12000; ) { const sees = e.sees(window.state.get().zone); e.works.stream(sees); e.house.stream(sees, e.sight); sets(); quiet(1e-4); await new Promise((r) => setTimeout(r, 15)) }
      sets(); e.visitor.place(x, z, yaw, pitch, y); for (let k = 0; k < steps && !goes; k++) quiet(0.05); e.visitor.eye = eye; quiet(1e-4); sets(); quiet(0) /* the light of the eye is settled at once */; sets(); e.visitor.eye = eye; quiet(1e-4)
      // the control: the clock stands still, and the same picture is drawn without the table until it is the same twice
      let a, noise = 0, tries = 0; held = { eye, time: e.u.uTime.value, gong: goes }; stop(); try { a = shot(); for (; tries < 40; tries++) { const c = shot(); noise = unlike(a, c).size; a = c; if (!noise) break; if (tries > 8) { /* a picture that has just come: let the rest come as well */ delete performance.now; await new Promise((r) => setTimeout(r, 40)); const t = clock.call(performance); performance.now = () => t } }
        const whole = e.stats.calls; e.veils = 'always'; const b = shot(), calls = e.stats.calls, knows = !!e.house.veil, lack = unlike(a, b); e.veils = 'never'; const after = unlike(a, shot()).size, p = e.camera.position, zone = window.state.get().zone
        const row = { pose, eye: p.toArray().map((v) => +v.toFixed(2)), zone, knows, noise, tries, after, differ: lack.size, touch: touch(lack), where: [...lack].slice(0, 6).map((i) => [i % W(), Math.floor(i / W())]), whole, calls }; if (noise || after) row.moves = { rooms: e.house.idle, works: e.works.idle, entire: e.house.entire, owing: e.works.owing(), expo: e.expo, weather: e.weather.settled(window.state.get().rain, window.state.get().storm), hours: e.hours.settled(window.state.get().hour), gong: e.gong.state, time: e.u.uTime.value }; out.push(row)
        if (most > 0 && !after && !noise && (row.differ > 3 || row.touch)) {
          most--; e.veils = 'always'; const why = culprits(a); e.veils = 'never'; shot(); const aboard = e.gong.aboard({ x: p.x, y: p.y - e.visitor.eye, z: p.z }), r = await look(aboard), byId = [...names.keys()], sees = (set, n) => [...set].some((k) => byId[k].endsWith(`|${n}`))
          row.why = why.map((q) => ({ ...q, asked: sees(r.asked, q.name), looked: sees(r.seen, q.name), lookedBelow: sees(r.seenBelow, q.name), /* metres to the nearest place that sees it */ metres: ((t, n) => (n === undefined ? null : t.nearest(n, p.x, p.y, p.z, aboard ? e.gong.y : null, !!goes)))(e.house.unseen, e.house.unseen.number(q.name)) }))
        }
      } finally { go(); held = null }
    } return out
  }
  /** The form for afar of the great hull: it stands there first, and the full one follows as soon as nothing else is wanted. */
  window.hulls = () => e.house.suites.filter((s) => s.far && e.house.isHull(s.far)).map((s) => s.id)
  return e.house.index.rooms
}

const coming = new Map(), bytes = {}, lost = []
/** A file that is not here, from the site that is open: once, whole, and then it lies where the others lie. */
const fetched = (u, f) => { let p = coming.get(u); if (!p) coming.set(u, (p = (async () => { for (let k = 0; ; k++) { try { const a = await fetch(opt.from + u, { signal: AbortSignal.timeout(180000) }); if (a.status === 404) throw Object.assign(new Error(`${u}: 404`), { none: true }); if (!a.ok) throw new Error(`${u}: ${a.status}`); const b = Buffer.from(await a.arrayBuffer()); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(`${f}.part`, b); fs.renameSync(`${f}.part`, f); const kind = path.extname(f); bytes[kind] = (bytes[kind] ?? 0) + b.length; return } catch (x) { if (x.none || k > 3) throw x; await new Promise((r) => setTimeout(r, 2000 * (k + 1))) } } })())); return p }
async function pageScript() {
  const esbuild = need('esbuild')
  const entry = `import * as THREE from 'three'\nimport { Engine } from '${at('src/metal/engine/engine')}'\nimport * as state from '${at('src/metal/engine/state')}'\nimport * as plan from '${at('src/metal/world/plan')}'\nimport * as own from '${at('src/metal/engine/unseen')}'\nimport { DEEP } from '${at('src/metal/engine/deep')}'\nimport { PIECES } from '${at('src/metal/world/collection')}'\nObject.assign(window, { THREE, Engine, state, plan, PIECES, unseen: { ...own, DEEP }, looker: ${looker}, begin: ${begin} })`
  return (await esbuild.build({ stdin: { contents: entry, resolveDir: root, loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', loader: { '.wasm': 'binary' }, define: { 'process.env.NODE_ENV': '"production"', 'import.meta.url': 'document.baseURI' /* what a script asks for beside itself is asked of this server */ }, jsx: 'automatic', logLevel: 'error', alias: { '@': at('src') } })).outputFiles[0].contents
}
async function open() {
  const app = await pageScript(), puppeteer = (await import(pathToFileURL(need.resolve('puppeteer-core')).href)).default
  const KIND = { '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.png': 'image/png' }
  const handle = (q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:hidden;background:#000}canvas{display:block}</style><body><script src="/unseen-app.js"></script>') }
    if (u === '/unseen-app.js') { r.writeHead(200, { 'content-type': KIND['.js'] }); return r.end(app) }
    if (u.startsWith('/market/') && u.endsWith('.bin')) { const own = path.normalize(path.join(root, 'src/metal', u)); if (own.startsWith(path.join(root, 'src/metal/market') + path.sep) && fs.existsSync(own)) { r.writeHead(200, { 'content-type': 'application/octet-stream' }); return fs.createReadStream(own).pipe(r) } }
    const f = path.normalize(path.join(pub, u)); if (UNNAMED.some((h) => u.includes(h))) { r.writeHead(404); return r.end() }
    if (opt.kept && /^\/(rooms|skins|pieces)\//.test(u) && !fs.existsSync(f)) { if (!u.endsWith('.full.glb') && !u.endsWith('.rest.glb')) { console.log(`missing: ${u}`); lost.push(u) } r.writeHead(404); return r.end() }
    if (opt.from && f.startsWith(pub + path.sep) && !fs.existsSync(f)) { fetched(u, f).then(() => r.headersSent || handle(q, r), () => { r.writeHead(404); r.end() }); return }
    if (!f.startsWith(pub + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end() }
    const size = fs.statSync(f).size, part = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? ''), head = { 'content-type': KIND[path.extname(f)] ?? 'application/octet-stream', 'accept-ranges': 'bytes' }
    if (part) { const a = Number(part[1]), b = Math.min(size - 1, part[2] ? Number(part[2]) : size - 1); r.writeHead(206, { ...head, 'content-range': `bytes ${a}-${b}/${size}`, 'content-length': b - a + 1 }); return fs.createReadStream(f, { start: a, end: b }).pipe(r) }
    r.writeHead(200, { ...head, 'content-length': size }); fs.createReadStream(f).pipe(r)
  }, server = http.createServer(handle)
  await new Promise((k) => server.listen(0, '127.0.0.1', k)); const kept = fs.mkdtempSync(path.join(path.resolve(folder), 'chrome-'))
  const browser = await puppeteer.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), headless: true, userDataDir: kept, protocolTimeout: 3600000, defaultViewport: (([width, height]) => ({ width, height }))((opt.view ?? '1280x800').split('x').map(Number)), args: ['--ignore-gpu-blocklist', '--mute-audio', '--disable-frame-rate-limit', '--disable-gpu-vsync', ...(process.env.CI ? ['--no-sandbox', '--disable-dev-shm-usage', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] : [])] })
  const close = async () => { await browser.close(); server.close(); fs.rmSync(kept, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  try {
    const page = await browser.newPage(); page.on('pageerror', (x) => { process.exitCode = 1; console.log('WRONG error:', String(x.message ?? x).slice(0, 600)) }); page.on('console', (m) => { if (['error', 'warn', 'warning'].includes(m.type())) console.log('page:', m.text().slice(0, 300)) }); await page.goto(`http://127.0.0.1:${server.address().port}/`)
    const card = await page.evaluate(([tier, held]) => window.begin(tier, held), [tier, UNNAMED])
    console.log(card); if (opt.card && !card.toLowerCase().includes(opt.card.toLowerCase())) throw new Error(`this is not ${opt.card}`)
    return { page, close, rooms: await page.evaluate(([size, forms]) => { window.forms = forms; return window.looker(size) }, [Number(opt.size ?? 2048), !!opt.forms]) }
  } catch (x) { await close(); throw x }
}
/** Every square metre of floor with the spots to look from, those that lie together one after another; the plate of the gong at each of its stops; and the plate under way, for every metre of the shaft. */
const places = (page, only) => page.evaluate((only) => {
  const m = plan.MUSEUM, out = new Map(), EYES = [1.15, 1.62, 1.84], form = plan.PLAN.gong, stops = plan.THE_GONG.stops
  for (let x = -100; x < 100; x++) for (let z = -90; z < 160; z++) for (const s of m.spaces) { if (s.id === 'gong' || (only && !only.some((k) => s.id.startsWith(k))) || !s.out.holds(x + 0.5, z + 0.5, 0)) continue; for (const f of s.floors(x + 0.5, z + 0.5)) { const y = Math.round(f * 100) / 100, k = `${x},${z},${Math.round(y)}`; if (!out.has(k)) out.set(k, [x, z, y, null]) } }
  if (!only || only.includes('gong')) for (const s of stops) for (let x = -10; x < 10; x++) for (let z = -10; z < 10; z++) { const r = Math.hypot(x + 0.5, z + 0.5); if (r > form.table && r < form.edge) out.set(`${s.id},${x},${z}`, [x, z, s.y, s.id]) }
  // its middle and one corner, each at another height of the eye: the other three corners are those of the places beside it, or its own where there is none. The table joins a place with the eight round it: some twenty looks at all three heights, none farther than 0.7 m from the next
  const there = (x, z, y, on) => (on ? out.has(`${on},${x},${z}`) : [0, -1, 1].some((d) => out.has(`${x},${z},${Math.round(y) + d}`)))
  const l = [...out.values()].map(([x, z, y, on]) => { const eye = (k) => EYES[(((x * 2 + z + k) % 3) + 3) % 3], spots = [[0.5, 0.5, eye(1)], [0.04, 0.04, eye(0)]]; if (!there(x + 1, z, y, on)) spots.push([0.96, 0.04, eye(1)]); if (!there(x, z + 1, y, on)) spots.push([0.04, 0.96, eye(2)]); if (!there(x + 1, z + 1, y, on)) spots.push([0.96, 0.96, eye(0)]); return [x, z, y, on, spots] })
  const tile = ([x, z, y, on]) => [on ?? '', Math.round(y / 3), Math.floor(x / 8), Math.floor(z / 8)], sorted = l.map((c) => [tile(c), c]).sort(([a], [b]) => a.reduce((n, v, i) => n || (v < b[i] ? -1 : v > b[i] ? 1 : 0), 0)).map(([, c]) => c)
  if (!only || only.includes('rides')) { const low = Math.min(...stops.map((s) => s.y)), high = Math.max(...stops.map((s) => s.y)); for (let y = low; y <= high; y++) { const spots = []; for (const r of [5, 7, 9.1]) for (let k = 0, n = Math.round((2 * Math.PI * r) / 2); k < n; k++) { const a = ((k + (y % 2) / 2) / n) * 2 * Math.PI; spots.push([Math.cos(a) * r, Math.sin(a) * r, EYES[spots.length % 3]]) } sorted.push([0, 0, y, 'goes', spots]) } }
  return sorted
}, only)
const only = opt.only?.split(',') ?? null, stampOf = (r) => [r.glb, r.far, ...(r.rings ? [r.rings.glb] : [])].map((f) => f?.match(/\.([0-9a-f]{8})\./)?.[1] ?? '').join('-'), index = () => JSON.parse(fs.readFileSync(path.join(pub, 'rooms/index.json'), 'utf8')).rooms
const stamp = () => createHash('sha256').update(JSON.stringify([tier, ...Object.entries(index()).map(([id, r]) => [id, stampOf(r)])])).digest('hex').slice(0, 16)
const lines = (f, own) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { const r = JSON.parse(l); return r.stamp === own ? [r] : [] } catch { return [] } })
/** The i-th of n shares, each in one piece. */
const share = (l, i, n) => l.slice(Math.round(((i - 1) * l.length) / n), Math.round((i * l.length) / n))

async function fetchAll() {
  const works = Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'scripts/deploy/works.json'), 'utf8')).files).filter((f) => !f.endsWith('.full.glb') && !f.endsWith('.rest.glb')).map((f) => `/pieces/${f}`)
  const all = [...new Set([...fs.readFileSync(path.join(pub, 'rooms/index.json'), 'utf8').matchAll(/"(\/(?:rooms|skins)\/[^"]+)"/g)].map((m) => m[1])), ...works].filter((u) => !UNNAMED.some((h) => u.includes(h))), none = []; let i = 0
  await Promise.all(Array.from({ length: 16 }, async () => { while (i < all.length) { const u = all[i++], f = path.join(pub, u); if (!fs.existsSync(f)) await fetched(u, f).catch((x) => { if (!x.none) throw x; none.push(u) }) } }))
  console.log(`${all.length} files; MB fetched:`, JSON.stringify(Object.fromEntries(Object.entries(bytes).map(([k, v]) => [k, Math.round(v / 1e6)]))), `; not there: ${none.length} ${none.slice(0, 5).join(' ')}`)
}
async function make() {
  fs.mkdirSync(folder, { recursive: true }); const { page, close } = await open(), more = [], kept = path.join(folder, `${mine}${opt.forms ? '-forms' : ''}.jsonl`), own = stamp()
  try {
    // what lies in the folder already was looked from: also what another share did
    const had = fs.readdirSync(folder).filter((f) => f.startsWith(`${tier}`) && f.endsWith('.jsonl')).flatMap((f) => lines(path.join(folder, f), own)), done = new Set(had.filter((r) => !r.missed && !!r.forms === !!opt.forms).map((r) => r.cell.join()))
    const hulls = opt.forms ? (await page.evaluate(() => hulls())).map((id) => `p|${id}|`) : [], again = new Set(hulls.length ? had.filter((r) => !r.forms && r.got.some((c) => [...c.seen, ...c.seenBelow].some((k) => hulls.some((h) => k.startsWith(h))))).map((r) => r.cell.join()) : [])
    const all = share((await places(page, only)).filter((c) => !opt.forms || again.has(c.slice(0, 4).join())).slice(0, Number(opt.most ?? Infinity)), part, parts), left = all.filter((c) => !done.has(c.slice(0, 4).join())); console.log(`${all.length} places, ${left.length} to look from`)
    const looks = (l) => l.reduce((n, c) => n + c[4].length, 0), t0 = Date.now(), until = opt.minutes ? t0 + opt.minutes * 60000 : Infinity, many = Math.max(1, Math.min(Number(opt['at-once'] ?? 1), Math.ceil(left.length / 24))), sum = looks(left); let n = 0, m = 0, told = 0, missed = 0
    // each browser has its own part of the building, so that rooms stay in it
    const walk = async (page, l) => { for (let i = 0; i < l.length && Date.now() < until;) {
      if (lost.length) throw new Error(`${lost.length} files are missing`)
      const some = [l[i++]]; while (i < l.length && looks(some) < 48) some.push(l[i++])
      const { all: got, names, spent } = await page.evaluate((c) => asks(c), some), say = (q) => q.map((n) => names[n]).filter((k) => !UNNAMED.some((u) => k.startsWith(`w|${u}`)))
      fs.appendFileSync(kept, got.map((r) => JSON.stringify({ stamp: own, ...(opt.forms && { forms: true }), cell: r.cell, missed: r.missed, got: r.got.map((c) => ({ ...c, asked: say(c.asked), seen: say(c.seen), askedBelow: say(c.askedBelow), seenBelow: say(c.seenBelow) })) }) + '\n').join('')); n += got.length; m += looks(some); missed += got.filter((r) => r.missed).length
      if (Date.now() - told > 30000 || n === left.length) { told = Date.now(); const s = (told - t0) / 60000; console.log(`${n} of ${left.length}, ${s.toFixed(1)} min, about ${((s / m) * (sum - m)).toFixed(0)} more; a look ${(spent.looks / (spent.n || 1)).toFixed(0)} ms, until all is here ${(spent.ready / looks(some)).toFixed(0)} ms; places where something was missing ${missed}`) }
    } }
    while (more.length < many - 1) more.push(await open()); await Promise.all([page, ...more.map((q) => q.page)].map((p, k) => walk(p, share(left, k + 1, many))))
    console.log('fetched, MB:', JSON.stringify(Object.fromEntries(Object.entries(bytes).map(([k, v]) => [k, Math.round(v / 1e6)])))); if (n < left.length) { console.log(`${left.length - n} are left`); process.exitCode = 1 }
  } finally { await Promise.all([close, ...more.map((q) => q.close)].map((f) => f())) }
  if (!opt.part && !process.exitCode) await join()
}
async function join() {
  const own = stamp(), rooms = index(), rows = fs.readdirSync(folder).filter((f) => f.startsWith(tier) && f.endsWith('.jsonl')).flatMap((f) => lines(path.join(folder, f), own)); if (!rows.length) throw new Error(`nothing in ${folder} is of these rooms`)
  // a place looked from twice, for something was missing: the whole look counts
  const whole = new Set(rows.filter((r) => !r.missed).map((r) => r.cell.join())), wrong = new Set(rows.map((r) => r.cell.join()).filter((k) => !whole.has(k))).size, ids = Object.keys(rooms), names = new Map(), works = new Map(), floors = [], of = [], cells = new Map()
  for (const r of rows) for (const c of r.got) for (const k of [...c.asked, ...c.askedBelow]) { const [kind, room, name] = k.split('|'); if (kind === 'w') works.set(name, works.get(name) ?? works.size); else if (!names.has(name)) { names.set(name, names.size); const n = ids.indexOf(room); of.push(n < 0 ? ids.push(room) - 1 : n) } }
  const number = (k) => { const [kind, , name] = k.split('|'); return kind === 'w' ? names.size + works.get(name) : names.get(name) }
  for (const r of rows) for (const c of r.got) { const y = c.on ? c.y : Math.round(c.y * 2) / 2, key = [c.x, c.z, y, c.on].join(), f = c.floor === null ? 0 : floors.includes(c.floor) ? floors.indexOf(c.floor) + 1 : floors.push(c.floor); let k = cells.get(key); if (!k) cells.set(key, (k = { x: c.x, z: c.z, y: c.y, on: c.on, floor: f, own: false, sets: { asked: new Set(), seen: new Set(), askedBelow: new Set(), seenBelow: new Set() } })); k.own ||= c.own && !r.missed; for (const s of ['asked', 'seen']) c[s].forEach((v) => k.sets[s].add(number(v))); if (k.floor === f) for (const s of ['askedBelow', 'seenBelow']) c[s].forEach((v) => k.sets[s].add(number(v))); else { k.floor = 0; k.sets.askedBelow.clear(); k.sets.seenBelow.clear() } }
  // a place that was only grazed from beside it, or where something was missing, tells its neighbours what it saw and hides nothing itself
  const list = [...cells.values()].map((c) => ({ x: c.x, z: c.z, y: c.y, on: c.on, floor: c.floor, asked: c.own ? [...c.sets.asked] : [], seen: [...c.sets.seen], askedBelow: c.own ? [...c.sets.askedBelow] : [], seenBelow: [...c.sets.seenBelow] }))
  const head = { tier, rooms: ids.map((id) => [id, stampOf(rooms[id.replace(/-(?:far|rings)$/, '')])]), parts: [...names.keys()], of, works: [...works.keys()], floors }, code = (await need('esbuild').build({ entryPoints: [at('src/metal/engine/unseen')], bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22', loader: { '.wasm': 'binary' }, logLevel: 'error', alias: { '@': at('src') } })).outputFiles[0].text
  const tool = path.join(path.resolve(folder), `packed-${process.pid}.mjs`); fs.writeFileSync(tool, code); let bytes; try { bytes = (await import(pathToFileURL(tool).href)).packed(head, list) } finally { fs.rmSync(tool) }
  const zipped = gzipSync(bytes, { level: 9 }), name = `unseen-${tier}.${createHash('sha256').update(zipped).digest('hex').slice(0, 8)}.bin`, says = path.join(root, 'src/metal/world/unseen.json')
  for (const f of fs.readdirSync(path.join(pub, 'world'))) if (f.startsWith(`unseen-${tier}.`)) fs.rmSync(path.join(pub, 'world', f)); fs.writeFileSync(path.join(pub, 'world', name), zipped); fs.writeFileSync(says, JSON.stringify({ ...JSON.parse(fs.readFileSync(says, 'utf8')), [tier]: `/world/${name}` }, null, 2) + '\n')
  const mean = (k) => (list.reduce((n, c) => n + c[k].length, 0) / list.length).toFixed(0); console.log(`${name}: ${zipped.length} bytes, ${list.length} places, ${names.size} parts, ${works.size} works; of ${mean('asked')} asked ${mean('seen')} are seen; ${wrong} places where something was missing`)
}
async function prove() {
  const says = path.join(root, 'src/metal/world/unseen.json'), said = fs.readFileSync(says, 'utf8')
  if (opt.table) { const all = JSON.parse(said); if (!all[opt.table]) throw new Error(`there is no table for ${opt.table}`); fs.writeFileSync(says, JSON.stringify({ ...all, [tier]: all[opt.table] }, null, 2) + '\n') }
  try { await proves() } catch (x) { process.exitCode = 1; throw x } finally { if (opt.table && process.exitCode) fs.writeFileSync(says, said) }
}
async function proves() {
  fs.mkdirSync(folder, { recursive: true }); const { page, close } = await open()
  try {
    let seed = Number(opt.seed ?? 1) * 7919 + part * 104729; const lot = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff }, stops = await page.evaluate(() => plan.THE_GONG.stops.filter((s) => !e.house.index.rooms[s.id]?.waits).map((s) => s.id)), every = (await places(page, only)).slice(0, Number(opt.most ?? Infinity)), all = every.filter((c) => c[3] !== 'goes'), rides = every.filter((c) => c[3] === 'goes'), n = Math.ceil(Number(opt.poses ?? 3000) / parts), l = []
    // ten poses about one spot, so that the rooms do not have to come anew for each
    for (let k = 0; k < n; k += 10) {
      /* one in ten on the gong under way */ if (rides.length && (!all.length || (k / 10) % 10 === 9)) { const [, , y, , spots] = rides[Math.floor(lot() * rides.length)], top = Math.max(...rides.map((c) => c[2])); for (let i = 0; i < 10; i++) { const [dx, dz] = spots[Math.floor(lot() * spots.length)]; l.push([dx, dz, Math.min(top, y + lot()), lot() < 0.5 ? 'up' : 'down', lot() * 360, lot() * 120 - 60, [1.15, 1.62, 1.84][Math.floor(lot() * 3)], 0]) } continue }
      const [x, z, y, on] = all[Math.floor(lot() * all.length)]; for (let i = 0; i < 10; i++) l.push([x + lot() * (i ? 3 : 1) - (i ? 1 : 0), z + lot() * (i ? 3 : 1) - (i ? 1 : 0), y, on ?? stops[Math.floor(lot() * stops.length)], lot() * 360, lot() * 120 - 60, [1.15, 1.62, 1.84][Math.floor(lot() * 3)], Math.floor(lot() * 24)]) }
    /* up to three stray dots in a picture are borne, never two that touch */ const bad = (r) => r.differ > 3 || r.touch > 0; await page.evaluate(() => e.house.learn()); const out = [], until = opt.minutes ? Date.now() + opt.minutes * 60000 : Infinity; for (let i = 0; i < l.length && Date.now() < until; i += 10) { out.push(...(await page.evaluate(([p, m]) => compares(p, m), [l.slice(i, i + 10), Math.max(0, Number(opt.why ?? 0) - out.filter((r) => r.why).length)]))); if (i % 200 === 0 || process.env.CI) console.log(`${Math.min(i + 10, l.length)} of ${l.length}, wrong so far ${out.filter((r) => bad(r) && !r.noise && !r.after).length}; dots ${out.slice(i, i + 10).map((r) => (r.skipped ? '–' : r.differ)).join(' ')}; the same picture twice without the table ${out.slice(i, i + 10).map((r) => (r.skipped ? '–' : Math.max(r.noise, r.after))).join(' ')}`); for (const r of out.slice(i, i + 10)) if (r.why) console.log(`  ${r.zone} ${r.eye.join(' ')}:`, r.why.map((q) => JSON.stringify(q)).join('\n    ')) }
    if (lost.length) throw new Error(`${lost.length} files are missing`)
    const still = (r) => !r.noise && !r.after, restless = out.filter((r) => !r.skipped && !still(r)), drawn = out.filter((r) => !r.skipped && still(r)), wrong = drawn.filter(bad).sort((a, b) => b.differ - a.differ), knows = drawn.filter((r) => r.knows), mean = (l, k) => (l.reduce((a, r) => a + r[k], 0) / (l.length || 1)).toFixed(0)
    fs.writeFileSync(path.join(folder, `${mine}-proof.json`), JSON.stringify({ drawn: drawn.length, skipped: out.length - drawn.length - restless.length, restless, knows: knows.length, wrong, all: drawn }, null, 1)); console.log(`${drawn.length} poses drawn, ${out.length - drawn.length - restless.length} skipped, ${restless.length} not counted, for without the table they are not the same twice either; the table knew ${knows.length}; calls ${mean(knows, 'whole')} without it, ${mean(knows, 'calls')} with it; wrong: ${wrong.length}; poses with stray dots: ${drawn.filter((r) => r.differ && !bad(r)).length}`)
    for (const r of restless.slice(0, 8)) console.log(`moves: ${r.zone}, ${Math.max(r.noise, r.after)} points, ${JSON.stringify(r.moves)}`)
    for (const r of wrong.slice(0, 20)) console.log(`${r.differ} points (${r.touch} touching; twice without the table ${Math.max(r.noise, r.after)}) in ${r.zone}, ${r.pose.map((v) => (typeof v === 'number' ? +v.toFixed(2) : v)).join(' ')}`); if (wrong.length || knows.length < drawn.length / 3 || restless.length > out.length / 10) process.exitCode = 1
  } finally { await close() }
}
if (!folder || !['make', 'join', 'prove', 'page', 'fetch'].includes(what)) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]); process.exitCode = 1 } else await (what === 'make' ? make() : what === 'join' ? join() : what === 'fetch' ? fetchAll() : what === 'prove' ? prove() : pageScript().then((b) => { fs.mkdirSync(folder, { recursive: true }); fs.writeFileSync(path.join(folder, 'unseen-app.js'), b) }))
