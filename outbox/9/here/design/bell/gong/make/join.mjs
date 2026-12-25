import { cpSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = join(dirname(fileURLToPath(import.meta.url)), '..'), to = process.argv[2]
const later = []
const edit = (file, ...pairs) => { const p = join(to, 'src/metal', file); let s = readFileSync(p, 'utf8'); const crlf = s.includes('\r\n'); s = s.replaceAll('\r\n', '\n'); for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(`${file}: ${s.split(a).length - 1} times: ${a}`); s = s.replace(a, () => b) } later.push([p, crlf ? s.replaceAll('\n', '\r\n') : s]) }

edit('engine/pad.ts', ["if (open) press('e', 'KeyE');", "if (open) { press('e', 'KeyE'); (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keyup', { key: 'e', code: 'KeyE', bubbles: true })) }"])
edit('engine/buzz.ts', ["climb: 12, land: 20,", "climb: 12, land: 20, gong: [45, 30, 25, 60, 12],"])
edit('engine/engine.ts',
  ["import * as P from '../world/plan'\n", "import * as P from '../world/plan'\nimport type { Blow } from '../world/gong'\nimport { Answer } from './answer'\n"],
  ["    this.post = new Post(this.gl, TIERS[tier].samples);", "    this.answer = new Answer(this.gong, this.u); Object.assign(this.u, this.answer.uniforms); this.scene.add(this.answer.dust); this.post = new Post(this.gl, TIERS[tier].samples);"],
  ["  readonly gong = P.THE_GONG\n", "  readonly gong = P.THE_GONG\n  answer!: Answer\n"],
  ["this.gong.send('dock'); else", "this.gong.send('dock', ALONE); else"], ["this.gong.aloft) this.gong.send('lamp') }", "this.gong.aloft) this.gong.send('lamp', ALONE) }"],
  ["tell({ k: 'gong', to: this.gong.stops[this.gong.to]?.id ?? 'dock' }); this.bound", "{ this.answer.struck(); tell({ k: 'gong', to: this.gong.stops[this.gong.to]?.id ?? 'dock' }) } this.bound"],
  ["for (const f of this.onFrame) f(dt)", "this.answer.step(dt, s.still); this.answer.dust.visible &&= sees.includes('gong'); for (const f of this.onFrame) f(dt)"],
  ["this.house.dispose(); this.plain?.dispose()", "this.house.dispose(); this.answer.dispose(); this.plain?.dispose()"],
  ["const breath = () =>", "const ALONE: Blow = { hard: 0.2, place: 0, side: 1 }\nconst breath = () =>"])
edit('engine/flames.ts',
  ["import { GIVE, HEAD, raw, type Uniforms } from './glsl'", "import { SHIVER } from './answer'\nimport { GIVE, HEAD, raw, type Uniforms } from './glsl'"],
  ["flat out float id;\nvoid main(){", "flat out float id;\n${SHIVER}\nvoid main(){vec3 here=(modelMatrix*vec4(at.xyz,1.)).xyz;float sh=shiver(here),wk=clamp(wake(here)*.12,-.45,.45);"],
  ["+.05*sin(uTime*11.7+id*97.));vec4 c=", "+.05*sin(uTime*11.7+id*97.))*(1.+wk)*(1.-.3*sh);vec4 c="],
  ["+.03*sin(uTime*7.9+id*29.))*tall;", "+.03*sin(uTime*7.9+id*29.)+sh*.34*sin(uTime*(19.+7.*id)+id*50.)+wk*.3*sin(uTime*9.+id*71.))*tall;"])
