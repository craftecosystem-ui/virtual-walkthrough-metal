import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url)), to = process.argv[2]; if (!to || !fs.existsSync(path.join(to, 'src/metal'))) { console.error('give the folder that holds src/metal'); process.exit(2) }
const W = JSON.parse(fs.readFileSync(path.join(here, 'words.new.json'), 'utf8')), wait = [], errors = []
const edit = (file, list) => { const f = path.join(to, file); let s = fs.readFileSync(f, 'utf8'); const crlf = s.includes('\r\n'); s = s.replaceAll('\r\n', '\n'); for (const [a, b] of list) { if (s.includes(b)) continue; if (s.split(a).length !== 2) { errors.push(`${file}: found ${s.split(a).length - 1} times: ${a.slice(0, 90)}`); continue } s = s.replace(a, () => b) } wait.push([f, crlf ? s.replaceAll('\n', '\r\n') : s]) }
const q = (s) => `'${s.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`

{ const f = path.join(to, 'src/metal/i18n/en.ts'); let s = fs.readFileSync(f, 'utf8').replaceAll('\r\n', '\n')
  for (const k of W.gone) s = s.replace(new RegExp(`^ *'${k.replaceAll('.', '\\.')}':.*\\n`, 'm'), '')
  const fresh = []; for (const [k, v] of Object.entries(W.text)) { const re = new RegExp(`^( *)'${k.replaceAll('.', '\\.')}': .*$`, 'm'); if (re.test(s)) s = s.replace(re, (_, i) => `${i}'${k}': ${q(v.en)},`); else fresh.push(`  '${k}': ${q(v.en)},\n`) }
  const at = s.indexOf("  'help.filmButton':"); if (at < 0) errors.push('i18n/en.ts: help.filmButton not found'); s = s.slice(0, at) + fresh.join('') + s.slice(at)
  const film = `export const FILM = [\n${W.film.map((l) => `  ${q(l.en)},\n`).join('')}] as const`; if (!/export const FILM = \[[\s\S]*?\] as const/.test(s)) errors.push('i18n/en.ts: FILM not found'); s = s.replace(/export const FILM = \[[\s\S]*?\] as const/, () => film); wait.push([f, s]) }
for (const l of ['hi', 'bn']) { const f = path.join(to, `src/metal/i18n/${l}.ts`); let s = fs.readFileSync(f, 'utf8'); for (const k of [...W.gone, ...Object.entries(W.text).filter(([, v]) => v.stale).map(([k]) => k)]) s = s.replace(new RegExp(`^ *'${k.replaceAll('.', '\\.')}':.*\\r?\\n`, 'm'), ''); wait.push([f, s]) }

edit('src/metal/ui/session.ts', [
  [`const step = e.film.update.bind(e.film); let clock = 0\n`, `const step = e.film.update.bind(e.film); let clock = 0, dip = false\n`],
  [`if (page.paused) return step(0)\n    if (!get().still) { clock = e.film.t; return step(dt) }`, `if (page.paused) return step(0)\n    if (!get().still) { clock = e.film.t; if (dip) { dip = false; if (!pending && !dark) e.post.fade = 1 } return step(dt) }`],
  [`let at = 0; for (const k of KEYS) if (k.say && k.t <= clock) at = k.t\n    e.film.t = at; step(0)`, `let at = 0, next = e.film.end; for (const k of KEYS) if (k.say) { if (k.t <= clock) at = k.t; else { next = k.t; break } }\n    e.film.t = at; dip = true; if (!pending && !dark) e.post.fade = Math.min(1, (clock - at) / 0.35 + 0.02, (next - clock) / 0.35 + 0.02); step(0)`],
  [`clock += dt; if (clock >= e.film.end) { e.film.t = e.film.end; return step(0) }`, `clock += dt; if (clock >= e.film.end) { if (!pending && !dark) e.post.fade = 1; e.film.t = e.film.end; return step(0) }`],
  [`export function playFilm() { const e = engine; if (!e) return; cut(() => { walk(); setPage({ film: 'tour', paused: false, sheet: null }); e.film.hours = true; e.film.play(0, filmEnd()) }) }`,
    `function show(from: number) {\n  const e = engine; if (!e) return\n  cut(() => { const again = e.film.playing ? e.film.home : null; walk(); const v = e.visitor, home = again ?? ([v.pos.x, v.pos.z, (v.yaw * 180) / Math.PI, (v.pitch * 180) / Math.PI, v.pos.y] as Pose); setPage({ film: 'tour', paused: false, sheet: null }); e.film.hours = true; e.film.play(from, filmEnd()); e.film.home = home; e.film.over = () => cut(() => e.film.leave()) })\n}\nexport function playFilm() { show(0) }`],
  [`export function playFrom(t: number) { const e = engine; if (!e) return; cut(() => { walk(); setPage({ film: 'tour', paused: false, sheet: null }); e.film.hours = true; e.film.play(Math.max(0, Math.min(t, filmEnd() - 1)), filmEnd()) }) }`, `export function playFrom(t: number) { show(Math.max(0, Math.min(t, filmEnd() - 1))) }`],
  [`if (!e?.film.playing) return; const arrival = page.film === 'arrival'; cut(() => { if (arrival) { walk(); goRoom('link') } else e.film.leave() }) }`, `if (!e?.film.playing) return; cut(() => e.film.leave()) }`],
])
edit('src/metal/ui/StoneApp.tsx', [[`if (s === 'film') { if (k === 'escape') leaveFilm();`, `if (s === 'film') { if (k === 'escape' || (getPage().film === 'arrival' && /^(enter| |arrow.*|[wasd])$/.test(k))) { ev.preventDefault(); leaveFilm() }`],
  [`import { holdGuide, lastStop, nextStop, startGuide, stopGuide }`, `import { guideFrom, holdGuide, lastStop, nextStop, stopGuide }`], [`startGuide(+(q.get('guided') || 1) - 1)`, `guideFrom(+(q.get('guided') || 1) - 1)`]])
