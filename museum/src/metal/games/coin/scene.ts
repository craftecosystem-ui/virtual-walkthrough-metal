/** The small mint on the screen: a block with balance, shears and dies, a clay hearth, a tub of water, and a blue cloth for the last look. The coin and what happens to it come from rules.ts and design.ts. */
import * as THREE from 'three'
import { clamp, drop, ease, Stage, still, studio } from '../kit'
import { bloom, light, world, type SkinName } from '../strike/shade'
import * as T from '../strike/shapes'
import { noise as smithy } from '../strike/sounds'
import { bytes, engrave, stamp, type Field, type Picture } from './design'
import * as R from './rules'
import { mint, own, relief, type MintSkin } from './shade'
import * as S from './shapes'
import { noise } from './sounds'

type V = [number, number, number]
export interface View { step: R.Step; weight: 'heavy' | 'light' | 'right'; tilt: number; heat: R.Heat; x: number; y: number; turn: number; outline: string; lx: number; ly: number; straight: boolean; lift: number; working: boolean; far: number; enough: boolean; busy: boolean; design: R.Design; blows: number; full: boolean; done: boolean }
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), MM = 0.001, TAU = Math.PI * 2, UP = v(0, 1, 0)
const TOP = 0.52, PIT = v(-1.02, 0.262, -0.42), TUB = v(0.74, 0, 0.06), DIE = v(0, TOP + S.DIE_TOP, 0.03), SHEAR = v(-0.028, TOP + 0.05, 0.085), SCALE = v(0.03, TOP, -0.075), SHOW = v(6, 1, 0), BIG = 2.2, HALF_T = (R.THICK / 2) * MM
/** The bench has two sets of things: balance and shears, and the dies. Only one stands there at a time. */
const SHOTS: Record<R.Step, { from: V; at: V; wide: number; tall: number }> = {
  trim: { from: [0.3, 0.52, 1], at: [0.018, TOP + 0.082, 0], wide: 0.26, tall: 0.255 }, heat: { from: [0.34, 0.86, 1], at: [PIT.x, PIT.y + 0.03, PIT.z], wide: 0.25, tall: 0.18 }, cool: { from: [0.1, 0.72, 1], at: [TUB.x, 0.405, TUB.z], wide: 0.22, tall: 0.17 },
  set: { from: [0.02, 2.3, 1], at: [DIE.x, DIE.y - 0.002, DIE.z], wide: 0.068, tall: 0.055 }, strike: { from: [0.24, 0.42, 1], at: [DIE.x + 0.012, DIE.y + 0.086, DIE.z], wide: 0.21, tall: 0.272 }, look: { from: [0.05, 0.2, 1], at: [SHOW.x, SHOW.y - 0.001, SHOW.z], wide: 0.082, tall: 0.068 },
}
let latest: CoinScene | null = null
const setLatest = (s: CoinScene) => { latest = s }
/** The running game, for the script that plays and draws it. */
export const running = () => latest

/** Many small soft lights or puffs, moved by hand. */
class Motes {
  readonly points: THREE.Points; private p: Float32Array; private c: Float32Array; private s: Float32Array; private w: Float32Array; private life: Float32Array; private full: Float32Array; private a: Float32Array; private next = 0
  constructor(private n: number, private kind: 'ember' | 'smoke') {
    this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n); this.w = new Float32Array(n * 3); this.life = new Float32Array(n); this.full = new Float32Array(n); this.a = new Float32Array(n); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('aSize', new THREE.BufferAttribute(this.s, 1))
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: kind === 'ember' ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uTall: { value: 800 } }, vertexShader: 'attribute vec4 aColor; attribute float aSize; uniform float uTall; varying vec4 vC; void main() { vC = aColor; vec4 e = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * e; gl_PointSize = clamp(aSize * uTall / -e.z, 0., 400.); }', fragmentShader: 'varying vec4 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = vC.a * (1. - smoothstep(0., 1., d)) * (1. - d * .4); if (a < .002) discard; gl_FragColor = vec4(vC.rgb, a); }' })
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 5
  }
  add(p: THREE.Vector3, w: V, life: number, size: number, c: V, a = 1) { const i = this.next; this.next = (i + 1) % this.n; this.p.set([p.x, p.y, p.z], i * 3); this.w.set(w, i * 3); this.c.set([...c, a], i * 4); this.a[i] = a; this.s[i] = size; this.life[i] = this.full[i] = life }
  run(dt: number, tall: number) {
    let alive = 0; (this.points.material as THREE.ShaderMaterial).uniforms.uTall.value = tall
    for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) { this.s[i] = 0; continue } alive++; this.life[i] -= dt; const k = clamp(this.life[i] / this.full[i]), o = i * 3; for (let j = 0; j < 3; j++) this.p[o + j] += this.w[o + j] * dt; if (this.kind === 'ember') { this.w[o] += (Math.random() - 0.5) * dt * 2; this.w[o + 2] += (Math.random() - 0.5) * dt * 2; this.c.set(light(800 + 600 * k), i * 4); this.c[i * 4 + 3] = Math.min(1, k * 3) } else { this.w[o + 1] *= 1 - dt * 0.6; this.s[i] += dt * 0.055; this.c[i * 4 + 3] = this.a[i] * Math.sin(Math.PI * k) } }
    const g = this.points.geometry; for (const k of ['position', 'aColor', 'aSize']) g.attributes[k].needsUpdate = true; this.points.visible = alive > 0; return alive > 0
  }
}
interface Scrap { m: THREE.Mesh; p: THREE.Vector3; w: THREE.Vector3; r: number; spin: number; lies: boolean }