edit('engine/metal.ts',
  ["import { GIVE, HEAD, raw, type Uniforms } from './glsl'", "import { SAND } from './answer'\nimport { GIVE, HEAD, raw, type Uniforms } from './glsl'"],
  ["${GIVE}${LOOK}\n#ifdef BEAMS", "${GIVE}${LOOK}\n#ifdef SAND\n${SAND}\n#endif\n#ifdef BEAMS"],
  ["vec3 n=N;\n#ifdef NORMAL\n  vec2 m=texture(uNormal,t).xy*2.-1.;float z=sqrt(max(1.-dot(m,m),.01));m*=uFlat.z;", "vec3 n=N;\n#ifdef NORMAL\n#ifdef SAND\n  vec2 m;sand(vP.xz,base,orm,m);m=clamp(m,-.9,.9);float z=sqrt(max(1.-dot(m,m),.01));\n#else\n  vec2 m=texture(uNormal,t).xy*2.-1.;float z=sqrt(max(1.-dot(m,m),.01));m*=uFlat.z;\n#endif\n "],
  ["glowAll: [number, number, number] | null; twoSided: boolean }", "glowAll: [number, number, number] | null; twoSided: boolean; sand?: boolean }"],
  ["export interface Kind { cut?: boolean;", "export interface Kind { sand?: boolean; cut?: boolean;"], ["{ two: true, cut: true }]", "{ two: true, cut: true }, { two: true, sand: true }]"],
  ["'rm' | 'cut'>", "'rm' | 'cut' | 'sand'>"], ["['CUT', s.cut],", "['CUT', s.cut], ['SAND', s.sand],"])
edit('engine/ready.ts', ["twoSided: !!k.cut }", "twoSided: !!k.cut, sand: !!k.sand }"])
edit('engine/house.ts', ["twoSided: !!k.twoSided || !!k.cut } }", "twoSided: !!k.twoSided || !!k.cut, sand: s.id === GONG && name === 'sand' } }"])
edit('engine/walkto.ts',
  ["  if (Math.abs(v.y - THE_GONG.y) < 1.5 && away < GONG.table + 3) { const t = cylinder(o, d, 0, 0, GONG.table, THE_GONG.y, THE_GONG.y + GONG.tableHigh); if (t < best) hit = { k: 'gong' } }", "  if (Math.abs(v.y - THE_GONG.y) < 1.5 && away < GONG.edge) for (const x of [-1, 1]) { const b = THE_GONG.boss({ x }), t = cylinder(o, d, b.x, b.z, BOSS_WIDE, b.y - 0.15, b.y + 0.35); if (t < best) { best = t; hit = { k: 'gong', x: b.x } } }"],
  ["  | { k: 'gong' }", "  | { k: 'gong'; x: number }"], ["DEEP = 90", "DEEP = 90, BOSS_WIDE = 0.45"])
edit('engine/visitor.ts',
  ["onGong: () => void = () => {}", "onGong: (ms: number, x?: number) => void = () => {}\n  private pressed = 0"],
  ["on(c, 'pointerdown', (ev) => {\n", "on(c, 'pointerdown', (ev) => {\n      this.pressed = performance.now()\n"],
  ["else if (a.k === 'gong') this.onGong()", "else if (a.k === 'gong') this.toBoss(a.x, performance.now() - this.pressed)"],
  ["  private stand(at: Pose", "  private toBoss(x: number, ms: number) {\n    const s = Math.sign(x), hit = () => this.onGong(ms, x); if (get().still || !THE_GONG.still || Math.hypot(x - this.pos.x, this.pos.z) < REACH) return hit()\n    this.set({ to: { x: s * 8.9, y: THE_GONG.y, z: 0 }, face: { yaw: (s * Math.PI) / 2, pitch: -0.5 }, then: hit, id: 'boss' })\n  }\n  private stand(at: Pose"])
edit('live-visitors/lights.ts',
  ["import { groundY, parted, zoneAt } from '../world/plan'", "import { groundY, parted, THE_GONG, zoneAt } from '../world/plan'\nimport { footOf, inShaft } from './inShaft'"],
  ["const y = groundY(s.x, s.z, s.y), z = zoneAt(s.x, s.z, y),", "const own = { y: THE_GONG.y, edge: THE_GONG.form.edge }, alone = inShaft(s, own) === 'alone', y = footOf(s, own, groundY), z = alone ? 'gong' : zoneAt(s.x, s.z, y),"],
  ["k = s.k * breath * close * (p.docent ? 1.5 : 1)", "k = s.k * breath * close * (p.docent ? 1.5 : 1) * (alone ? 0.6 : 1)"])
