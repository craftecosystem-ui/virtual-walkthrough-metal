/** The bench on the screen: the lid in the vise, the tool in the hand, silver that lies, holds or springs up, wet earth, and the shut box at the end. What the hand does to the lid is kept in rules.ts. */
import * as THREE from 'three'
import { clamp, drop, ease, lerp, Stage, still, studio } from '../kit'
import { bloom, world } from '../strike/shade'
import { block, join, lump, rod } from '../strike/shapes'
import { box, lid, look, SWELL, TALL } from './look'
import * as R from './rules'
import * as S from './shapes'
import { noise } from './sounds'
import { STEP, VINE } from './vine'

type V = [number, number, number]
export type Said = 'shallow' | 'lifts' | 'torn' | 'white' | 'black' | null
export type Pace = 'slow' | 'even' | 'quick'
export const PACES: Pace[] = ['slow', 'even', 'quick']
export interface View { step: R.Step; busy: boolean; enough: boolean; far: number; said: Said; depth: number; pace: Pace; holding: boolean; sprung: number; done: boolean }
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), MM = 0.001, BED = 0.022, UP = v(0, 1, 0), BOX = 23
const LINE = new Set<R.Step>(['cut', 'lay', 'tap']), RUB = new Set<R.Step>(['dark', 'file', 'paste', 'oil'])
const SPEED: Record<Pace, number> = { slow: 15, even: 23, quick: 50 }
const SHOTS = { bench: { from: [0, 1, 0.6] as V, at: [0, BED + 0.006, 0] as V, wide: 0.128, tall: 0.098 }, end: { from: [0, 0.62, 1] as V, at: [0, 0.017, 0] as V, wide: 0.152, tall: 0.108 } }
/** The light for the finished box: wide pale windows behind it and before it, for silver shows only what it mirrors. */
function bright(r: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene(), g = new THREE.BoxGeometry(), made: THREE.Material[] = [], pane = (c: string, k: number, p: V, z: V) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); made.push(m.material); m.position.set(...p); m.scale.set(...z); s.add(m) }
  // a dim room with tall windows, bright and narrow, with dark wall between: silver that leans or turns goes from one into the other
  pane('#2c2622', 0.62, [0, 0, 0], [22, 14, 22]); pane('#d9c8ac', 0.75, [0, -6.7, 0], [19, 0.2, 19]); for (const [x, k] of [[-7.4, 3], [-3.7, 4.2], [0.2, 2.6], [4, 3.8], [7.6, 2.2]]) pane(x > 2 ? '#e6ecff' : '#fff0dc', k, [x, 5.2, -9], [1.5, 5.6, 0.2]); for (const x of [-5.4, -2.7, 0.2, 2.9, 5.6]) pane('#fff0dc', 2.1, [x, 6.7, -2.4], [1.25, 0.2, 7.6]); for (const x of [-6, -1.5, 4]) pane('#ffe6c8', 2.6, [x, 2.8, 9.5], [1.7, 4.4, 0.2]); for (const z of [-4, 0.5, 5]) { pane('#ffdcb0', 3.4, [-9.7, 3.2, z], [0.2, 5, 1.6]); pane('#c4d4ff', 2.6, [9.7, 3.2, z], [0.2, 5, 1.6]) }
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.02).texture; p.dispose(); g.dispose(); made.forEach((m) => m.dispose()); return t
}
let latest: BenchScene | null = null
const setLatest = (s: BenchScene) => { latest = s }
/** The running game, for the script that plays and draws it. */
export const running = () => latest

