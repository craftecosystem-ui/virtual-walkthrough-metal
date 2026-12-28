/** The bench on the screen: a bowl of pitch, the copper sheet in it, the tool that follows the hand and the light hammer that taps on it, and the plate at the end. The metal itself is in rules.ts. */
import * as THREE from 'three'
import { clamp, drop, ease, lerp, Stage, still } from '../kit'
import { bloom, world, type SkinName } from '../strike/shade'
import { block, join } from '../strike/shapes'
import type { Motif, P } from './motif'
import * as R from './rules'
import { copper, flame, ink, pitch, room, TEARS } from './shade'
import * as S from './shapes'
import { Sheet, sketch } from './sheet'
import { noise } from './sounds'

type V = [number, number, number]
export type Place = 'pitch' | 'lift' | 'table'
export type Said = 'cold' | 'soft' | 'smokes' | 'stiff' | 'thin' | 'torn' | null
export interface View { step: R.Step; place: Place; motif: Motif; tool: R.Tool; bed: R.Bed; warming: boolean; far: number; enough: boolean; stiff: number; said: Said; busy: boolean; begun: boolean; tally: { heats: number; taps: number }; done: boolean }
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), UP = v(0, 1, 0), MM = 0.001, TABLE = v(0.62, 0, 0.02), BEAT = { tracer: 1 / 15, broad: 1 / 11, small: 1 / 12, flat: 1 / 11 } as const, STRIDE = { tracer: 2.6, broad: 4.6, small: 3, flat: 4.6 } as const, LIFT = 3.4
const FRONT = new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), -Math.PI / 2), BACK = new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), Math.PI).multiply(FRONT)
let latest: BenchScene | null = null
const setLatest = (s: BenchScene) => { latest = s }
/** The running game, for the script that plays and draws it. */
export const running = () => latest

/** Puffs of steam and smoke. */
class Puffs {
  readonly points: THREE.Points; private p: Float32Array; private a: Float32Array; private w: Float32Array; private life: Float32Array; private full: Float32Array; private next = 0; alive = 0
  constructor(private n: number) {
    this.p = new Float32Array(n * 3); this.a = new Float32Array(n * 2); this.w = new Float32Array(n * 3); this.life = new Float32Array(n); this.full = new Float32Array(n).fill(1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(this.a, 2))
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTall: { value: 800 } }, vertexShader: 'attribute vec2 aSize; uniform float uTall; varying float vA; void main() { vA = aSize.y; vec4 e = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * e; gl_PointSize = clamp(aSize.x * uTall / -e.z, 0., 360.); }', fragmentShader: 'varying float vA; void main() { float d = length(gl_PointCoord - .5) * 2., a = vA * (1. - smoothstep(0., 1., d)); if (a < .002) discard; gl_FragColor = vec4(vec3(.5, .48, .45), a); }' })); this.points.frustumCulled = false; this.points.renderOrder = 6
  }
  add(p: THREE.Vector3, w: V, life: number, size: number) { const i = this.next; this.next = (i + 1) % this.n; this.p.set([p.x, p.y, p.z], i * 3); this.w.set(w, i * 3); this.a[i * 2] = size; this.life[i] = this.full[i] = life }
  run(dt: number, tall: number) { this.alive = 0; (this.points.material as THREE.ShaderMaterial).uniforms.uTall.value = tall; for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) { this.a[i * 2] = 0; continue } this.alive++; this.life[i] -= dt; for (let k = 0; k < 3; k++) this.p[i * 3 + k] += this.w[i * 3 + k] * dt; this.a[i * 2] += dt * 0.03; this.a[i * 2 + 1] = 0.13 * Math.sin(Math.PI * clamp(this.life[i] / this.full[i])) } this.points.geometry.attributes.position.needsUpdate = this.points.geometry.attributes.aSize.needsUpdate = true; this.points.visible = this.alive > 0 }
}
const STEEL = { color: '#a3a5a8', metalness: 1, roughness: 0.34 }
const SHOTS: Record<'pitch' | 'table', { from: V; at: V; wide: number; tall: number }> = { pitch: { from: [0.05, 0.8, 0.66], at: [0.006, S.SURF + 0.019, -0.006], wide: 0.15, tall: 0.15 }, table: { from: [0.1, 0.34, 0.94], at: [TABLE.x, 0.05, TABLE.z], wide: 0.15, tall: 0.128 } }