edit('sound/index.ts',
  ["import { answers, centreOf, isBell, noteAt, RISE, type BellId } from './tuning'", "import { NAMES as VOICE_NAMES, RATE, sing, stroke, type Voice } from './gongTones'\nimport { answers, centreOf, isBell, noteAt, RISE, type BellId } from './tuning'"],
  ["  private vol = 0.8\n", "  private sung: Partial<Record<Voice, Float32Array>> = {}\n  private tone: GainNode[] = []\n  private vol = 0.8\n"],
  ["    for (const n of NEXT) {", "    for (const v of VOICE_NAMES) { this.sung[v] = sing(v); await rest(); if (gone()) return }\n    for (const n of NEXT) {"],
  ["const g = THE_GONG, was = this.ride; if (g.state === 'closing' && was.state !== 'closing' && was.state !== 'moving') this.strike(l)", "const g = THE_GONG, was = this.ride; if (g.state !== was.state && (g.state === 'hush' || g.state === 'moving')) { for (const q of this.tone) q.gain.setTargetAtTime(0, t, 0.14); this.tone = [] }"],
  ["still = THE_GONG.state === 'moving' && echo === 'shaft' ? 0.35 : 1", "still = echo !== 'shaft' ? 1 : THE_GONG.state === 'hush' ? 0 : THE_GONG.state === 'moving' ? 0.35 : 1"],
  ["this.hum.forEach((q) => { q.g.gain.setTargetAtTime(h * up * still, t, 0.8);", "this.hum.forEach((q) => { q.g.gain.setTargetAtTime(h * up * still, t, still ? 0.8 : 0.16);"],
  ["  private strike(l: Listener) { void l; if (this.again('gong', 1)) this.any('gong', { at: [0, THE_GONG.y + 1, 0], home: 'gong', gain: 0.8, wide: 9, wet: 0.7 }) }", "  private strike() {\n    if (!this.again('gong', 1)) return; const g = THE_GONG, b = g.boss({ x: g.blow.side }), shot: Shot = { at: [b.x * 0.5, b.y + 0.9, 0], home: 'gong', gain: 0.8, wide: 9, wet: 0.7 }\n    if (VOICE_NAMES.some((v) => !this.sung[v])) { this.any('gong', { ...shot, gain: 0.8 * (0.35 + 0.65 * g.blow.hard) }); return }\n    const d = stroke(g.blow, this.sung as Record<Voice, Float32Array>), q = this.ctx!.createBuffer(1, d.length, RATE); q.getChannelData(0).set(d); this.play(q, { ...shot, gain: LEVEL, rate: noteAt(g.y) }, true)\n  }"],
  ["  private play(b: AudioBuffer, s: Shot) {", "  private play(b: AudioBuffer, s: Shot, hold = false) {"],
  ["for (const n of [src, f, g, e, p]) n?.disconnect() }; src.start(t0)", "for (const n of [src, f, g, e, p]) n?.disconnect() }; if (hold) this.tone.push(g, e); src.start(t0)"],
  ["    else if (m.k === 'cymbals') {", "    else if (m.k === 'gong') this.strike()\n    else if (m.k === 'cymbals') {"],
  ["const db = (d: number)", "const LEVEL = 0.42\nconst db = (d: number)"])