/** Shavings: they jump from the chisel and lie where they fall. */
class Bits {
  readonly mesh: THREE.InstancedMesh; private x: Float32Array; private w: Float32Array; private r: Float32Array; private z: Float32Array; private on: Uint8Array; private next = 0; alive = 0; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private o = v(0, 0, 0); private k = v(1, 1, 1)
  constructor(private n: number, g: THREE.BufferGeometry, mat: THREE.Material) { this.x = new Float32Array(n * 3); this.w = new Float32Array(n * 3); this.r = new Float32Array(n * 3); this.z = new Float32Array(n); this.on = new Uint8Array(n); this.mesh = new THREE.InstancedMesh(g, mat, n); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.clear() }
  add(p: THREE.Vector3, w: V, size: number) { const i = this.next; this.next = (i + 1) % this.n; this.x.set([p.x, p.y, p.z], i * 3); this.w.set(w, i * 3); this.r.set([Math.random() * 6, Math.random() * 6, (Math.random() - 0.5) * 30], i * 3); this.z[i] = size; this.on[i] = 1 }
  run(dt: number, floor: (x: number, z: number) => number) { this.alive = 0; let any = false; for (let i = 0; i < this.n; i++) { if (this.on[i] !== 1) continue; any = true; this.alive++; const o = i * 3; this.w[o + 1] -= 9.8 * dt; for (let j = 0; j < 3; j++) this.x[o + j] += this.w[o + j] * dt; this.r[o] += this.r[o + 2] * dt; const f = floor(this.x[o], this.x[o + 2]); if (this.x[o + 1] < f) { this.x[o + 1] = f; this.on[i] = 2; this.r[o] = 0 } const s = this.z[i]; this.q.setFromEuler(this.e.set(this.r[o], this.r[o + 1], 0)); this.mesh.setMatrixAt(i, this.m.compose(this.o.set(this.x[o], this.x[o + 1], this.x[o + 2]), this.q, this.k.set(s, s * 0.5, s))) } if (any) this.mesh.instanceMatrix.needsUpdate = true }
  clear() { this.on.fill(0); this.m.makeScale(0, 0, 0); for (let i = 0; i < this.n; i++) this.mesh.setMatrixAt(i, this.m); this.mesh.instanceMatrix.needsUpdate = true }
}