export class CoinScene {
  readonly stage: Stage; readonly coin: { q: R.Coin }; step: R.Step = 'trim'; working = false; fire = 0.3; lift = 0; lx = 0; ly = 0; aim = 0; ease = false; onChange: () => void = () => {}
  private w = world(); private y = mint(this.w); private glow: ReturnType<typeof bloom>; private key: THREE.SpotLight; private sky: THREE.HemisphereLight; private rim: THREE.DirectionalLight; private n: number; private dies = new Map<Picture, { h: Float32Array; t: THREE.Texture }>(); private fields: { top: Field; under: Field; a: Uint8Array<ArrayBuffer>; b: Uint8Array<ArrayBuffer>; ta: THREE.DataTexture; tb: THREE.DataTexture }
  private body = new THREE.Group(); private disc: S.Disc; private copper: THREE.MeshStandardMaterial; private mesh: THREE.Mesh; private scraps: Scrap[] = []; private bench = new THREE.Group(); private mint = new THREE.Group(); private upper: THREE.Mesh; private lower: THREE.Mesh; private hammer = new THREE.Group(); private shear: THREE.Mesh; private balance = new THREE.Group(); private beam: THREE.Group; private pans: THREE.Group[] = []; private tongs: THREE.Mesh; private water: THREE.Mesh; private stand: THREE.Mesh; private flames: THREE.Mesh[] = []; private ash = new THREE.MeshBasicMaterial()
  private embers = new Motes(110, 'ember'); private smoke = new Motes(200, 'smoke'); private time = 0; private go = 1; private seed = 1; private was = { p: v(0, 0, 0), q: new THREE.Quaternion(), s: 1 }; private eye = { from: v(0, 0, 0), at: v(0, 0, 0) }; private eyeWas = { from: v(0, 0, 0), at: v(0, 0, 0) }; private near = 0; private deep = 0; private closing = 0; private sway = { a: 0.2, w: 0 }; private dipping = -1; private fall = -1; private up = 1; private force = 0; private spin = 0.5; private over = 0; private overTo = 0; private turning = true; private drag: { x: number; y: number; cx: number; cy: number; spin: number } | null = null; private held = false; private last = ''; private snap = 0; private told = 0; private stale = true
  constructor(host: HTMLElement, label: string) {
    const st = (this.stage = new Stage(host, { shadows: true, label })), scene = st.scene; setLatest(this); this.glow = bloom(st); st.resized = () => this.glow.fit(); this.glow.fit(); this.seed = 1 + Math.floor(Math.random() * 50); this.coin = { q: R.fresh(this.seed) }; this.n = st.low ? 256 : 512
    scene.background = new THREE.Color(0.012, 0.01, 0.009); scene.environment = studio(st.renderer); scene.environmentIntensity = 0.8; st.camera.near = 0.02; st.camera.updateProjectionMatrix()
    const key = (this.key = new THREE.SpotLight('#ffe9cc', 30, 9, 0.2, 0.8, 2)); key.castShadow = true; key.shadow.mapSize.set(st.low ? 1024 : 2048, st.low ? 1024 : 2048); key.shadow.camera.near = 0.6; key.shadow.camera.far = 6; key.shadow.bias = -0.00008; key.shadow.normalBias = 0.0003; key.shadow.radius = 3; scene.add(key, key.target)
    scene.add((this.sky = new THREE.HemisphereLight('#d7c6ae', '#7a5638', 0.75))); this.rim = new THREE.DirectionalLight('#a9c1ff', 0.4); this.rim.position.set(3, 2, -2.5); scene.add(this.rim)
    const add = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = scene) => { const k = new THREE.Mesh(g, m); k.castShadow = k.receiveShadow = true; to.add(k); return k }, old = (g: THREE.BufferGeometry, k: SkinName, to?: THREE.Object3D, o: Parameters<typeof this.w.skin>[1] = {}) => add(g, this.w.skin(k, o), to), mk = (g: THREE.BufferGeometry, k: MintSkin, to?: THREE.Object3D, o: Parameters<typeof this.y.skin>[1] = {}) => add(g, this.y.skin(k, o), to)
    const ground = new THREE.PlaneGeometry(9, 7); ground.rotateX(-Math.PI / 2); mk(ground, 'earth'); const back = new THREE.PlaneGeometry(7, 3); back.translate(0, 1.5, -1.75); mk(back, 'clay'); const side = new THREE.PlaneGeometry(6, 3); side.rotateY(Math.PI / 2); side.translate(-2.5, 1.5, 0.8); mk(side, 'clay')
    const log = T.log(); old(log.wood, 'wood'); old(log.hoops, 'iron'); mk(S.board(TOP), 'board'); log.wood.translate(0, -0.004, 0)
    // what the dies carry, and what the coin gets from them
    const n = this.n, f = (): Field => ({ n, h: new Float32Array(n * n), p: new Float32Array(n * n) }), a = new Uint8Array(n * n * 4), b = new Uint8Array(n * n * 4); this.fields = { top: f(), under: f(), a, b, ta: relief(a, n), tb: relief(b, n) }; this.press()
    this.disc = new S.Disc(st.low); this.copper = this.y.skin('copper', { sides: true }); own(this.copper).uTop.value = this.fields.ta; own(this.copper).uUnder.value = this.fields.tb; this.mesh = add(this.disc.geometry, this.copper, this.body); this.mesh.frustumCulled = false; scene.add(this.body)
    // balance and shears
    scene.add(this.bench, this.mint); const block = T.block(0.058, 0.03, 0.12, 0.003); old(block, 'wood', this.bench).position.set(SHEAR.x + 0.004, TOP + 0.015, SHEAR.z - 0.012); const low = mk(S.shearLow(), 'tool', this.bench); low.position.copy(SHEAR).add(v(0, -HALF_T, 0)).add(v(...S.RIVET).multiplyScalar(1)); this.shear = mk(S.shearUp(), 'tool', this.bench); this.shear.position.copy(low.position); const riv = mk(S.rivet(), 'tool', this.bench); riv.position.copy(low.position)
    this.balance.position.copy(SCALE); this.balance.rotation.y = 0.32; this.bench.add(this.balance); mk(S.post(), 'brass', this.balance); this.beam = new THREE.Group(); this.beam.position.y = S.POST; this.balance.add(this.beam); mk(S.beam(), 'brass', this.beam); for (const s of [-1, 1]) { const g = new THREE.Group(); mk(S.pan(), 'brass', g, { side: THREE.DoubleSide }); old(S.cords(), 'haft', g); if (s < 0) mk(S.weightPiece(), 'brass', g).position.y = -S.HANG + 0.0012; this.balance.add(g); this.pans.push(g) }
    // dies and hammer
    this.lower = mk(S.lower(), 'die', this.mint, { mirror: true }); this.lower.position.copy(DIE); old(S.collar(), 'iron', this.mint).position.copy(DIE); this.upper = mk(S.upper(), 'die', this.mint); own(this.upper.material as THREE.Material).uTop.value = this.die('flower').t; const h = T.hammer(); old(h.head, 'iron', this.hammer); old(h.haft, 'haft', this.hammer); this.mint.add(this.hammer); this.choose(this.coin.q.design)
    // hearth
    mk(S.hearth(), 'clay').position.set(PIT.x, 0, PIT.z); const lump = T.lump(), N = 560, heat = new Float32Array(N * 3), coals = new THREE.InstancedMesh(lump, this.w.skin('coal'), N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(); let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < N; i++) { const an = rnd() * TAU, r = Math.sqrt(rnd()), near = Math.exp(-(r * r) * 1.9), s = 0.009 + rnd() * 0.013; Q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)); coals.setMatrixAt(i, M.compose(v(PIT.x + Math.cos(an) * r * 0.183, PIT.y - 0.03 + (i > 420 ? -0.012 : r < 0.17 ? 0.004 : near * 0.03 + rnd() * 0.02), PIT.z + Math.sin(an) * r * 0.183), Q, v(s, s, s))); heat.set([clamp(near * 1.1 - rnd() * 0.12), rnd(), 0], i * 3) }
    lump.setAttribute('aHeat', new THREE.InstancedBufferAttribute(heat, 3)); coals.frustumCulled = false; scene.add(coals)
    const under = new THREE.CircleGeometry(0.19, 40); under.rotateX(-Math.PI / 2); const ash = new THREE.Mesh(under, this.ash); ash.position.set(PIT.x, PIT.y - 0.042, PIT.z); scene.add(ash)
    const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: this.w.u.uTime, uFire: this.w.u.uFire, uGrain: this.w.u.uGrain }, vertexShader: 'varying vec2 vU; varying float vK; void main() { vU = uv; vK = modelMatrix[3].x * 31. + modelMatrix[3].z * 17.; vec4 e = modelViewMatrix * vec4(0., position.y, 0., 1.); e.x += position.x; gl_Position = projectionMatrix * e; }', fragmentShader: 'varying vec2 vU; varying float vK; uniform float uTime, uFire; uniform sampler2D uGrain; void main() { float y = vU.y, n = texture2D(uGrain, vec2(vU.x * .16 + vK, y * .2 - uTime * .42 + vK)).r, m = texture2D(uGrain, vec2(vU.x * .4 - vK, y * .34 - uTime * .7)).r; float x = (vU.x - .5) * 2. + (n - .5) * 1.5 * y, body = 1. - smoothstep(0., (1. - y) * (.35 + uFire * .55), abs(x)); float a = body * smoothstep(.28, .72, m + .45 * (1. - y)) * smoothstep(0., .1, y) * (1. - y) * smoothstep(.22, .8, uFire); gl_FragColor = vec4(mix(vec3(3.2, .62, .06), vec3(5.5, 2.5, .55), clamp(1. - y * 1.6, 0., 1.)) * a * .22, 1.); }' })
    for (let i = 0; i < 10; i++) { const g = new THREE.PlaneGeometry(0.12, 0.13 + 0.02 * (i % 3)); g.translate(0, 0.05, 0); const m = new THREE.Mesh(g, fm), r = 0.09 + 0.05 * Math.sqrt(i / 9); m.position.set(PIT.x + Math.cos(i * 2.4) * r, PIT.y + 0.01, PIT.z + Math.sin(i * 2.4) * r - 0.02); m.renderOrder = 4; m.frustumCulled = false; this.flames.push(m); scene.add(m) }
    // tub and tongs
    const tub = T.tub(0.2, 0.42), wood = old(tub.wood, 'wood'), hoops = old(tub.hoops, 'iron', undefined, { side: THREE.DoubleSide }); wood.position.copy(TUB); hoops.position.copy(TUB); const disc = new THREE.CircleGeometry(tub.r, 64); disc.rotateX(-Math.PI / 2); this.water = old(disc, 'water'); this.water.castShadow = false; this.water.position.set(TUB.x, 0.375, TUB.z); this.tongs = old(T.tongs(), 'iron'); this.tongs.scale.setScalar(0.42)
    // the cloth
    const cl = mk(S.cloth(), 'cloth', undefined, { side: THREE.DoubleSide }); cl.position.copy(SHOW).add(v(0, -0.0338, 0)); this.stand = old(S.stand(), 'haft'); this.stand.scale.setScalar(BIG)
    scene.add(this.embers.points, this.smoke.points); this.dress(); this.build(); const to = this.pose(); this.was = to; this.look(true); st.tick = (dt) => this.tick(dt); st.paint = () => this.glow.paint(this.time)
    const c = st.canvas; c.addEventListener('pointermove', this.moved); c.addEventListener('pointerdown', this.pressed); for (const k of ['pointerup', 'pointercancel'] as const) c.addEventListener(k, this.lifted)
  }
  private die(p: Picture) { let d = this.dies.get(p); if (!d) { const h = engrave(p, this.n); d = { h, t: relief(bytes(h, null, this.n), this.n) }; this.dies.set(p, d) } return d }
  /** Gives the coin what its blows have made of it. */
  private press() { const f = this.fields, q = this.coin.q; stamp(q, this.die('flower').h, this.n, false, f.top); stamp(q, this.die(q.design).h, this.n, true, f.under); bytes(f.top.h, f.top.p, this.n, f.a); bytes(f.under.h, f.under.p, this.n, f.b); f.ta.needsUpdate = f.tb.needsUpdate = true; this.stale = true }

  /* ---- what the hand does */
  private flat(e: PointerEvent, y: number) { const p = this.stage.ndc(e), r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(p.x, p.y), this.stage.camera); return r.ray.intersectPlane(new THREE.Plane(UP, -y), v(0, 0, 0)) }
  private moved = (e: PointerEvent) => {
    if (this.go < 1) return; const q = this.coin.q
    if (this.step === 'set' && this.drag) { const p = this.flat(e, DIE.y); if (p) { q.x = 0; q.y = 0; R.move(q, this.drag.cx + (p.x - this.drag.x) * 1000, this.drag.cy - (p.z - this.drag.y) * 1000); this.tell() } } else if (this.step === 'look' && this.drag) { this.spin = this.drag.spin + (e.clientX - this.drag.x) * 0.011 }
    else if (this.step === 'strike' && this.fall < 0 && !this.ease) { const p = this.stage.ndc(e), a = v(DIE.x, DIE.y + S.PUNCH + 0.008, DIE.z).project(this.stage.camera), k = 3.1; this.leanTo((p.x - a.x) * this.stage.camera.aspect * k, (p.y - a.y) * k) } this.stage.invalidate()
  }
  private pressed = (e: PointerEvent) => {
    if (e.button > 0 || this.go < 1) return; const c = this.stage.canvas, q = this.coin.q; c.focus({ preventScroll: true }); c.setPointerCapture?.(e.pointerId)
    if (this.step === 'set') { const p = this.flat(e, DIE.y); if (p) this.drag = { x: p.x, y: p.z, cx: q.x, cy: q.y, spin: 0 } } else if (this.step === 'look') { this.drag = { x: e.clientX, y: 0, cx: 0, cy: 0, spin: this.spin }; this.turning = false } else { if (this.step === 'strike') this.moved(e); this.held = true; this.work(true) }
  }
  private lifted = () => { if (this.drag && this.step === 'set') noise.set(); this.drag = null; if (this.held) { this.held = false; this.work(false) } }
  private leanTo(x: number, y: number) { const l = Math.hypot(x, y), k = l > 1 ? 1 / l : 1; this.lx = x * k; this.ly = y * k; this.tell() }
  /** The arrow keys. */
  arrow(x: number, y: number) { if (this.go < 1) return; const q = this.coin.q; if (this.step === 'trim') this.aim = (this.aim + x * 2 + R.ROUND) % R.ROUND; else if (this.step === 'set') { R.move(q, x * 0.25, y * 0.25) } else if (this.step === 'strike') this.leanTo(this.lx + x * 0.07, this.ly + y * 0.07); else if (this.step === 'look') { this.turning = false; this.spin += x * 0.14 } this.tell(); this.stage.invalidate() }
  /** To cut, to blow, to lift the hammer: as long as the hand holds. */
  work(on: boolean) {
    if (on === this.working) return; if (on && (this.go < 1 || !['trim', 'heat', 'strike', 'cool'].includes(this.step))) return; const q = this.coin.q
    if (on && this.step === 'cool') { this.dip(); return } if (on && this.step === 'strike') { if (this.fall >= 0 || q.blows.length >= R.MOST) return; this.lift = 0; noise.lift() } if (on && this.step === 'heat') smithy.bellows(); this.working = on
    if (!on && this.step === 'trim') this.cut(); if (!on && this.step === 'strike') { this.force = Math.max(0.1, this.lift); this.fall = 0 } this.tell(); this.stage.invalidate()
  }
  private cut() { const q = this.coin.q; if (this.deep < 0.05) { this.deep = 0; return } const before = q.edge.slice(); R.snip(q, this.aim, this.deep); noise.snip(); this.closing = 1; const s = S.sliver(before, q.edge); this.deep = 0; this.aim = R.widest(q); this.stale = true
    if (s) { const m = new THREE.Mesh(s.g, this.copper); m.castShadow = m.receiveShadow = true; m.quaternion.copy(this.body.quaternion); const p = v(...s.c).applyQuaternion(this.body.quaternion).add(this.body.position); this.scraps.push({ m, p, w: v(0.5 + Math.random() * 0.3, 0.3, 0.12 + (Math.random() - 0.5) * 0.24), r: 0, spin: 6 + Math.random() * 9, lies: false }); this.bench.add(m); if (this.scraps.length > 14) { const x = this.scraps.shift()!; x.m.removeFromParent(); x.m.geometry.dispose() } } }
  dip() { if (this.step !== 'cool' || this.dipping >= 0 || this.go < 1 || this.coin.q.wet) return; this.dipping = 0; smithy.quench(this.coin.q.temp); this.tell(); this.stage.invalidate() }
  choose(d: R.Design) { this.coin.q.design = d; own(this.lower.material as THREE.Material).uTop.value = this.die(d).t; if (this.coin.q.blows.length) this.press(); this.tell(); this.stage.invalidate() }
  flip() { if (this.step !== 'look') return; this.overTo += 1; noise.turn(); this.stage.invalidate() }
  /** What Space does where a hold makes no sense. */
  once() { if (this.step === 'cool') this.dip(); else if (this.step === 'look') this.flip() }
  get enough() { return R.enough(this.coin.q, this.step) && !this.working && this.dipping < 0 && this.fall < 0 }
  next() { if (this.go < 1 || !this.enough || this.step === 'look') return; this.to(R.STEPS[R.STEPS.indexOf(this.step) + 1]) }
  private to(s: R.Step) {
    this.working = false; this.held = false; this.drag = null; this.deep = 0; this.lift = 0; this.fall = -1; this.dipping = -1; this.was = { p: this.body.position.clone(), q: this.body.quaternion.clone(), s: this.body.scale.x }; this.eyeWas = { from: this.eye.from.clone(), at: this.eye.at.clone() }; const far = s === 'look' || this.step === 'look'; this.step = s; this.go = still() || far ? 1 : 0; const k = this.seed * 1.3
    if (s === 'heat') this.fire = 0.42; if (s === 'strike') { this.up = 1; this.leanTo(0.42 * Math.cos(k), 0.36 * Math.sin(k)); if (this.ease) this.leanTo(0, 0) } if (s === 'look') { this.spin = 0.45 + Math.PI; this.over = this.overTo = 0; this.turning = !still() } if (s === 'trim') this.aim = R.widest(this.coin.q)
    this.dress(); this.stale = true; if (far) this.was = this.pose(); if (this.go >= 1) this.look(true); this.tell(); this.stage.invalidate()
  }
  /** A new blank from the heap, the same dies. */
  again() { this.seed++; this.coin.q = R.another(this.coin.q, this.seed); this.press(); this.sweep(); noise.hush(); this.near = 0; this.sway = { a: 0.25, w: 0 }; noise.pan(); this.to('trim') }
  private sweep() { for (const s of this.scraps) { s.m.removeFromParent(); s.m.geometry.dispose() } this.scraps = [] }
  view(): View {
    const q = this.coin.q, s = this.step, o: string[] = []; for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU, r = S.edgeAt(q, a, S.spread(q)), c = a - q.turn; o.push(`${(Math.cos(c) * r + q.x).toFixed(2)} ${(Math.sin(c) * r - q.y).toFixed(2)}`) }
    return { step: s, weight: R.scales(q), tilt: clamp((R.weight(q) - 1) * 2.4, -0.3, 0.3), heat: R.heatOf(q), x: q.x, y: q.y, turn: q.turn, outline: `M${o.join('L')}Z`, lx: this.lx, ly: this.ly, straight: Math.hypot(this.lx, this.ly) < 0.2, lift: this.lift, working: this.working, far: s === 'strike' ? this.lift : R.progress(q, s), enough: this.enough, busy: this.go < 1, design: q.design, blows: q.blows.length, full: q.blows.length >= R.MOST, done: s === 'look' }
  }
  private tell() { const w = this.view(), k = JSON.stringify({ ...w, far: Math.round(w.far * 50), lift: Math.round(w.lift * 30), tilt: Math.round(w.tilt * 100), lx: Math.round(w.lx * 40), ly: Math.round(w.ly * 40), outline: '' }) + (this.stale ? this.time : ''); if (k !== this.last) { this.last = k; this.onChange() } }

  /* ---- the pictures */
  private dress() { const s = this.step, die = s === 'set' || s === 'strike'; this.bench.visible = !die; this.mint.visible = die; this.upper.visible = this.hammer.visible = s === 'strike'; this.tongs.visible = s === 'heat' || s === 'cool'; this.stand.visible = s === 'look' }
  private build() { const q = this.coin.q, struck = q.blows.length > 0; this.disc.shape(q, struck ? this.fields.top : null, struck ? this.fields.under : null); this.stale = false }
  private panAt(i: number) { return v((i ? 1 : -1) * S.BEAM, 0, 0).applyAxisAngle(v(0, 0, 1), -this.sway.a).add(v(0, S.POST - 0.0035, 0)) }
  private yaw() { const k = Math.floor(this.over); return this.spin + Math.PI * (k + ease(this.over - k)) }
  /** Where the coin is now, how it lies and how large it is shown. */
  private pose(): { p: THREE.Vector3; q: THREE.Quaternion; s: number } {
    const q = this.coin.q, turn = new THREE.Quaternion(); if (this.step === 'trim') {
      const pan = this.panAt(1).add(v(0, -S.HANG + 0.0014 + HALF_T, 0)).applyEuler(this.balance.rotation).add(SCALE), a = (this.aim / R.ROUND) * TAU, k = ease(this.near), r = q.edge[this.aim] * MM, at = v(SHEAR.x - r + this.deep * MM + 0.0042, SHEAR.y + 0.0004, SHEAR.z - 0.016), p = pan.lerp(at, k); p.y += Math.sin(k * Math.PI) * 0.035; return { p, q: turn.setFromAxisAngle(UP, a), s: 1 }
    }
    if (this.step === 'heat') return { p: v(PIT.x, PIT.y + 0.0105, PIT.z), q: turn.setFromEuler(new THREE.Euler(0.1, 0.4, -0.06)), s: 1 }
    if (this.step === 'cool') { const k = this.dipping < 0 ? 0 : Math.sin(clamp(this.dipping / 1.9) * Math.PI) ** 0.6; return { p: v(TUB.x + 0.005, 0.43 - 0.115 * k, TUB.z + 0.02), q: turn.setFromEuler(new THREE.Euler(0.95, 0.3, 0.1)), s: 1 } }
    if (this.step === 'look') return { p: SHOW.clone().add(v(0, -0.0281 + (S.edgeAt(q, Math.PI / 2, S.spread(q)) * MM) * BIG, 0)), q: turn.setFromAxisAngle(UP, this.yaw()).multiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), Math.PI / 2)), s: BIG }
    return { p: v(DIE.x + q.x * MM, DIE.y + HALF_T + (q.blows.length ? 0 : 0.0001), DIE.z - q.y * MM), q: turn.setFromAxisAngle(UP, q.turn), s: 1 }
  }
  look(now = false) {
    const s = this.stage, last = this.step === 'look', under = !last ? 0 : s.inset.x && !s.clear ? Math.min(0.42, 215 / s.h) : s.inset.y ? Math.max(0, 0.45 * s.h - s.inset.y) / s.open.h : 0 /* on a phone the card at the end is higher than the bench it covers */, o = SHOTS[this.step], f = 2 * Math.tan((s.camera.fov * Math.PI) / 360), d = Math.max((o.wide / f) * (s.h / s.open.w), (o.tall / f / (1 - under)) * (s.h / s.open.h)), at = v(o.at[0], o.at[1] - (under / 2) * ((d * f * s.open.h) / s.h) - (this.kept ? 0.07 * o.tall : 0), o.at[2]), from = v(...o.from).normalize().multiplyScalar(this.kept ? d * 1.22 : d).add(at)
    if (now || this.go >= 1) { this.eye.from.copy(from); this.eye.at.copy(at) } else { const k = ease(this.go); this.eye.from.lerpVectors(this.eyeWas.from, from, k); this.eye.at.lerpVectors(this.eyeWas.at, at, k); this.eye.from.y += Math.sin(k * Math.PI) * 0.12 }
    s.camera.position.copy(this.eye.from); s.camera.lookAt(this.eye.at); const low = this.step === 'set' || this.step === 'strike'; this.key.position.copy(last ? v(SHOW.x - 1.25, SHOW.y + 1.2, 1.75) : low ? v(-1.7, TOP + 1.25, 0.75) : v(-0.85 + this.eye.at.x * 0.6, 2.5, 1.55)); this.key.target.position.copy(last ? SHOW : this.eye.at); const dusk = this.step === 'heat' ? 0.4 : 1, k = now ? 1 : 0.08; this.key.intensity += ((last ? 44 : 34 * dusk) - this.key.intensity) * k; this.sky.intensity += (0.75 * (last ? 0.75 : dusk) - this.sky.intensity) * k; this.stage.scene.environmentIntensity = last ? 1.35 : 0.8; this.rim.intensity += ((last ? 1.1 : 0.4) - this.rim.intensity) * k
  }

  /* ---- time */
  private tick(dt: number): boolean {
    this.time += dt; const q = this.coin.q, s = this.step, calm = still(), u = this.w.u, c = own(this.copper); u.uTime.value = calm ? 0 : this.time; let busy = this.go < 1; if (this.go < 1) this.go = Math.min(1, this.go + dt / 0.95); const ready = this.go >= 1
    // the shears and the balance
    if (s === 'trim') {
      const to = this.working || this.closing > 0 ? 1 : 0, was = this.near; this.near = calm ? to : clamp(this.near + (to > this.near ? dt / 0.42 : -dt / 0.5)); if (was > 0.05 && this.near <= 0.05 && !this.working) { noise.pan(); this.sway.w += 0.5 } if (this.working && this.near >= 1) { this.deep = Math.min(2.4, this.deep + dt * 0.75) } this.closing = Math.max(0, this.closing - dt / 0.35)
      const full = this.near < 0.05, want = full ? clamp((R.weight(q) - 1) * 2.4, -0.3, 0.3) : -0.3, y = this.sway; if (calm) y.a = want; else { y.w += (-38 * (y.a - want) - 3.1 * y.w) * dt; y.a = clamp(y.a + y.w * dt, -0.34, 0.34); if (Math.abs(y.a) >= 0.34) y.w *= -0.3 } this.beam.rotation.z = -y.a; this.pans.forEach((g, i) => { g.position.copy(this.panAt(i)); g.rotation.z = calm ? 0 : clamp(y.w * 0.05, -0.1, 0.1) }); if (this.near > 0 || Math.abs(y.w) > 0.002 || Math.abs(y.a - want) > 0.002) busy = true
    }
    this.shear.rotation.x = -0.5 * (this.closing > 0 ? 1 - Math.sin(Math.min(1, (1 - this.closing) * 1.8) * Math.PI * 0.5 + (this.closing < 0.45 ? (0.45 - this.closing) * 3.4 : 0)) : 1)
    for (const f of this.scraps) { if (!f.lies) { busy = true; f.w.y -= 9.8 * dt; f.p.addScaledVector(f.w, dt); f.m.rotateX(f.spin * dt); if (f.p.y < TOP + HALF_T) { f.p.y = TOP + HALF_T; f.lies = true; f.m.rotation.set(0, Math.random() * 6, 0) } } f.m.position.copy(f.p) }
    // the fire
    const hearth = s === 'heat'; if (hearth) { this.fire = R.kindle(this.fire, this.working, dt); busy = true; if (this.working) smithy.bellows(); if (ready) { const burnt = q.burnt; R.heat(q, this.fire, dt * (this.ease ? 0.8 : 1)); if (q.burnt !== burnt) this.stale = true } if (this.time - this.snap > 0.25 + Math.random() * 0.8) { this.snap = this.time; smithy.crackle(0.1 + this.fire * 0.16) } } u.uFire.value += (this.fire * 0.78 - u.uFire.value) * (1 - Math.exp(-dt * 5))
    // the water
    if (this.dipping >= 0) { const before = this.dipping; this.dipping += dt * (calm ? 3 : 1); busy = true; if (before < 0.35 && this.dipping >= 0.35) { const hot = q.temp; if (!calm) for (let i = 0; i < 120 * clamp((hot - 100) / 500); i++) this.smoke.add(v(TUB.x + (Math.random() - 0.5) * 0.07, 0.38, TUB.z + 0.02 + (Math.random() - 0.5) * 0.06), [(Math.random() - 0.5) * 0.12, 0.1 + Math.random() * 0.24, (Math.random() - 0.5) * 0.08], 0.8 + Math.random() * 1.5, 0.03 + Math.random() * 0.03, [0.8, 0.82, 0.84], 0.045); R.dip(q) } if (this.dipping >= 1.9) { this.dipping = -1; q.wet = true } }
    // the hammer
    if (s === 'strike') {
      if (this.ease) { this.lx *= Math.exp(-dt * 5); this.ly *= Math.exp(-dt * 5) } if (this.working) { this.lift = Math.min(1, this.lift + dt / 1.25); busy = true } const down = this.working || this.fall >= 0; this.up = clamp(this.up + (down ? -dt / 0.2 : dt / 0.45) * (calm ? 9 : 1)); if (this.up > 0 && this.up < 1) busy = true
      if (this.fall >= 0) { const b = this.fall; this.fall += dt; busy = true; const hit = 0.13 + 0.05 * (1 - this.force); if (b < hit && this.fall >= hit) { noise.blow(this.force, q.soft); R.blow(q, this.force, this.lx, this.ly); this.press() } if (this.fall > 0.62) { this.fall = -1; this.lift = 0; if (!this.ease) { const k = this.seed + q.blows.length * 2; this.leanTo(0.36 * Math.cos(k), 0.36 * Math.sin(k)) } } }
    }
    if (s === 'look') { if (this.turning && !calm) this.spin += dt * 0.42; if (this.over < this.overTo) { this.over = calm ? this.overTo : Math.min(this.overTo, this.over + dt / 0.8); busy = true } }
    c.uPart.value = q.temp; c.uScale.value += (q.scale * 0.95 - c.uScale.value) * (1 - Math.exp(-dt * 6)); c.uBurnt.value = Math.min(1, q.burnt * 2.2); c.uWet.value += ((q.wet && s === 'cool' ? 1 : 0) - c.uWet.value) * (1 - Math.exp(-dt * 3)); if (this.stale) { this.build(); this.tell() }
    // its place
    const to = this.pose(), e = ease(this.go); if (this.go < 1) { this.body.position.lerpVectors(this.was.p, to.p, e); this.body.position.y += Math.sin(e * Math.PI) * 0.1; this.body.quaternion.slerpQuaternions(this.was.q, to.q, e) } else { this.body.position.copy(to.p); this.body.quaternion.copy(to.q) } this.body.scale.setScalar(to.s); if (s === 'look') { this.stand.position.copy(SHOW).add(v(0, -0.0252, 0)); this.stand.rotation.y = this.yaw() }
    this.look(ready); this.tools(); this.shine(calm)
    const tall = this.stage.renderer.domElement.height / (2 * Math.tan((this.stage.camera.fov * Math.PI) / 360)); this.embers.run(dt, tall); if (this.smoke.run(dt, tall)) busy = true
    if (!calm && hearth && Math.random() < dt * (this.working ? 30 : 3 * this.fire)) this.embers.add(v(PIT.x + (Math.random() - 0.5) * 0.24, PIT.y + 0.03, PIT.z + (Math.random() - 0.5) * 0.24), [(Math.random() - 0.5) * 0.2, 0.35 + Math.random() * 0.6, (Math.random() - 0.5) * 0.2], 0.6 + Math.random() * 0.9, 0.003 + Math.random() * 0.002, [5, 2, 0.4])
    if (this.time - this.told > 0.1) { this.told = this.time; this.tell() } { const k = u.uFire.value; this.ash.color.setRGB(0.25 + 2.6 * k * k, 0.03 + 0.95 * k ** 3, 0.004 + 0.1 * k ** 4) } for (const f of this.flames) f.visible = hearth && u.uFire.value > 0.24; return busy || !calm || this.working
  }
  private tools() {
    if (this.tongs.visible) { const away = this.step === 'heat' ? v(-0.86, 0.5, 0.42) : v(0.32, 0.8, -0.25); away.normalize(); const flat = this.step === 'heat' ? v(0.1, 1, 0) : v(0, 0.55, 0.83).applyAxisAngle(UP, 0.3), x = away.clone().negate(), y = flat.addScaledVector(x, -flat.dot(x)).normalize(); this.tongs.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); this.tongs.position.copy(this.body.position).addScaledVector(away, 0.0085); if (this.step === 'heat') this.tongs.position.addScaledVector(away, 0.05 * ease(this.go)); this.tongs.visible = this.step === 'cool' }
    if (this.step !== 'strike') return; const q = this.coin.q, high = q.blows.length ? S.RISE * 0.6 * MM : 0, rise = this.up, off = DIE.clone().add(v(0, 2 * HALF_T + high + 0.0006 + 0.006 * rise + (q.blows.length ? 0.03 * rise : 0), 0)); if (q.blows.length) off.add(v(0.034 * rise, 0.012 * rise, -0.03 * rise))
    const l = Math.hypot(this.lx, this.ly), axis = l > 0.001 ? v(-this.ly, 0, -this.lx).normalize() : v(1, 0, 0), Q = new THREE.Quaternion().setFromAxisAngle(axis, 0.24 * l); this.upper.position.copy(off); this.upper.quaternion.copy(Q); const head = v(0, S.PUNCH, 0).applyQuaternion(Q).add(off), hit = 0.13 + 0.05 * (1 - this.force), h = this.fall < 0 ? 0.014 + 0.05 * ease(this.lift) : this.fall < hit ? (0.014 + 0.05 * ease(this.force)) * (1 - (this.fall / hit) ** 2) : 0.03 * Math.sin(clamp((this.fall - hit) / 0.45) * Math.PI) + 0.014 * clamp((this.fall - hit) / 0.45)
    this.hammer.scale.setScalar(0.54); this.hammer.position.copy(head).add(v(0, h, 0)); this.hammer.quaternion.setFromAxisAngle(UP, 1.15).multiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), -h * 5))
  }
  private shine(calm: boolean) {
    const u = this.w.u, q = this.coin.q, beat = calm ? 1 : 1 + 0.07 * Math.sin(this.time * 9.1) + 0.05 * Math.sin(this.time * 23.7), c = light(790 + 440 * u.uFire.value); u.uBed.value.set(PIT.x, PIT.y + 0.07, PIT.z); u.uCoals.value.set(c[0], c[1], c[2]).multiplyScalar(0.62 * beat); if (q.temp > 560 && this.step !== 'heat') { const l = light(q.temp); u.uA.value.copy(this.body.position); u.uB.value.copy(this.body.position).add(v(0.001, 0, 0)); u.uHot.value.set(l[0], l[1], l[2]).multiplyScalar(0.8) } else u.uHot.value.set(0, 0, 0)
  }
  /** The picture to keep: the piece in the middle, without the room that the tools take from it on the screen. */
  private kept = false
  save() { const s = this.stage, was = s.inset; s.inset = { x: 0, y: 0 }; this.kept = true; s.fit(); this.look(true); const kept = s.save('coin'); this.kept = false; s.inset = was; s.fit(); this.look(true); return kept }
  dispose() { if (latest === this) latest = null; noise.hush(); smithy.hush(); const c = this.stage.canvas; c.removeEventListener('pointermove', this.moved); c.removeEventListener('pointerdown', this.pressed); for (const k of ['pointerup', 'pointercancel'] as const) c.removeEventListener(k, this.lifted); drop(this.stage.scene); for (const d of this.dies.values()) d.t.dispose(); this.fields.ta.dispose(); this.fields.tb.dispose(); this.y.dispose(); this.glow.dispose(); this.w.dispose(); this.stage.dispose() }
}