edit('ui/GongCard.tsx',
  ["import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'\n", "import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'\nimport { buzz } from '../engine/buzz'\nimport { byHand, DRAW, onDisc } from '../engine/blow'\n"],
  ["import { FLOORS, GONG, THE_GONG } from '../world/plan'\n", "import { TAP, type Blow } from '../world/gong'\nimport { FLOORS, GONG, THE_GONG } from '../world/plan'\n"],
  ["function strike(id: FloorId, fade: boolean): boolean {", "const SOUNDS = 1400\nlet soon: ReturnType<typeof setTimeout> | 0 = 0\nfunction arrive(id: FloorId) { const e = current(), stop = THE_GONG.stops.find((s) => s.id === id); if (!e || !stop) return; cut(() => { const v = e.visitor, { x, z } = v.pos; if (!THE_GONG.aboard(v.pos)) return; THE_GONG.set(id); e.teleport(x, z, deg(v.yaw), deg(v.pitch), stop.y) }) }\nfunction strike(id: FloorId, fade: boolean, blow: Blow): boolean {"],
  ["if (!e || !stop || !THE_GONG.still) return false", "if (!e || !stop || !THE_GONG.still || soon) return false; buzz('gong')"],
  ["return THE_GONG.send(id)\n  tell({ k: 'gong', to: id }); cut(() => { const v = e.visitor, { x, z } = v.pos; THE_GONG.set(id); e.teleport(x, z, deg(v.yaw), deg(v.pitch), stop.y) }); return true", "return THE_GONG.send(id, blow)\n  THE_GONG.blow = blow; e.answer.struck(); tell({ k: 'gong', to: id }); soon = setTimeout(() => { soon = 0; if (THE_GONG.still && THE_GONG.aboard(e.visitor.pos)) arrive(id) }, SOUNDS); return true"],
  ["const go = useCallback(() => { if (can && goal && strike(goal, fades(getPrefs()))) {", "const press = useRef<{ at: number; place: number } | null>(null), [draws, setDraws] = useState(false)\n  const go = useCallback((blow: Blow = TAP) => { if (can && goal && strike(goal, fades(getPrefs()), blow)) {"],
  ["  const pick = useCallback(", "  const spot = () => current()?.visitor.pos ?? { x: 1, z: 0 }\n  const draw = (e: PointerEvent<HTMLButtonElement>) => { if (!can || e.button !== 0) return; const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.setPointerCapture(e.pointerId); press.current = { at: performance.now(), place: onDisc(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, r.width / 2) }; setDraws(true) }\n  const loose = (hit: boolean) => { const p = press.current; press.current = null; setDraws(false); if (hit && p) go(byHand(performance.now() - p.at, p.place, spot())) }\n  const pick = useCallback("],
  ["v.onGong = go; return", "v.onGong = (ms, x) => go(byHand(ms, 0, { x: x ?? v.pos.x, z: 0 })); return"],
  ["  useEffect(() => {\n    const f = (e: globalThis.KeyboardEvent) => {", "  const key = useRef(0)\n  useEffect(() => {\n    const up = (e: globalThis.KeyboardEvent) => { if (!key.current || !(e.key.toLowerCase() === 'e' || e.key === 'Enter')) return; const ms = performance.now() - key.current; key.current = 0; setDraws(false); go(byHand(ms, 0, spot())) }, off = () => { key.current = 0; setDraws(false) }\n    const f = (e: globalThis.KeyboardEvent) => {"],
  ["if (!e.repeat) go() }\n    }\n    document.addEventListener('keydown', f, true); return () => document.removeEventListener('keydown', f, true)", "if (!e.repeat && !key.current) { key.current = performance.now(); setDraws(true) } }\n    }\n    document.addEventListener('keydown', f, true); document.addEventListener('keyup', up, true); addEventListener('blur', off); return () => { document.removeEventListener('keydown', f, true); document.removeEventListener('keyup', up, true); removeEventListener('blur', off) }"],
  ["state === 'closing' ? t('gong.closing') :", "state === 'closing' ? t('gong.closing') : state === 'hush' ? t('gong.hush') :"],
  ["disabled={!can} onClick={go}>", "data-draws={draws || undefined} style={{ '--draw': `${DRAW.full}ms` } as React.CSSProperties} disabled={!can} onPointerDown={draw} onPointerUp={() => loose(true)} onPointerCancel={() => loose(false)} onClick={(e) => { if (!e.detail) go() }}>"],
  ["{can && <kbd className=\"ui-kbd\" aria-hidden=\"true\">E</kbd>}</button>}", "{can && <kbd className=\"ui-kbd\" aria-hidden=\"true\">E</kbd>}</button>}\n      {can && aboard && <small className=\"gc-hold\">{t('gong.hold')}</small>}\n      {aboard && (state === 'closing' || state === 'hush' || state === 'moving') && to && <button type=\"button\" className=\"ui-info__link gc-now\" onClick={() => arrive(to)}>{t('gong.now')}</button>}"])