edit('src/metal/engine/engine.ts', [[`: this.flight ? this.flight : P.zoneIn(`, `: this.flight ? this.flight : this.film.playing ? this.film.zone : P.zoneIn(`]])
edit('src/metal/engine/events.ts', [[`  | { k: 'cymbals' }\n`, `  | { k: 'cymbals' }\n  | { k: 'great' }\n`]])
edit('src/metal/sound/index.ts', [[`else if (m.k === 'leaves') {`, `else if (m.k === 'great') { const c = this.ctx; if (c && this.again('great', 4)) { this.next.far = c.currentTime + 60; this.due = 0; this.any('great', { at: MID, home: 'open', gain: 1.05, wide: 90, wet: 0.2, dark: 9 }) } }\n    else if (m.k === 'leaves') {`]])
edit('src/metal/sound/captions.ts', [[`case 'leaves': return 'great'`, `case 'great': return 'stroke'\n    case 'leaves': return 'great'`]])
edit('src/metal/xr/Headset.tsx', [
  [`let running = false\n`, `let running = false, opened = false\n`],
  [`if (!e || running || get().phase !== 'walk') return`, `if (!e || running || (get().phase !== 'walk' && get().phase !== 'film')) return`],
  [`const { runHeadset } = await import('./rig'); await runHeadset(e, s, () => { running = false })`, `const film = get().phase === 'film', opening = film || (!opened && get().zone === 'link'); opened = true; if (film) e.film.stop(); if (opening) e.teleport(0, 150, 180, 0, 0); const { runHeadset } = await import('./rig'); await runHeadset(e, s, () => { running = false }, opening)`],
])
edit('src/metal/xr/rig.ts', [
  [`import { CARD, drawCard } from './card'\n`, `import { CARD, drawCard } from './card'\nimport { Opening, pressed } from './opening'\nimport { drawLine } from './openingCard'\n`],
  [`session: XRSession, onEnd: () => void): Promise<void> {`, `session: XRSession, onEnd: () => void, open = false): Promise<void> {`],
  [`story = '', gone = false, size = 0\n`, `story = '', gone = false, size = 0, calm = 0\n  const opening = open ? new Opening() : null; let line = ''\n`],
  [`story = id; const c = await drawCard(p, tr()); if (story !== id || gone) return\n    slabMat`, `story = id; const c = await drawCard(p, tr()); if (story !== id || gone) return\n    hang(c)\n  }\n  const hang = (c: HTMLCanvasElement) => {\n    slabMat`],
  [`  const ray = new THREE.Raycaster(); ray.layers.enable(OWN_LAYER)\n`, `  const film = (dt: number) => {\n    if (!opening) return; if (pressed(session.inputSources)) opening.leave()\n    if (opening.step(dt)) { close(); calm = 0.5; floor = turnBy(floor, head, v.yaw - ((opening.still?.yaw ?? 0) * Math.PI) / 180); e.post.snap = true }\n    shade = opening.shade; const s = opening.still?.say ?? ''; if (s !== line) { line = s; if (s) { story = s; void drawLine(s, tr()).then((c) => { if (line === s && !gone) hang(c) }) } }\n  }\n  const ray = new THREE.Raycaster(); ray.layers.enable(OWN_LAYER)\n`],
  [`  const press = (ev: XRInputSourceEvent) => {\n`, `  const press = (ev: XRInputSourceEvent) => {\n    if (opening?.on) return opening.leave(); if (calm > 0) return\n`],
  [`    sticks(dt, frame)\n    place(e.camera`, `    if (opening?.on) film(dt); else if (calm > 0) { calm -= dt; shade = Math.max(0, shade - dt / 0.35) } else sticks(dt, frame)\n    place(e.camera`],
])

const copy = (d) => { for (const n of fs.readdirSync(path.join(here, d))) { const p = `${d}/${n}`; if (fs.statSync(path.join(here, p)).isDirectory()) copy(p); else wait.push([path.join(to, p), fs.readFileSync(path.join(here, p), 'utf8')]) } }
copy('src'); copy('tests')
if (errors.length) { console.error(`nothing written:\n${errors.join('\n')}`); process.exit(1) }
let n = 0; for (const [f, s] of wait) { if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === s) continue; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); n++; console.log('wrote', path.relative(to, f)) }
console.log(n ? `${n} files` : 'nothing to change')