export class BenchScene {
  readonly stage: Stage; cut = R.fresh(); wash = R.net(); filed = R.net(); paste = R.net(); black = R.net()
  step: R.Step = 'dark'; pace: Pace = 'even'; x = -46; y = 28; l = 0; k = 0; go = 1; holding = false
  onChange: () => void = () => {}
  private w = world(); private look_ = look(this.w); private glow: ReturnType<typeof bloom>; private lid = new THREE.Group(); private box: THREE.Mesh; private vise = new THREE.Group(); private bench = new THREE.Group(); private hit: THREE.Mesh; private sprungs: THREE.Mesh; private wire: THREE.Mesh; private flake: THREE.Mesh; private mark: THREE.Mesh; private chisel: THREE.Mesh; private hammer = new THREE.Group(); private file = new THREE.Group(); private rag: THREE.Mesh; private daub: THREE.Mesh; private chips: Bits
  private self = false; private sweep = 0; private beat = 0; private gone = 0; private far = 0; private said: Said = null; private lifted = 0; private last = ''; private time = 0; private rot = 0; private drag: number | null = null; private span = 1; private then: (() => void) | null = null; private torn = false; private ray = new THREE.Raycaster(); private eye = { from: v(0, 0, 0), at: v(0, 0, 0) }; private was = { from: v(0, 0, 0), at: v(0, 0, 0) }; private dirX = 0; private stroke = 0; private counted = 0
  constructor(host: HTMLElement, label: string) {
    const st = (this.stage = new Stage(host, { shadows: true, label })), scene = st.scene; setLatest(this); this.glow = bloom(st); st.resized = () => this.glow.fit(); this.glow.fit()
    scene.background = new THREE.Color(0.02, 0.021, 0.024); this.airs = [studio(st.renderer), bright(st.renderer)]; scene.environment = this.airs[0]; scene.environmentIntensity = 1
    const key = new THREE.SpotLight('#fff1de', 6, 5, 0.3, 0.8, 2); key.castShadow = true; key.shadow.mapSize.set(st.low ? 1024 : 2048, st.low ? 1024 : 2048); key.shadow.camera.near = 0.3; key.shadow.camera.far = 3; key.shadow.bias = -0.00015; key.shadow.normalBias = 0.0004; key.shadow.radius = 4; key.position.set(-0.72, 0.62, -0.5); key.target.position.set(0, 0.02, 0); scene.add(key, key.target); scene.add(new THREE.HemisphereLight('#cdd6e4', '#5b4a3a', 0.55)); const cool = new THREE.DirectionalLight('#b4c8ff', 0.5); cool.position.set(1.4, 1.1, 0.9); scene.add(cool)
    const put = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = scene, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; to.add(o); return o }, L = this.look_, wood = this.w.skin('wood'), haft = this.w.skin('haft'), iron = this.w.skin('iron'), steel = L.plain('steel'), silver = L.plain('silver')
    const ground = new THREE.PlaneGeometry(2.4, 2.4); ground.rotateX(-Math.PI / 2); put(ground, L.plain('cloth'), scene, false); const wall = new THREE.PlaneGeometry(3, 1.4); wall.translate(0, 0.7, -0.75); put(wall, L.plain('wall'), scene, false)
    // the bench: a block of wood, the jaws, and what lies ready
    put(block(0.17, BED, 0.115, 0.0025, [0, BED / 2, 0]), wood, this.bench); for (const s of [1, -1]) { const j = S.jaw(), g = new THREE.Group(); put(j.iron, iron, g); put(j.wood, haft, g); g.position.set(s * 0.0522, BED - 0.0195, 0); if (s < 0) g.rotation.y = Math.PI; this.vise.add(g) } this.bench.add(this.vise)
    const c1 = put(S.coil(), silver, this.bench); c1.position.set(-0.118, 0.0004, -0.03); const c2 = put(S.leaf(), silver, this.bench); c2.position.set(-0.138, 0.0008, 0.034); c2.rotation.y = 0.3; const b = S.bowl(), bg = new THREE.Group(); put(b.out, iron, bg); put(b.in, L.plain('earth'), bg); bg.position.set(0.133, 0, -0.045); this.bench.add(bg); scene.add(this.bench)
    // the work
    put(lid(), L.face, this.lid); this.box = put(box(), L.plain('side')); this.box.visible = false; const sg = new THREE.PlaneGeometry(0.136, 0.104); sg.rotateX(-Math.PI / 2); const shade = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 vP; void main() { vP = position.xz * 1000.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vP; void main() { vec2 q = abs(vP) - vec2(43., 27.); float d = length(max(q, 0.)) - 8.; gl_FragColor = vec4(vec3(.02, .016, .012), .8 * pow(1. - clamp(d / 15., 0., 1.), 2.2)); }' })); shade.position.y = 0.0005; this.box.add(shade); const flat = new THREE.PlaneGeometry(0.4, 0.4); flat.rotateX(-Math.PI / 2); flat.translate(0, (TALL + 1) * MM, 0); this.hit = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); this.hit.visible = false; this.lid.add(this.hit); this.lid.position.y = BED; scene.add(this.lid)
    this.sprungs = put(new THREE.BufferGeometry(), silver, this.lid); this.sprungs.frustumCulled = false; this.sprungs.visible = false; this.wire = put(new THREE.BufferGeometry(), silver, this.lid); this.wire.frustumCulled = false; const fl = new THREE.SphereGeometry(1, 20, 10); fl.scale(0.0048, 0.0003, 0.0019); this.flake = put(fl, silver, this.lid)
    this.mark = new THREE.Mesh(new THREE.TorusGeometry(0.0021, 0.00018, 8, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.05, 0.5) })); this.mark.rotation.x = -Math.PI / 2; this.lid.add(this.mark)
    this.chisel = put(S.chisel(), steel, this.lid); const h = S.hammer(); put(h.iron, steel, this.hammer); put(h.wood, haft, this.hammer); this.lid.add(this.hammer); const f = S.file(); put(f.iron, L.plain('teeth'), this.file); put(f.wood, haft, this.file); this.lid.add(this.file); this.rag = put(S.pad(0.0155, 0.0085, 0.0125, true), L.plain('rag'), this.lid); this.daub = put(S.pad(0.0135, 0.008, 0.0115), L.plain('earth'), this.lid)
    const chip = lump(); chip.scale(0.0008, 0.00036, 0.00045); this.chips = new Bits(420, chip, steel); scene.add(this.chips.mesh); L.all(this.cut); this.feed(); this.arrange(); this.view_(true); st.tick = (dt) => this.tick(dt); st.paint = () => this.glow.paint(this.time)
    const c = st.canvas; c.addEventListener('pointermove', this.moved); c.addEventListener('pointerdown', this.pressed); for (const e of ['pointerup', 'pointercancel'] as const) c.addEventListener(e, this.lifted_)
  }

  /* ---- the hand */
  private at(e: { clientX: number; clientY: number }): [number, number] | null { this.lid.updateMatrixWorld(); this.hit.visible = true; this.ray.setFromCamera(this.stage.ndc(e), this.stage.camera); const q = this.ray.intersectObject(this.hit)[0]; this.hit.visible = false; if (!q) return null; const p = this.lid.worldToLocal(q.point.clone()); return [p.x / MM, -p.z / MM] }
  /** How far from a line the hand may be and still be led to it: more on a small screen. */
  private get reach() { const s = this.stage, d = this.eye.from.distanceTo(this.eye.at), mm = (2 * d * Math.tan((s.camera.fov * Math.PI) / 360) * 1000) / s.h; return Math.max(2.6, Math.min(6, 15 * mm)) }
  private onto(x: number, y: number) { this.dirX += (x - this.x) * 0.2; const wx = this.x, wy = this.y; this.x = clamp(x, -54, 54); this.y = clamp(y, -38, 38); if (LINE.has(this.step)) { const p = R.near(this.x, this.y, this.holding ? this.l : -1); if (p.d < this.reach) { if (this.holding && this.step === 'lay') this.along(p.l, p.k); this.l = p.l; this.k = p.k; this.off = false } else this.off = true } else if (this.holding && RUB.has(this.step)) { const n = Math.max(1, Math.ceil(Math.hypot(this.x - wx, this.y - wy) / 4)); for (let i = 1; i <= n; i++) this.rubAt(lerp(wx, this.x, i / n), lerp(wy, this.y, i / n), 0.16) } }
  private off = false
  private airs: THREE.Texture[]
  private moved = (e: PointerEvent) => { if (this.go < 1) return; if (this.drag !== null) { this.rot += (e.clientX - this.drag) * 0.011; this.drag = e.clientX; this.stage.invalidate(); return } if (this.step === 'shut' || this.self) return; for (const q of this.holding ? (e.getCoalescedEvents?.() ?? [e]) : [e]) { const p = this.at(q); if (p) this.onto(...p) } this.stage.invalidate() }
  private pressed = (e: PointerEvent) => { if (e.button > 0 || this.go < 1) return; this.stage.canvas.focus({ preventScroll: true }); this.stage.canvas.setPointerCapture?.(e.pointerId); if (this.step === 'shut') { this.drag = e.clientX; return } const p = this.at(e); if (p) this.onto(...p); this.hold(true) }
  private lifted_ = () => { this.drag = null; if (!this.self) this.hold(false) }
  /** The hand goes to work, or lets go. With `self` it finds its own way along the line, or over the whole lid. */
  hold(on: boolean, self = false) {
    if (on === this.holding || (on && (this.go < 1 || this.step === 'shut'))) return; this.holding = on; this.self = on && self; this.beat = 1; this.gone = 0
    if (on && self) { this.off = false; this.again_ = this.said === 'shallow'; if (LINE.has(this.step)) { const n = this.onward(); if (n) { this.l = n.l; this.k = n.k } } }
    if (!on) { this.count(); this.stroke = 0 } this.tell(); this.stage.invalidate()
  }
  /** Once every line is cut, the hand that starts anew looks for the shallow places. */
  private again_ = false
  private get isDone() { return this.step === 'cut' ? (this.again_ ? this.deep : R.isCut) : this.step === 'lay' ? this.laid : this.down }
  private laid = (q: R.Cut, k: number) => R.isLaid(q, k) || R.bare(q, k)
  private down = (q: R.Cut, k: number) => R.isDown(q, k) || !q.silver[k]
  /** Where to go on. A hand that is in no haste also goes back to what it left shallow. */
  private onward() { return R.onward(this.cut, this.l, this.k, this.isDone) ?? (this.step === 'cut' && this.pace !== 'quick' ? R.onward(this.cut, this.l, this.k, this.deep) : null) }
  /** A line begins and ends with a second blow, for there is no next one beside it. */
  private ends() { this.blow(); if (this.pace !== 'quick') this.blow() }
  /** With the keys: along the line, or over the lid. */
  nudge(dx: number, dy: number) { if (this.go < 1) return; if (this.step === 'shut') { this.rot += dx * 0.16; this.stage.invalidate(); return } if (LINE.has(this.step)) { const n = VINE[this.l].n; this.off = false; if (dy) { this.l = (this.l + (dy < 0 ? 1 : VINE.length - 1)) % VINE.length; this.k = 0 } else { this.k += Math.sign(dx) * 2; if (this.k >= n) { this.l = (this.l + 1) % VINE.length; this.k = 0 } else if (this.k < 0) { this.l = (this.l + VINE.length - 1) % VINE.length; this.k = VINE[this.l].n - 1 } } this.x = VINE[this.l].x[this.k]; this.y = VINE[this.l].y[this.k] } else this.onto(this.x + dx * 4, this.y + dy * 4); this.stage.invalidate() }
  take(p: Pace) { this.pace = p; this.tell() }
  /** Takes the silver that sprang out again, and goes back to the chisel. */
  takeOut() { if (this.step !== 'tap' || !this.lifted || this.go < 1) return; this.hold(false); R.takeOut(this.cut); this.look_.all(this.cut); this.spring(); this.step = 'cut'; this.pace = 'slow'; this.said = 'shallow'; const n = R.onward(this.cut, 0, 0, this.deep); if (n) { this.l = n.l; this.k = n.k; this.x = VINE[n.l].x[n.k]; this.y = VINE[n.l].y[n.k] } this.arrange(); this.count(); this.tell(); this.stage.invalidate() }
  private deep = (q: R.Cut, k: number) => q.silver[k] === 1 || q.depth[k] >= R.HOLDS
  private count() { const c = this.cut; this.lifted = R.sprung(c); this.far = this.step === 'dark' ? R.done(this.wash) : this.step === 'cut' ? R.share(c, R.isCut) : this.step === 'lay' ? R.share(c, R.isLaid) : this.step === 'tap' ? R.share(c, R.isDown) : this.step === 'file' ? R.done(this.filed) : this.step === 'paste' ? R.done(this.black, 0.8) : this.step === 'oil' ? R.done(this.wash) : 1; if (this.step === 'cut') { if (this.said !== 'shallow' || R.share(c, this.deep) > 0.985) this.said = this.far > 0.9 && R.share(c, this.deep) < 0.97 ? 'shallow' : null } }
  get enough() { return this.go >= 1 && this.far > (LINE.has(this.step) ? 0.985 : this.step === 'shut' ? 2 : 0.8) }
  next() {
    if (!this.enough) return; this.hold(false); this.said = null; const to = R.STEPS[R.STEPS.indexOf(this.step) + 1], whole = this.far > 0.95
    if (to === 'cut') { if (whole) this.wash.fill(1) } else if (to === 'paste') { if (whole) this.filed.fill(1); this.said = 'white' } else if (to === 'oil') { if (whole) this.black.fill(1); this.feed(); noise.water(); this.move(1.9, () => { this.paste.fill(0); this.wash.fill(0); this.look_.u.uWash.value = 0; this.look_.u.uOil.value = 1; this.step = 'oil'; this.said = 'black'; this.count(); this.feed(); this.arrange() }); this.tell(); return } else if (to === 'shut') { if (whole) this.wash.fill(1); this.rot = 0; setTimeout(noise.shut, still() ? 0 : 1500) }
    this.step = to; if (to !== 'cut') this.chips.clear(); if (to === 'file') this.torn = this.lifted > 0; this.x = -46; this.y = 28; this.sweep = 0; if (LINE.has(to)) { this.l = this.k = 0; this.x = VINE[0].x[0]; this.y = VINE[0].y[0] } this.count(); this.feed(); this.arrange(); this.move(to === 'shut' ? 1.8 : 0.35); this.tell()
  }
  again() { this.cut = R.fresh(); for (const n of [this.wash, this.filed, this.paste, this.black]) n.fill(0); this.look_.u.uOil.value = this.look_.u.uWash.value = 0; this.step = 'dark'; this.said = null; this.torn = false; this.pace = 'even'; this.x = -46; this.y = 28; this.l = this.k = this.sweep = this.rot = 0; this.look_.all(this.cut); this.spring(); this.count(); this.feed(); this.chips.clear(); this.arrange(); this.move(0.8); this.tell() }
  private move(span: number, then: (() => void) | null = null) { this.then = then; this.span = span; this.go = still() ? 0.999 : 0; this.was = { from: this.eye.from.clone(), at: this.eye.at.clone() }; this.stage.invalidate() }
  /** What stands at the end. */
  get result() { const f = R.judge(this.cut, this.filed, this.black); return { found: f, marks: R.marks(f, R.share(this.cut, R.isKept)) } }
  view(): View { const q = this.cut[this.l]; return { step: this.step, busy: this.go < 1, enough: this.enough, far: this.far, said: this.said, depth: this.step === 'cut' && !this.off ? clamp(q.depth[this.k] / R.DEEP) : 0, pace: this.pace, holding: this.holding, sprung: this.lifted, done: this.step === 'shut' && this.go >= 1 } }
  private tell() { const w = this.view(), k = JSON.stringify({ ...w, far: Math.round(w.far * 50), depth: Math.round(w.depth * 20) }); if (k !== this.last) { this.last = k; this.onChange() } }
  private feed() { this.look_.feed(this.wash, this.filed, this.paste, this.black) }

  /* ---- where things are */
  private arrange() { const end = this.step === 'shut'; this.stage.scene.environment = this.airs[end || this.step === 'oil' ? 1 : 0]; this.bench.visible = !end; this.box.visible = end; this.vise.visible = LINE.has(this.step) || this.step === 'file'; if (end) this.sprungs.visible = false }
  view_(now = false) {
    const s = this.stage, end = this.step === 'shut', card = end && s.inset.x && !s.clear ? Math.min(0.42, 190 / s.h) : 0, o = end ? SHOTS.end : SHOTS.bench, f = 2 * Math.tan((s.camera.fov * Math.PI) / 360), d = Math.max((o.wide / f) * (s.h / s.open.w), (o.tall / f / (1 - card)) * (s.h / s.open.h)), at = v(o.at[0], o.at[1] - (card / 2) * (o.tall / (1 - card)), o.at[2]), from = v(...o.from).normalize().multiplyScalar(end && !s.inset.x && !s.inset.y ? d * 1.12 : d) /* a little air round the picture that is kept */.add(at)
    if (now || this.go >= 1) { this.eye.from.copy(from); this.eye.at.copy(at) } else { const k = ease(this.go); this.eye.from.lerpVectors(this.was.from, from, k); this.eye.at.lerpVectors(this.was.at, at, k) } s.camera.position.copy(this.eye.from); s.camera.lookAt(this.eye.at)
  }
  private spot(x: number, y: number, up = 0) { return v(x * MM, (TALL + (Math.abs(x) < 51 && Math.abs(y) < 35 ? SWELL(x, y) : 0) + up) * MM, -y * MM) }
  /** The silver that sprang up, as it stands over the groove. */
  private spring() {
    const l: THREE.BufferGeometry[] = []; VINE.forEach((line, i) => { const q = this.cut[i]; for (let a = 0; a < line.n; a++) { if (q.silver[a] !== 2) continue; let b = a; const most = a + 15 + ((a * 7 + i * 5) % 14); while (b + 1 < line.n && b < most && q.silver[b + 1] === 2) b++; const n = Math.max(3, Math.ceil((b - a) / 2)), high = Math.min(5, 0.9 + (b - a) * STEP * 0.22), p: V[] = []; for (let j = 0; j <= n; j++) { const t = j / n, k = Math.round(lerp(Math.max(0, a - 1), Math.min(line.n - 1, b + 1), t)), z = high * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.02)) * (0.8 + 0.2 * Math.sin(k * 0.9)), s = this.spot(line.x[k] + 0.35 * Math.sin(k * 0.7), line.y[k] + 0.35 * Math.cos(k * 0.6), 0.15 + z); p.push([s.x, s.y, s.z]) } l.push(rod(p, line.sheet ? 0.0009 : 0.00042, 7, line.sheet ? 0.35 : 1)); a = b } })
    this.sprungs.geometry.dispose(); this.sprungs.geometry = l.length ? join(l) : new THREE.BufferGeometry(); this.sprungs.visible = l.length > 0
  }

  /* ---- time */
  private tick(dt: number): boolean {
    this.time += dt; const calm = still(), U = this.w.u; U.uTime.value = calm ? 0 : this.time; U.uFire.value = 0; let busy = false
    if (this.go < 1) { this.go = Math.min(1, this.go + dt / this.span); busy = true; if (this.then) this.look_.u.uWash.value = ease(this.go); if (this.go >= 1) { const f = this.then; this.then = null; f?.() } }
    if (this.holding && this.go >= 1) this.work(dt); if (this.step === 'paste' && !this.then && R.blacken(this.black, this.paste, dt)) { busy = true; this.feed(); if (this.time - this.counted > 0.2) { this.counted = this.time; this.count() } }
    if (this.step === 'shut') { if (!calm && this.drag === null && this.go >= 1) this.rot += dt * 0.42; const g = this.go >= 1 ? 1 : ease(this.go), y = lerp(BED + 0.01, BOX * MM, g) + 0.03 * Math.sin(g * Math.PI); this.lid.position.y = y; this.lid.rotation.y = this.rot; this.box.rotation.y = this.rot; busy = busy || !calm } else { this.lid.position.y = BED; this.lid.rotation.y = 0 }
    this.tools(calm); this.view_(); this.chips.run(dt, (x, z) => (Math.abs(x) < 0.051 && Math.abs(z) < 0.035 ? BED + (TALL + SWELL(x / MM, z / MM) + 0.2) * MM : Math.abs(x) < 0.085 && Math.abs(z) < 0.057 ? BED + 0.0003 : 0.0004)); this.tell(); return busy || this.holding || this.chips.alive > 0
  }
  private along(l: number, k: number) { const a = l === this.l ? this.k : k, n = Math.max(1, Math.abs(k - a)); let some = false; for (let i = 0; i <= n; i++) some = R.lay(this.cut, l, Math.round(lerp(a, k, i / n))) || some; if (VINE[l].sheet) for (let j = 0; j < VINE[l].n; j++) some = R.lay(this.cut, l, j) || some; if (some) { this.look_.redraw(this.cut, l); noise.lay() } }
  private rubAt(x: number, y: number, much: number) { const s = this.step, n = s === 'file' ? this.filed : s === 'paste' ? this.paste : this.wash; R.rub(n, x, y, s === 'file' ? 10 : 9, much) }
  private work(dt: number) {
    if (LINE.has(this.step)) {
      if (this.self) { this.gone += dt * (this.step === 'lay' ? 70 : SPEED[this.pace]) / STEP; while (this.gone >= 1) { this.gone--; if (this.k < VINE[this.l].n - 1) { this.k++; if (this.step === 'lay') this.along(this.l, this.k) } else { if (this.step !== 'lay') this.ends(); else this.along(this.l, this.k); const n = this.onward(); if (!n) { this.hold(false); return } this.l = n.l; this.k = n.k; if (this.step === 'lay') this.along(n.l, n.k); else this.ends() } } this.x = VINE[this.l].x[this.k]; this.y = VINE[this.l].y[this.k] }
      if (this.step === 'lay') { if (!this.self && !this.off) this.along(this.l, this.k) } else { this.beat += dt * 9; if (this.beat >= 1) { this.beat %= 1; this.blow() } }
    } else {
      if (this.self) { const wx = this.x, wy = this.y; this.sweep += dt * 190; const row = Math.floor(this.sweep / 104), t = (this.sweep % 104) - 52, r = row % 8; this.x = row % 2 ? -t : t; this.y = 33 - r * 9.4; const n = 4; if (Math.abs(wy - this.y) < 1) for (let i = 1; i < n; i++) this.rubAt(lerp(wx, this.x, i / n), this.y, dt * 5) } this.rubAt(this.x, this.y, dt * 9); this.stroke += dt
      if (this.step === 'file') { noise.file(); const ch = R.file(this.cut, this.filed); for (const l of ch) this.look_.redraw(this.cut, l); if (ch.size && this.torn) { this.spring(); if (R.share(this.cut, (q, k) => q.silver[k] === 3) > 0.005) this.said = 'torn' } } else if (this.step === 'paste') noise.mud(); else noise.rag(); this.feed()
    }
    if (this.time - this.counted > 0.15) { this.counted = this.time; this.count() }
  }
  private blow() {
    if (this.off) return; const { l, k } = this, line = VINE[l]
    if (this.step === 'cut') { const was = this.cut[l].depth[k], d = R.chisel(this.cut, l, k); this.look_.redraw(this.cut, l, k - 7, k + 7); noise.chisel(d / R.DEEP); if (d > was && !still()) { const p = this.spot(line.x[k], line.y[k], 0.4).add(this.lid.position); for (let i = 0; i < 2; i++) this.chips.add(p, [(Math.random() - 0.5) * 0.24, 0.15 + Math.random() * 0.3, (Math.random() - 0.5) * 0.24], 0.4 + Math.random() * 0.7) } }
    else { const h = R.tap(this.cut, l, k); this.look_.redraw(this.cut, l, k - 7, k + 7); noise.tap(); if (h === 'lifts') { noise.spring(); this.spring(); this.said = 'lifts' } }
  }
  /** The tool in the hand, and the ring that shows where. */
  private tools(calm: boolean) {
    const s = this.step, ready = this.go >= 1, lineish = LINE.has(s) && !this.off, line = VINE[this.l], k = Math.min(this.k, line.n - 1), x = lineish ? line.x[k] : this.x, y = lineish ? line.y[k] : this.y, p = this.spot(x, y), a = Math.max(0, k - 2), b = Math.min(line.n - 1, k + 2), dir = v(line.x[b] - line.x[a], 0, -(line.y[b] - line.y[a])).normalize(), hit = this.holding ? this.beat : 0.45, lift = calm ? 0 : Math.sin(Math.min(1, hit) * Math.PI)
    this.mark.visible = ready && s !== 'shut' && !this.holding; this.mark.position.copy(p); this.mark.position.y += 0.0005; this.mark.scale.setScalar(LINE.has(s) ? 1 : 4)
    this.chisel.visible = ready && s === 'cut'; if (this.chisel.visible) { const deep = lineish ? this.cut[this.l].depth[k] : 0, up = v(-dir.x * 0.75, 1, -dir.z * 0.75).normalize(), side = dir.clone().cross(up).normalize(); this.chisel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side.clone().cross(up).negate(), up, side.negate())); this.chisel.position.copy(p); this.chisel.position.y -= (this.holding ? deep * 0.8 : -1.2) * MM; const top = this.chisel.position.clone().addScaledVector(up, 0.066); this.hammer.position.copy(top).addScaledVector(up, 0.001 + 0.013 * lift); this.hammer.quaternion.setFromUnitVectors(UP, up); this.hammer.rotateY(0.9) }
    this.hammer.visible = ready && ((s === 'cut' && this.holding) || s === 'tap'); this.hammer.scale.setScalar(s === 'tap' ? 0.62 : 0.8); if (this.hammer.visible && s === 'tap') { this.hammer.position.copy(p); this.hammer.position.y += 0.0004 + 0.011 * lift; this.hammer.quaternion.identity(); this.hammer.rotateY(0.75); this.hammer.rotateX(-0.25 * lift) }
    this.wire.visible = ready && s === 'lay' && !line.sheet; this.flake.visible = ready && s === 'lay' && line.sheet; if (this.wire.visible) { const m = (d: number, up: number, out: number): V => { const q = p.clone().addScaledVector(dir, d); q.y += up; q.z += out; q.x += out * 0.5; return [q.x, q.y, q.z] }, g = rod([m(0, 0.0003, 0), m(0.003, 0.0012, 0), m(0.01, 0.007, 0.003), m(0.018, 0.019, 0.011), m(0.022, 0.04, 0.026), m(0.02, 0.075, 0.05)], 0.00042, 7); this.wire.geometry.dispose(); this.wire.geometry = g } if (this.flake.visible) { const m = Math.floor(line.n / 2); this.flake.position.copy(this.spot(line.x[m], line.y[m], 3)); this.flake.rotation.set(0.12, Math.atan2(line.y[line.n - 1] - line.y[0], line.x[line.n - 1] - line.x[0]), 0.1) }
    this.file.visible = ready && s === 'file'; this.file.position.copy(p); this.file.position.y += 0.0004; this.file.rotation.set(0, -0.5, 0.012); this.rag.visible = ready && (s === 'dark' || s === 'oil'); this.daub.visible = ready && s === 'paste'; for (const o of [this.rag, this.daub]) { o.position.copy(p); o.position.y += this.holding ? 0.0002 : 0.003; o.rotation.y = 0.4 + 0.25 * Math.sin(this.stroke * 6) }
  }
  /** The picture to keep has the whole width to itself: no bench stands beside it. */
  save() { const s = this.stage, was = s.inset; s.inset = { x: 0, y: 0 }; s.fit(); this.view_(true); const kept = s.save('lid'); s.inset = was; s.fit(); this.view_(true); return kept }
  dispose() { if (latest === this) latest = null; noise.hush(); const c = this.stage.canvas; c.removeEventListener('pointermove', this.moved); c.removeEventListener('pointerdown', this.pressed); for (const e of ['pointerup', 'pointercancel'] as const) c.removeEventListener(e, this.lifted_); drop(this.stage.scene); this.airs.forEach((t) => t.dispose()); this.glow.dispose(); this.look_.dispose(); this.w.dispose(); this.stage.dispose() }
}