edit('ui/GongCard.css', ["html.a11y-reduce-motion :is(.gc, .gc-wave)", ".gc-hold { color: var(--muted); font: 400 12px/1.3 var(--font-ui); text-align: center; } .gc-now { min-height: 34px; } @media (pointer: coarse) { .gc-now { min-height: 44px; } } @media (max-height: 700px) { .gc-hold { display: none; } }\n.gc-strike[data-draws] { scale: .94; transition: scale var(--draw) cubic-bezier(.3, 0, .3, 1); }\nhtml.a11y-reduce-motion .gc-strike[data-draws] { transition: none; }\nhtml.a11y-reduce-motion :is(.gc, .gc-wave)"])
edit('ui/Map.en.ts', ["  'gong.closing': 'The gates close',\n", "  'gong.closing': 'The gates close',\n  'gong.hush': 'Silence',\n  'gong.hold': 'Hold longer to strike harder',\n  'gong.now': 'Be there at once, without the ride',\n"])
const after = (f, key, text) => { const p = join(to, 'src/metal/ui', f), s = readFileSync(p, 'utf8'), i = s.indexOf(key), j = s.indexOf('\n', i) + 1; if (i < 0) throw new Error(f + key); later.push([p, s.slice(0, j) + text + s.slice(j)]) }
after('Map.hi.ts', "'gong.closing'", "  'gong.hush': 'एक पल की ख़ामोशी',\n  'gong.hold': 'देर तक दबाएँ, चोट ज़ोर की होगी',\n  'gong.now': 'बिना सवारी के सीधे पहुँचें',\n")
after('Map.bn.ts', "'gong.closing'", "  'gong.hush': 'এক মুহূর্তের নীরবতা',\n  'gong.hold': 'বেশিক্ষণ চেপে ধরলে আঘাত জোরালো হয়',\n  'gong.now': 'ওঠানামা ছাড়াই এখনই পৌঁছান',\n")
edit('xr/rig.ts',
  ["import { groundY, walkable } from '../world/plan'", "import { Swing } from '../engine/blow'\nimport { tell as sayMoment } from '../engine/events'\nimport { getPrefs } from '../ui/prefs'\nimport { groundY, THE_GONG, walkable } from '../world/plan'"],
  ["interface Hand { src: XRInputSource; ray: THREE.Mesh; aiming: boolean; turned: boolean }", "interface Hand { src: XRInputSource; ray: THREE.Mesh; aiming: boolean; turned: boolean; swing: Swing }"],
  ["aiming: false, turned: false }))", "aiming: false, turned: false, swing: new Swing() }))"],
  ["goal: { to: V3 } | { turn: number } | null = null", "goal: { to: V3 } | { turn: number } | { lift: string } | null = null, lift: { id: string; wait: number } | null = null"],
  ["  const go = (to: V3) =>", "  const strike = (hard: number, x: number) => {\n    const g = THE_GONG, p = { x: v.pos.x, y: floor.y, z: v.pos.z }; if (!g.still || lift || !g.aboard(p)) return\n    const id = (g.stops[g.at + 1] ?? g.stops[g.at - 1])?.id, blow = { hard, place: 0, side: x < 0 ? -1 : 1 }; if (!id) return\n    if (getPrefs().fade === false) { g.send(id, blow); return }\n    g.blow = blow; e.answer.struck(); sayMoment({ k: 'gong', to: id }); lift = { id, wait: 1.4 }\n  }\n  const go = (to: V3) =>"],
  ["    const id = pointedAt(from, dir,", "    for (const x of [-1, 1]) { const b = THE_GONG.boss({ x }); if (THE_GONG.aboard(v.pos) && ray.ray.distanceSqToPoint(new THREE.Vector3(b.x, b.y, b.z)) < 0.16) return strike(0.55, x) }\n    const id = pointedAt(from, dir,"],
  ["      place(h.ray, t); const a = src.gamepad", "      place(h.ray, t); { const [at, dir] = pointing(h.ray), b = THE_GONG.boss({ x: at[0] }), hard = h.swing.step(last / 1000, at, dir, [b.x, b.y, b.z]); if (hard !== null) { strike(hard, b.x); void (src.gamepad as unknown as { hapticActuators?: { pulse(a: number, ms: number): Promise<unknown> }[] })?.hapticActuators?.[0]?.pulse(0.4 + 0.6 * hard, 90) } }\n      const a = src.gamepad"],
  ["    if (goal) { shade", "    if (lift && !goal && (lift.wait -= dt) <= 0) { if (THE_GONG.still && THE_GONG.aboard(v.pos)) goal = { lift: lift.id }; lift = null }\n    if (goal) { shade"],
  ["floor = 'to' in goal ?", "if ('lift' in goal) { THE_GONG.set(goal.lift); floor.y = THE_GONG.y } else floor = 'to' in goal ?"],
  ["    if (inside) floor.y +=", "    if (THE_GONG.state === 'moving' && THE_GONG.aboard({ x: c.x, y: floor.y, z: c.z })) floor.y = THE_GONG.y\n    else if (inside) floor.y +="])
for (const [p, s] of later) writeFileSync(p, s)
for (const d of ['src', 'tests']) cpSync(join(here, d), join(to, d), { recursive: true })
console.log('joined')