export class BenchScene {
  readonly stage: Stage; s: R.Sheet = R.fresh(); step: R.Step = 'line'; place: Place = 'pitch'; tool: R.Tool = 'tracer'; warming = false; x = 0; y = 0; a = 0; go = 1
  onChange: () => void = () => {}
  private w = world(); private glow: ReturnType<typeof bloom>; readonly sheet = new Sheet(); private metal: ReturnType<typeof copper>; private work: THREE.Mesh; private tar: ReturnType<typeof pitch>; private tools = {} as Record<R.Tool, THREE.Mesh>; private hammer = new THREE.Group(); private burner = new THREE.Group(); private fire: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private blue: THREE.PointLight; private key: THREE.SpotLight; private puffs = new Puffs(160)
  private time = 0; private held = false; private path: P[] = []; private hand: P | null = null; private pointing = false; private byHand = false; /** nothing is left to do for the tool in hand */ idle = false; private since = 9; private once = false; private mark = 0; private way = 0; private said: Said = null; private last = ''; private on = 0; private flip = false; private after: R.Step | null = null; private quenched = false; private eye = { from: v(0, 0, 0), at: v(0, 0, 0) }; private eyeWas = { from: v(0, 0, 0), at: v(0, 0, 0) }; private ray = new THREE.Raycaster(); private sway = 0; private seen = new THREE.Vector3()
  constructor(host: HTMLElement, label: string) {
    const st = (this.stage = new Stage(host, { shadows: true, label })), scene = st.scene; setLatest(this); this.glow = bloom(st); st.resized = () => this.glow.fit(); this.glow.fit(); st.camera.near = 0.02; st.camera.updateProjectionMatrix()
    scene.background = new THREE.Color(0.016, 0.012, 0.01); scene.environment = room(st.renderer); scene.environmentIntensity = 1.05
    const key = (this.key = new THREE.SpotLight('#ffecd0', 9, 4, 0.42, 0.9, 2)); key.castShadow = true; key.shadow.mapSize.set(st.low ? 1024 : 2048, st.low ? 1024 : 2048); key.shadow.camera.near = 0.3; key.shadow.camera.far = 2.4; key.shadow.bias = -0.00008; key.shadow.normalBias = 0.0004; key.shadow.radius = 3; scene.add(key, key.target)
    scene.add(new THREE.HemisphereLight('#f0e4d2', '#6b4c34', 1.5)); this.blue = new THREE.PointLight('#ffb070', 0, 0.5, 2); scene.add(this.blue)
    const put = (g: THREE.BufferGeometry, k: SkinName, o: Parameters<typeof this.w.skin>[1] = {}, to: THREE.Object3D = scene) => { const m = new THREE.Mesh(g, this.w.skin(k, o)); m.castShadow = m.receiveShadow = true; to.add(m); return m }, grain = this.w.u.uGrain, own = (g: THREE.BufferGeometry, o: THREE.MeshStandardMaterialParameters, to: THREE.Object3D = scene) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial(o)); m.castShadow = m.receiveShadow = true; to.add(m); return m }
    // the bench: boards whose grain is that of upright wood, laid down
    for (const [w, z] of [[0.139, -0.3], [0.142, -0.158], [0.144, -0.0135], [0.14, 0.13], [0.141, 0.2725], [0.14, 0.414]] as const) { const m = put(block(0.03, 2.2, w, 0.0025), 'wood'); m.rotation.z = Math.PI / 2; m.position.set(0.3, -0.0152, z) } const back = new THREE.PlaneGeometry(4, 1.6); back.translate(0.3, 0.5, -0.62); put(back, 'lime')
    put(S.bowl(), 'iron', { soot: 0.7 }); own(S.ring(), { color: '#7a5a36', roughness: 0.95, bumpMap: grain.value, bumpScale: 2 }); this.tar = pitch(grain); const tar = new THREE.Mesh(S.bed(), this.tar.m); tar.receiveShadow = true; scene.add(tar)
    // the work, and what works on it
    this.metal = copper(grain, this.sheet.slopes, ink(this.s.plan.d)); this.metal.m.envMap = scene.environment; this.metal.m.envMapIntensity = 0.6; this.work = new THREE.Mesh(this.sheet.geometry, this.metal.m); this.work.castShadow = this.work.receiveShadow = true; this.work.frustumCulled = false; scene.add(this.work)
    for (const k of ['tracer', 'broad', 'small', 'flat'] as const) { this.tools[k] = own(S.tool(k), STEEL); this.tools[k].visible = false } const h = S.hammer(); own(h.head, STEEL, this.hammer); put(h.haft, 'haft', {}, this.hammer); this.hammer.visible = false; scene.add(this.hammer)
    // the tools that wait beside the bowl
    const spare = join((['broad', 'small', 'flat', 'tracer', 'broad'] as const).map((k, i) => { const g = S.tool(k); g.rotateX(Math.PI / 2 + 0.02); g.rotateY(0.1 + (i % 3) * 0.05); g.translate(-0.135 - i * 0.0125, 0.0042, -0.075 + (i % 2) * 0.012); return g })); own(spare, STEEL)
    const b = S.burner(); own(b.mouth, { color: '#d9a441', metalness: 1, roughness: 0.32, side: THREE.DoubleSide }, this.burner); own(b.pipe, { color: '#8d8a86', metalness: 1, roughness: 0.4 }, this.burner); const fg = new THREE.PlaneGeometry(0.05, 0.1); fg.translate(0, 0.05, 0); this.fire = new THREE.Mesh(fg, flame(this.w.u.uTime, grain)); this.fire.renderOrder = 5; this.fire.frustumCulled = false; this.burner.visible = this.fire.visible = false; this.burner.scale.setScalar(0.72); scene.add(this.burner, this.fire)
    const prop = S.stand(); prop.translate(TABLE.x, 0, TABLE.z); this.prop = put(prop, 'wood'); this.prop.visible = false; scene.add(this.puffs.points)
    this.start(); this.look(true); st.tick = (dt) => this.tick(dt); st.paint = () => this.glow.paint(this.time)
    const c = st.canvas; c.addEventListener('pointermove', this.moved); c.addEventListener('pointerdown', this.pressed); for (const k of ['pointerup', 'pointercancel'] as const) c.addEventListener(k, this.lifted); c.addEventListener('pointerleave', this.left)
  }
  private prop: THREE.Mesh
  private start() { this.s.box = [0, 0, R.FINE, R.FINE]; const m = this.s.marks[0]; this.x = m.x; this.y = m.y; this.a = m.a; this.mark = 0; this.reshape() }
  private reshape() { this.sheet.shape(this.s); const u = this.metal.u; for (let i = 0; i < TEARS; i++) { const t = this.s.tears[i]; u.uTear.value[i].set(t ? t.x : 999, t ? t.y : 0, t ? Math.cos(t.a) : 1, t ? Math.sin(t.a) : 0) } }
  /** Whether the back of the sheet lies up. */
  get turned() { return this.step === 'raise' }

  /* ---- what the hand does */
  /** The place on the sheet under the pointer, in its own millimetres. */
  private touch(e: PointerEvent): P | null {
    this.ray.setFromCamera(this.stage.ndc(e), this.stage.camera); const s = this.turned ? -1 : 1, p = v(0, 0, 0), plane = new THREE.Plane(UP, 0); let high = 0, at: P = [0, 0]
    for (let i = 0; i < 3; i++) { plane.constant = -(S.SURF + high); if (!this.ray.ray.intersectPlane(plane, p)) return null; at = [(p.x / MM) * s, -p.z / MM]; high = R.read(this.s.h, clamp(at[0], -47, 47), clamp(at[1], -47, 47)) * s * MM } return Math.max(Math.abs(at[0]), Math.abs(at[1])) > R.HALF + (this.pointing ? 30 : 4) ? null : [clamp(at[0], -46, 46), clamp(at[1], -46, 46)]
  }
  private moved = (e: PointerEvent) => { if (this.place !== 'pitch' || this.go < 1) return; const t = this.touch(e); if (this.held && this.pointing) { if (t) { const l = this.path[this.path.length - 1] ?? [this.x, this.y]; if (Math.hypot(t[0] - l[0], t[1] - l[1]) > 0.5) this.path.push(t) } } else if (e.pointerType === 'mouse') { this.hand = t; if (t && !this.held) { this.x = t[0]; this.y = t[1] } } this.stage.invalidate() }
  private pressed = (e: PointerEvent) => { if (e.button > 0 || this.place !== 'pitch' || this.go < 1) return; this.stage.canvas.focus({ preventScroll: true }); const t = this.touch(e); if (!t) return; this.stage.canvas.setPointerCapture?.(e.pointerId); this.pointing = this.byHand = true; [this.x, this.y] = t; this.path = []; this.hold(true) }
  private lifted = () => { if (!this.pointing) return; this.pointing = false; this.hold(false) }
  private left = () => { if (!this.pointing) { this.hand = null; this.stage.invalidate() } }
  hold(on: boolean) { if (on === this.held || (on && (this.place !== 'pitch' || this.go < 1))) return; this.held = on; this.idle = false; if (on) { this.warm(false); this.once = true; if (!this.pointing) { this.byHand = false; this.mark = R.nearest(this.s, this.x, this.y) } } this.tell(); this.stage.invalidate() }
  warm(on: boolean) { if (this.warming === on || (on && (this.place !== 'pitch' || this.go < 1))) return; this.warming = on; if (on) this.hold(false); this.tell(); this.stage.invalidate() }
  take(t: R.Tool) { if (!R.TOOLS[this.step].includes(t)) return; this.tool = t; this.said = null; this.idle = false; this.tell(); this.stage.invalidate() }
  /** The arrows move the tool as the eye sees it. */
  nudge(dx: number, dy: number) { if (this.place !== 'pitch' || this.go < 1) return; this.x = clamp(this.x + dx * 1.6 * (this.turned ? -1 : 1), -46, 46); this.y = clamp(this.y + dy * 1.6, -46, 46); this.hand = null; this.stage.invalidate() }
  choose(m: Motif) { if (this.step !== 'line' || this.s.taps || this.place !== 'pitch') return; this.s = R.fresh(m); this.metal.u.uInk.value.dispose(); this.metal.u.uInk.value = ink(this.s.plan.d); this.start(); this.tell(); this.stage.invalidate() }
  /** Off the pitch, softened in the flame and cooled; and back again, or over on its other side. */
  soften() { if (this.place === 'pitch' && this.go >= 1 && this.step !== 'show') this.lift(null) }
  private lift(to: R.Step | null) { this.pointing = false; this.path = []; this.hold(false); this.warm(false); this.after = to; this.flip = to === 'raise' || to === 'chase'; this.place = 'lift'; this.go = 0; this.quenched = false; this.said = null; this.tell(); this.stage.invalidate() }
  get enough() { return this.step !== 'show' && this.place === 'pitch' && R.progress(this.s, this.step) >= 0.8 }
  next() { if (!this.enough || this.go < 1) return; this.lift(this.step === 'line' ? 'raise' : this.step === 'raise' ? 'chase' : 'show') }
  again() { this.s = R.fresh(this.s.motif); this.step = 'line'; this.tool = 'tracer'; this.place = 'pitch'; this.go = 1; this.said = null; this.sway = 0; this.metal.u.uDrawn.value = 1; this.metal.u.uOld.value = 0.35; this.start(); this.look(true); this.tell(); this.stage.invalidate() }
  view(): View { const s = this.s; return { step: this.step, place: this.place, motif: s.motif, tool: this.tool, bed: R.bedOf(s.pitch), warming: this.warming, far: R.progress(s, this.step), enough: this.enough, stiff: R.hardest(s), said: this.said, busy: this.go < 1 || this.place === 'lift', begun: s.taps > 0, tally: { heats: s.heats, taps: s.taps }, done: this.step === 'show' } }
  private tell() { const w = this.view(), k = JSON.stringify({ ...w, far: Math.round(w.far * 80), stiff: Math.round(w.stiff * 25), tally: [w.tally.heats, w.tally.taps >> 3] }); if (k !== this.last) { this.last = k; this.onChange() } }
  draw(c: CanvasRenderingContext2D) { sketch(this.s, c) }

  /* ---- time */
  look(now = false) {
    const s = this.stage, show = this.place === 'table', under = !show ? (s.inset.y || s.h < 430 ? 66 / s.open.h : 0) /* on a phone the choice of the tool lies there */ : s.inset.x && !s.clear ? Math.min(0.4, 190 / s.h) : s.inset.y ? Math.max(0, 0.45 * s.h - s.inset.y) / s.open.h : 0 /* the card at the end covers the foot of the picture: on a phone nearly half of it */, o = SHOTS[show ? 'table' : 'pitch'], f = 2 * Math.tan((s.camera.fov * Math.PI) / 360), d = Math.max((o.wide / f) * (s.h / s.open.w), (o.tall / f / (1 - under)) * (s.h / s.open.h)), at = v(o.at[0], o.at[1] - (under / 2) * ((d * f * s.open.h) / s.h), o.at[2]), from = v(...o.from).normalize().multiplyScalar(d).add(at), k = now ? 1 : ease(this.go)
    this.eye.from.lerpVectors(this.eyeWas.from, from, k); this.eye.at.lerpVectors(this.eyeWas.at, at, k); s.camera.position.copy(this.eye.from); s.camera.lookAt(this.eye.at); const l = show ? v(-0.62, 0.62, 0.42) : v(-0.78, 0.62, -0.42); this.key.position.copy(this.eye.at).add(l); this.key.target.position.copy(this.eye.at); this.key.intensity = show ? 7 : 4.4
  }
  private tick(dt: number): boolean {
    this.time += dt; const calm = still(), s = this.s, u = this.w.u; u.uTime.value = calm ? 0 : this.time; const was = s.pitch; R.warm(s, this.warming, dt); this.tar.u.uWarm.value = clamp((s.pitch - 34) / 26); this.tar.u.uBurnt.value = s.burnt
    if (this.warming) { noise.hiss(); if (s.pitch > R.SMOKES) this.said = 'smokes' } else if (this.said === 'smokes' && s.pitch < R.SMOKES) this.said = null
    if (s.pitch > R.SMOKES && !calm && Math.random() < dt * 26) { const a = Math.random() * 6.28, r = 0.052 + Math.random() * 0.028; this.puffs.add(v(Math.cos(a) * r, S.SURF, Math.sin(a) * r), [(Math.random() - 0.5) * 0.02, 0.05 + Math.random() * 0.05, -0.01], 1 + Math.random(), 0.02) }
    if (this.place === 'pitch') { if (this.go < 1) this.go = Math.min(1, this.go + dt / 0.7); this.strike(dt) } else if (this.place === 'lift') this.lifting(dt, calm); else { if (this.go < 1) this.go = Math.min(1, this.go + dt / (calm ? 0.01 : 1)); if (!calm) this.sway += dt }
    this.pose(calm); this.look(this.go >= 1 || this.place !== 'table'); this.stage.camera.updateMatrixWorld(); this.puffs.run(dt, this.stage.renderer.domElement.height / (2 * Math.tan((this.stage.camera.fov * Math.PI) / 360))); this.tell()
    return this.go < 1 || this.held || this.once || this.path.length > 0 || this.warming || this.place === 'lift' || this.on > 0.01 || this.since < 0.3 || this.puffs.alive > 0 || (this.place === 'table' && !calm) || Math.abs(s.pitch - was) > 0.0004
  }
  /** Up from the pitch, through the flame until it is red, into the water, and down again. */
  private lifting(dt: number, calm: boolean) {
    this.go = calm ? 1 : Math.min(1, this.go + dt / LIFT); const hot = this.go < 0.62 ? ease((this.go - 0.2) / 0.34) : ease((0.72 - this.go) / 0.1); this.metal.u.uHeat.value = calm ? 0 : clamp(hot)
    if (this.go > 0.18 && this.go < 0.6) noise.hiss()
    if (this.go >= 0.62 && !this.quenched) { this.quenched = true; R.anneal(this.s); this.metal.u.uOld.value = 0.55; noise.quench(); if (!calm) for (let i = 0; i < 46; i++) this.puffs.add(v((Math.random() - 0.5) * 0.08, S.SURF + 0.05, (Math.random() - 0.5) * 0.06), [(Math.random() - 0.5) * 0.09, 0.08 + Math.random() * 0.12, (Math.random() - 0.5) * 0.05], 0.7 + Math.random() * 0.8, 0.018 + Math.random() * 0.02) }
    if (this.go < 1) return; const to = this.after; this.after = null; this.flip = false; this.metal.u.uHeat.value = 0
    if (to === 'show') { this.step = to; this.place = 'table'; this.metal.u.uOld.value = 0.3; this.metal.u.uDrawn.value = 0; this.eyeWas = { from: this.eye.from.clone(), at: this.eye.at.clone() }; this.go = calm ? 1 : 0; noise.set(); this.tell(); return }
    this.metal.u.uDrawn.value = 1; this.s.pitch = R.LAID /* it was softened to take the sheet */; this.place = 'pitch'; this.go = 1; noise.set(); if (to) { this.step = to; this.tool = R.TOOLS[to][0]; if (to === 'raise') { const p = R.wants(this.s, this.tool, 0, 0) ?? [0, 0]; this.x = p[0]; this.y = p[1] } else { this.mark = 0; const m = this.s.marks[0]; this.x = m.x; this.y = m.y; this.a = m.a } } this.tell()
  }
  /** Tap after tap while the hand is held, each a little further along where it went. */
  private strike(dt: number) {
    this.since += dt; const beat = BEAT[this.tool]; if (!this.held && !this.once && !this.path.length) return; let n = 0
    while (this.since >= beat && n < 3 && (this.held || this.once || this.path.length)) {
      n++; this.since = this.since > beat * 3 ? 0 : this.since - beat; this.once = false; const s = this.s, line = this.tool === 'tracer', to = this.byHand ? null : line ? R.follow(s, this.step, this.mark) : R.wants(s, this.tool, this.x, this.y)
      if (!this.byHand && to === null) { this.idle = true; this.since = 0; this.said = this.step === 'raise' && R.progress(s, 'raise') < 0.8 ? 'thin' : null; return }
      if (this.byHand) { let left: number = STRIDE[this.tool]; const x0 = this.x, y0 = this.y; while (this.path.length && left > 0) { const [px, py] = this.path[0], d = Math.hypot(px - this.x, py - this.y); if (d <= left) { this.x = px; this.y = py; left -= d; this.path.shift() } else { this.x += ((px - this.x) * left) / d; this.y += ((py - this.y) * left) / d; left = 0 } } if (Math.hypot(this.x - x0, this.y - y0) > 0.3) this.way = Math.atan2(this.y - y0, this.x - x0) }
      else if (typeof to === 'number') { this.mark = to; const m = s.marks[this.mark]; this.x = m.x; this.y = m.y; this.a = this.way = m.a } else if (to) [this.x, this.y] = to
      let x = this.x, y = this.y; if (line && this.byHand) { // a practised hand feels the drawn line: near it, the tool leans over to it
        const m = s.marks[R.nearest(s, x, y)], d = Math.hypot(m.x - x, m.y - y); this.a = this.way; if (d < 2.4) { const k = 0.8 * (1 - (d / 2.4) ** 3); x = lerp(x, m.x, k); y = lerp(y, m.y, k); this.a = Math.cos(m.a - this.way) < 0 ? m.a + Math.PI : m.a } this.seen.set(x, y, 0) }
      const r = R.tap(s, this.step, this.tool, x, y, this.a); this.said = r.kind === 'good' ? null : r.kind; this.reshape(); noise.tap(r.hard, this.tool, R.gives(s.pitch)); if (r.kind === 'torn') noise.tear(); this.at = [x, y]
    }
  }
  private at: P = [0, 0]
  private pose(calm: boolean) {
    const w = this.work, base = this.turned ? BACK : FRONT, rest = v(0, S.SURF, 0); this.prop.visible = this.place === 'table'
    if (this.place === 'lift') { const up = Math.min(ease(this.go / 0.18), ease((1 - this.go) / 0.16)), over = this.flip ? ease((this.go - 0.72) / 0.18) : 0; w.position.copy(rest).add(v(0, 0.046 * up, 0.008 * up)); w.quaternion.copy(base); if (over) w.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), Math.PI * over)); w.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), 0.16 * up)) }
    else if (this.place === 'table') { const a = calm ? 0.12 : 0.3 + 0.24 * Math.sin(this.sway * 0.55 - 1.05) /* turned further to the left it throws the lamp straight into the eye, and the whole plate is white */, q = new THREE.Quaternion().setFromAxisAngle(UP, a), lean = new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), -0.44); w.quaternion.copy(q).multiply(lean); w.position.copy(TABLE).add(v(0, 0.0065, 0.0265).applyQuaternion(q)).add(v(0, R.HALF * MM, 0).applyQuaternion(w.quaternion)); this.prop.position.set(TABLE.x, 0, TABLE.z).sub(v(TABLE.x, 0, TABLE.z).applyQuaternion(q)); this.prop.quaternion.copy(q) }
    else { w.position.copy(rest); w.quaternion.copy(base) } w.updateMatrixWorld()
    // the flame goes round over the pitch, or plays on the lifted sheet
    const heat = this.place === 'lift' && this.go > 0.16 && this.go < 0.6; this.on += ((this.warming || heat ? 1 : 0) - this.on) * (calm ? 1 : 0.22); const lit = this.on > 0.02; this.burner.visible = this.fire.visible = lit; this.blue.intensity = lit ? 0.035 * this.on : 0
    if (lit) { const t = calm ? 0.8 : this.time * 1.5, r = heat ? 0.02 : 0.067, tip = v(Math.cos(t) * r, S.SURF + (heat ? 0.044 : 0.002), Math.sin(t) * r * 0.9), dir = v(0.66, 0.62, -0.42).normalize(), mouth = tip.clone().addScaledVector(dir, 0.062); this.burner.position.copy(mouth); this.burner.quaternion.setFromUnitVectors(UP, dir); this.blue.position.copy(tip).addScaledVector(dir, 0.018); const eye = this.stage.camera.position.clone().sub(mouth), y = dir.clone().negate(), x = y.clone().cross(eye).normalize(); this.fire.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); this.fire.position.copy(mouth); this.fire.material.uniforms.uOn.value = this.on }
    this.arms(calm)
  }
  /** The tool where the hand is, its head leaning back from the way it goes, and the hammer over it. */
  private arms(calm: boolean) {
    const shown = this.place === 'pitch' && !this.warming && this.on < 0.3, busy = this.held || this.path.length > 0 || this.since < 0.25, idle = this.hand !== null || busy || !this.pointing; for (const k of Object.keys(this.tools) as R.Tool[]) this.tools[k].visible = shown && idle && k === this.tool; this.hammer.visible = shown && idle
    const ring = this.metal.u.uSpot.value; ring.w = 0; if (!shown) return; const side = this.turned ? -1 : 1, [lx, ly] = busy ? this.at : [this.x, this.y], beat = BEAT[this.tool], k = busy ? clamp(this.since / beat) : 0.5, h = (R.read(this.s.h, lx, ly) + R.read(this.s.g, lx, ly)) * side, lineTool = this.tool === 'tracer', a = busy || !lineTool ? this.a : this.s.marks[R.nearest(this.s, lx, ly)].a
    const dir = v(Math.cos(a) * side, 0, -Math.sin(a)), lean = v(0.26, 1, -0.34); if (lineTool) lean.addScaledVector(dir, busy ? -0.24 : 0); lean.normalize(); const t = this.tools[this.tool], x = dir.clone().addScaledVector(lean, -dir.dot(lean)).normalize(), z = x.clone().cross(lean); t.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, lean, z)); t.position.set(lx * side * MM, S.SURF + (h + 0.36 + (busy ? 0 : 1.6)) * MM, -ly * MM)
    if (!busy && !lineTool) ring.set(lx, ly, R.ROUND[this.tool as 'broad'] ?? R.FLAT, 0.8)
    const up = calm || !busy ? 0.75 : k < 0.3 ? ease(k / 0.3) : k > 0.72 ? 1 - ((k - 0.72) / 0.28) ** 2 : 1, top = t.position.clone().addScaledVector(lean, S.TALL), hz = v(0.8, 0.12, 0.6); hz.addScaledVector(lean, -hz.dot(lean)).normalize(); this.hammer.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(lean.clone().cross(hz), lean, hz)).multiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), -0.16 * up)); this.hammer.position.copy(top).addScaledVector(lean, 0.014 * up)
  }
  /** The picture to keep has the whole width to itself: no bench stands beside it. */
  save() { const s = this.stage, was = s.inset; s.inset = { x: 0, y: 0 }; s.fit(); this.look(true); const kept = s.save('plate'); s.inset = was; s.fit(); this.look(true); return kept }
  dispose() { if (latest === this) latest = null; noise.hush(); const c = this.stage.canvas; c.removeEventListener('pointermove', this.moved); c.removeEventListener('pointerdown', this.pressed); for (const k of ['pointerup', 'pointercancel'] as const) c.removeEventListener(k, this.lifted); c.removeEventListener('pointerleave', this.left); drop(this.stage.scene); this.metal.u.uInk.value.dispose(); this.sheet.dispose(); this.glow.dispose(); this.w.dispose(); this.stage.dispose() }
}
