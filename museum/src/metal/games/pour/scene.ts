/** The bell maker's yard on the screen: a block to work on, a clay hearth, a wall with a peg. The core and its wax, the clay, the fire, the crucible and the bell, all from rules.ts. */
import * as THREE from 'three'
import { clamp, drop, ease, lerp, Stage, still, studio } from '../kit'
import { bloom, light, world, type SkinName } from '../strike/shade'
import * as T from '../strike/shapes'
import { noise as smithy } from '../strike/sounds'
import * as R from './rules'
import { yard, type YardSkin } from './shade'
import * as S from './shapes'
import { noise } from './sounds'

type V = [number, number, number]
export type Place = 'bench' | 'fire' | 'wall'
export interface View { step: R.Step; heat: R.Heat; stream: R.Stream; tilt: number; working: boolean; off: boolean; far: number; enough: boolean; busy: boolean; vents: number; canVent: boolean; mouthUp: boolean; metal: boolean; over: boolean; shape: S.Section; whole: boolean; done: boolean }
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), MM = 0.001, RAD = Math.PI / 180
const TOP = 0.52, PIT = v(-1.02, 0.262, -0.42), PEG = v(6, 1.66, 0.085), HANG = 0.052
const PLACE: Record<R.Step, Place> = { wax: 'bench', vents: 'bench', clay: 'bench', fire: 'fire', melt: 'fire', pour: 'bench', break: 'bench', cut: 'bench', ring: 'wall' }
/** With its mouth up the bell stands in a heap of sand, else on a wooden disc. */
const UP: Record<R.Step, boolean> = { wax: false, vents: true, clay: false, fire: false, melt: false, pour: true, break: false, cut: true, ring: false }
/** The window in the clay through which the pour is seen, in angles from the runner, and how the mould is turned for it. */
const SLIT: [number, number] = [0, 150], POUR_SPIN = 166, UP_SPIN = 148
const SHOTS: Record<R.Step, { from: V; at: V; wide: number; tall: number }> = {
  wax: { from: [0.22, 0.34, 1], at: [0, TOP + 0.075, 0], wide: 0.24, tall: 0.19 }, vents: { from: [0.16, 0.72, 1], at: [0, TOP + 0.07, 0], wide: 0.24, tall: 0.19 }, clay: { from: [0.22, 0.34, 1], at: [0, TOP + 0.075, 0], wide: 0.27, tall: 0.21 },
  fire: { from: [0.5, 0.62, 1], at: [PIT.x, PIT.y + 0.075, PIT.z], wide: 0.52, tall: 0.42 }, melt: { from: [0.4, 0.86, 1], at: [PIT.x, PIT.y + 0.07, PIT.z], wide: 0.42, tall: 0.34 },
  pour: { from: [0.1, 0.44, 1], at: [-0.026, TOP + 0.114, 0], wide: 0.29, tall: 0.25 }, break: { from: [0.22, 0.4, 1], at: [0, TOP + 0.075, 0], wide: 0.27, tall: 0.21 }, cut: { from: [0.2, 0.62, 1], at: [0, TOP + 0.065, 0], wide: 0.25, tall: 0.2 }, ring: { from: [0.24, -0.02, 1], at: [PEG.x, PEG.y - 0.098, PEG.z], wide: 0.24, tall: 0.235 },
}
let latest: PourScene | null = null
const setLatest = (s: PourScene) => { latest = s }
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
    const g = this.points.geometry; for (const k of ['position', 'aColor', 'aSize']) g.attributes[k].needsUpdate = true; this.points.visible = alive > 0
  }
}
/** The crumbs are drawn near their true size, so that the grain on them is not shrunk. */
const UNIT = 0.012
/** Crumbs of burnt clay, or drops of brass: they fly, fall and stay lying. */
class Crumbs {
  readonly mesh: THREE.InstancedMesh; private x: Float32Array; private w: Float32Array; private r: Float32Array; private z: Float32Array; private next = 0; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler()
  constructor(private n: number, m: THREE.Material) { this.x = new Float32Array(n * 3); this.w = new Float32Array(n * 3); this.r = new Float32Array(n * 3); this.z = new Float32Array(n); const g = T.lump(); g.scale(UNIT, UNIT, UNIT); this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.sweep() }
  add(p: THREE.Vector3, w: V, size: number) { const i = this.next; this.next = (i + 1) % this.n; this.x.set([p.x, p.y, p.z], i * 3); this.w.set(w, i * 3); this.r.set([Math.random() * 6, Math.random() * 6, (Math.random() - 0.5) * 24], i * 3); this.z[i] = size }
  run(dt: number) { let any = false; for (let i = 0; i < this.n; i++) { const o = i * 3; if (!this.z[i] || this.w[o + 1] === 0) continue; any = true; this.w[o + 1] -= 9.8 * dt; for (let j = 0; j < 3; j++) this.x[o + j] += this.w[o + j] * dt; this.r[o] += this.r[o + 2] * dt; const d = Math.hypot(this.x[o], this.x[o + 2]), floor = (d < 0.09 ? TOP + 0.018 : d < 0.3 ? TOP : 0) + this.z[i] * 0.45; if (this.x[o + 1] < floor && this.x[o + 1] > floor - 0.05) { this.x[o + 1] = floor; const up = Math.abs(this.w[o + 1]) * 0.25; if (up < 0.12) { this.w[o + 1] = 0; if (d < 0.088) { this.x[o] *= 0.1 / d; this.x[o + 2] *= 0.1 / d; this.x[o + 1] = TOP + this.z[i] * 0.45 } } else { this.w[o + 1] = up; this.w[o] *= 0.5; this.w[o + 2] *= 0.5 } } else if (this.x[o + 1] < -0.1) this.z[i] = 0; this.set(i) } if (any) this.mesh.instanceMatrix.needsUpdate = true; return any }
  private set(i: number) { const o = i * 3, s = this.z[i]; this.e.set(this.r[o], this.r[o + 1], 0); this.mesh.setMatrixAt(i, this.m.compose(v(this.x[o], this.x[o + 1], this.x[o + 2]), this.q.setFromEuler(this.e), v(s, s * 0.72, s).divideScalar(UNIT))) }
  sweep() { this.z.fill(0); this.w.fill(0); this.m.makeScale(0, 0, 0); for (let i = 0; i < this.n; i++) this.mesh.setMatrixAt(i, this.m); this.mesh.instanceMatrix.needsUpdate = true }
}

export class PourScene {
  readonly stage: Stage; readonly bell: { q: R.Bell } = { q: R.fresh() }
  step: R.Step = 'wax'; at = 0.12; aim = 120; off = false; tilt = 0; working = false; fire = 0.3; ease = false; onChange: () => void = () => {}
  private w = world(); private y = yard(this.w); private glow: ReturnType<typeof bloom>; private key: THREE.SpotLight; private sky: THREE.HemisphereLight
  private body = new THREE.Group(); private wall: S.Wall; private mould = new S.Mould(); private cast: THREE.Mesh; private loop: THREE.Mesh; private rods: THREE.Mesh[] = []; private core: THREE.Mesh; private foot: THREE.Mesh; private clay: THREE.Mesh; private faces: THREE.Mesh[] = []; private funnel: THREE.Mesh; private ghost: THREE.Mesh; private clapper = new THREE.Group()
  private wax: THREE.MeshStandardMaterial; private brass: THREE.MeshStandardMaterial; private waxPart: THREE.MeshStandardMaterial; private brassPart: THREE.MeshStandardMaterial
  private disc: THREE.Mesh; private heap: THREE.Mesh; private mark = new THREE.Group(); private feed: THREE.Mesh; private knife: THREE.Mesh; private dab: THREE.Mesh; private hammer = new THREE.Group(); private saw = new THREE.Group(); private file = new THREE.Group(); private cord: THREE.Mesh
  private pot = new THREE.Group(); private tongs: THREE.Mesh; private bath: THREE.Mesh; private scrap: THREE.Mesh; private hollow: THREE.Mesh; private stream: THREE.Mesh; private flames: THREE.Mesh[] = []; private ready: THREE.Mesh[] = []; private zinc: THREE.Mesh[] = []
  private embers = new Motes(110, 'ember'); private smoke = new Motes(260, 'smoke'); private crumbs: Crumbs; private drops: Crumbs
  private time = 0; private go = 1; private spin = 0; private goal: number | null = null; private was = { p: v(0, 0, 0), q: new THREE.Quaternion() }; private eye = { from: v(0, 0, 0), at: v(0, 0, 0) }; private eyeWas = { from: v(0, 0, 0), at: v(0, 0, 0) }; private chill = 1; private heatWas = 0; private held = false; private drag: { y: number; tilt: number } | null = null; private hit = -1; private hitAt = { p: v(0, 0, 0), n: v(0, 1, 0) }; private swing = { a: 0, w: 0, c: 0, cw: 0 }; private stale = true; private shape: S.Section; private last = ''; private snap = 0; private sounded = 0
  constructor(host: HTMLElement, label: string) {
    const st = (this.stage = new Stage(host, { shadows: true, label })), scene = st.scene; setLatest(this); this.glow = bloom(st); st.resized = () => this.glow.fit(); this.glow.fit()
    scene.background = new THREE.Color(0.012, 0.01, 0.009); scene.environment = studio(st.renderer); scene.environmentIntensity = 0.8
    const key = (this.key = new THREE.SpotLight('#ffe9cc', 30, 9, 0.5, 0.8, 2)); key.castShadow = true; key.shadow.mapSize.set(st.low ? 1024 : 2048, st.low ? 1024 : 2048); key.shadow.camera.near = 0.6; key.shadow.camera.far = 6; key.shadow.bias = -0.00015; key.shadow.normalBias = 0.0007; key.shadow.radius = 3; scene.add(key, key.target)
    scene.add((this.sky = new THREE.HemisphereLight('#d7c6ae', '#7a5638', 0.75))); const cool = new THREE.DirectionalLight('#a9c1ff', 0.4); cool.position.set(3, 2, -2.5); scene.add(cool)
    const add = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = scene) => { const k = new THREE.Mesh(g, m); k.castShadow = k.receiveShadow = true; to.add(k); return k }, old = (g: THREE.BufferGeometry, k: SkinName, to?: THREE.Object3D, o: Parameters<typeof this.w.skin>[1] = {}) => add(g, this.w.skin(k, o), to), own = (g: THREE.BufferGeometry, k: YardSkin, to?: THREE.Object3D, o: Parameters<typeof this.y.skin>[1] = {}) => add(g, this.y.skin(k, o), to)
    // the yard
    const ground = new THREE.PlaneGeometry(9, 7); ground.rotateX(-Math.PI / 2); own(ground, 'earth'); const back = new THREE.PlaneGeometry(7, 3); back.translate(0, 1.5, -1.75); own(back, 'clay'); const side = new THREE.PlaneGeometry(6, 3); side.rotateY(Math.PI / 2); side.translate(-2.5, 1.5, 0.8); own(side, 'clay')
    const log = T.log(); old(log.wood, 'wood'); old(log.hoops, 'iron'); this.disc = old(T.turned([[0, 0], [0.083, 0], [0.086, 0.003], [0.086, 0.015], [0.083, 0.018], [0, 0.018]], 64), 'wood'); this.disc.position.y = TOP; this.heap = own(S.heap(), 'sand'); this.heap.position.y = TOP
    // things that stand about: a water jar, wood for the fire, moulds that dry
    const jar = T.turned([[0, 0], [0.08, 0.004], [0.15, 0.06], [0.175, 0.14], [0.16, 0.22], [0.1, 0.285], [0.074, 0.3], [0.078, 0.318], [0.094, 0.33], [0.09, 0.336], [0.07, 0.322], [0.066, 0.3], [0, 0.29]], 56); const j = own(jar, 'clay'); j.position.set(1.3, 0, -0.7)
    const wood: THREE.BufferGeometry[] = []; for (let i = 0; i < 9; i++) { const g = T.rod([[-0.32, 0, 0], [-0.1, 0.006, 0.008 * Math.sin(i)], [0.12, -0.004, 0], [0.33, 0.004, 0.01]], 0.026 + 0.007 * Math.sin(i * 2.1), 9); g.rotateY(0.09 * Math.sin(i * 3.3)); g.translate(0.82 + 0.03 * Math.sin(i * 1.9), 0.03 + 0.055 * (i > 4 ? (i > 7 ? 2 : 1) : 0), -1.32 + 0.062 * (i > 4 ? (i > 7 ? 1.5 : i - 4.5) : i)); wood.push(g) } old(T.join(wood), 'wood')
    // a coil of wax thread, a heap of wet clay and a ball of wax, ready on the block
    const coil: V[] = []; for (let i = 0; i <= 64; i++) { const t = i / 64, k = t * Math.PI * 2 * 5; coil.push([Math.cos(k) * (0.031 - 0.0015 * Math.sin(k * 0.37)), 0.0012 + 0.0011 * Math.floor(t * 4.99) + 0.0006 * Math.sin(k * 1.3), Math.sin(k) * (0.031 - 0.002 * Math.cos(k * 0.61))]) } this.ready.push(own(T.rod(coil, 0.0008, 7), 'wax')); this.ready[0].position.set(-0.15, TOP, -0.07)
    const blob = (r: number, flat: number, k: number) => { const g = new THREE.SphereGeometry(r, 40, 28), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, d = 1 + 0.09 * Math.sin(x * 3 + k) * Math.cos(z * 2.6 - k) + 0.05 * Math.sin(y * 6 + x * 4 + k); p.setXYZ(i, x * r * d, Math.max(-0.45, y) * r * d * flat + 0.45 * r * flat, z * r * d) } g.computeVertexNormals(); return g }
    this.ready.push(own(blob(0.043, 0.8, 1), 'clay', undefined, { clay: true }), own(blob(0.021, 0.85, 3), 'wax')); this.ready[1].position.set(0.17, TOP, -0.12); this.ready[2].position.set(-0.115, TOP, -0.125)
    // hearth and coals
    const pit = own(S.hearth(), 'clay'); pit.position.set(PIT.x, 0, PIT.z); const lump = T.lump(), N = 330, heat = new Float32Array(N * 3), coals = new THREE.InstancedMesh(lump, this.w.skin('coal'), N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(); let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < N; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()), near = Math.exp(-(r * r) * 1.9), s = 0.012 + rnd() * 0.015; Q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)); coals.setMatrixAt(i, M.compose(v(PIT.x + Math.cos(a) * r * 0.183, PIT.y - 0.03 + near * 0.03 + rnd() * 0.024, PIT.z + Math.sin(a) * r * 0.183), Q, v(s, s, s))); heat.set([clamp(near * 1.1 - rnd() * 0.12), rnd(), 0], i * 3) }
    lump.setAttribute('aHeat', new THREE.InstancedBufferAttribute(heat, 3)); coals.frustumCulled = false; scene.add(coals)
    const flame = (hot: V, tip: V, u: THREE.IUniform) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: this.w.u.uTime, uFire: u, uGrain: this.w.u.uGrain, uHotC: { value: v(...hot) }, uTip: { value: v(...tip) } }, vertexShader: 'varying vec2 vU; varying float vK; void main() { vU = uv; vK = modelMatrix[3].x * 31. + modelMatrix[3].z * 17.; vec4 e = modelViewMatrix * vec4(0., position.y, 0., 1.); e.x += position.x; gl_Position = projectionMatrix * e; }', fragmentShader: 'varying vec2 vU; varying float vK; uniform float uTime, uFire; uniform vec3 uHotC, uTip; uniform sampler2D uGrain; void main() { float y = vU.y, n = texture2D(uGrain, vec2(vU.x * .16 + vK, y * .2 - uTime * .42 + vK)).r, m = texture2D(uGrain, vec2(vU.x * .4 - vK, y * .34 - uTime * .7)).r; float x = (vU.x - .5) * 2. + (n - .5) * 1.5 * y, body = 1. - smoothstep(0., (1. - y) * (.35 + uFire * .55), abs(x)); float a = body * smoothstep(.28, .72, m + .45 * (1. - y)) * smoothstep(0., .1, y) * (1. - y) * smoothstep(.22, .8, uFire); gl_FragColor = vec4(mix(uTip, uHotC, clamp(1. - y * 1.6, 0., 1.)) * a * .3, 1.); }' })
    const fm = flame([5.5, 2.5, 0.55], [3.2, 0.62, 0.06], this.w.u.uFire); for (let i = 0; i < 12; i++) { const g = new THREE.PlaneGeometry(0.13, 0.15 + 0.022 * (i % 3)); g.translate(0, 0.06, 0); const m = new THREE.Mesh(g, fm), r = 0.055 + 0.075 * Math.sqrt(i / 11); m.position.set(PIT.x + Math.cos(i * 2.4) * r, PIT.y + 0.01, PIT.z + Math.sin(i * 2.4) * r); m.renderOrder = 4; m.frustumCulled = false; this.flames.push(m); scene.add(m) }
    // the bell in all its states
    scene.add(this.body); this.wall = st.low ? new S.Wall(76, 64) : new S.Wall(); this.wax = this.y.skin('wax', { skin: true, side: THREE.DoubleSide }); this.brass = this.y.skin('brass', { skin: true }); this.waxPart = this.y.skin('wax'); this.brassPart = this.y.skin('brass')
    this.cast = add(this.wall.geometry, this.wax, this.body); this.loop = add(S.loop(), this.waxPart, this.body); this.core = own(S.core(), 'clay', this.body); this.foot = own(S.plinth(), 'clay', this.body); this.clay = own(this.mould.geometry, 'clay', this.body, { clay: true, cut: true, skin: true, side: THREE.DoubleSide }); for (const g of this.mould.faces) this.faces.push(own(g, 'clay', this.body, { clay: true, slit: true, side: THREE.DoubleSide })); this.funnel = own(S.funnel(), 'clay', this.body, { side: THREE.DoubleSide }); this.ghost = add(S.ventRod(0), new THREE.MeshStandardMaterial({ color: '#8a5a24', transparent: true, opacity: 0.45, roughness: 0.6, depthWrite: false }), this.body); this.ghost.castShadow = false
    this.cast.customDepthMaterial = this.y.shade(false); this.clay.customDepthMaterial = this.y.shade(true)
    old(T.rod([[0, 0, 0], [0.0008, -0.03, 0], [0, -0.066, 0]], 0.0013, 8), 'iron', this.clapper); const ball = new THREE.SphereGeometry(0.0072, 24, 18); ball.translate(0, -0.07, 0); old(ball, 'iron', this.clapper); this.clapper.position.y = 0.072; this.body.add(this.clapper)
    // hands and tools
    const cone = new THREE.ConeGeometry(0.0021, 0.0075, 12), chalk = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.06, 0.98) }); for (const k of [1, -1]) { const m = new THREE.Mesh(cone, chalk); m.rotation.z = (k * Math.PI) / 2; m.userData.k = k; this.mark.add(m) } scene.add(this.mark)
    this.feed = add(T.rod([[0, 0, 0], [0.03, 0, 0.026], [0.075, 0.006, 0.062], [0.13, 0.026, 0.1], [0.2, 0.066, 0.15]], 0.00078, 8), this.waxPart); this.knife = old(T.block(0.13, 0.0026, 0.013, 0.001, [0.062, 0, 0]), 'haft'); this.dab = own(new THREE.SphereGeometry(0.0115, 30, 20), 'clay', undefined, { clay: true }); const h = T.hammer(); old(h.head, 'iron', this.hammer); old(h.haft, 'haft', this.hammer); this.hammer.scale.setScalar(0.52); scene.add(this.hammer)
    old(T.block(0.17, 0.0007, 0.0075, 0.0002), 'steel', this.saw); old(T.rod([[-0.083, 0, 0.002], [-0.088, 0, 0.02], [-0.084, 0, 0.046], [-0.05, 0, 0.052], [0.05, 0, 0.052], [0.084, 0, 0.046], [0.088, 0, 0.02], [0.083, 0, 0.002]], 0.0027, 10), 'iron', this.saw); old(T.rod([[0.088, 0, 0.012], [0.115, 0, 0.012], [0.15, 0, 0.014], [0.178, 0, 0.013]], (t) => 0.0062 + 0.0034 * Math.sin(t * 3), 14), 'haft', this.saw); scene.add(this.saw)
    old(T.block(0.15, 0.0034, 0.015, 0.0008), 'steel', this.file); old(T.rod([[0.07, 0, 0], [0.1, 0, 0], [0.14, 0, 0], [0.165, 0, 0]], (t) => 0.0048 + 0.0042 * Math.sin(t * 3), 14), 'haft', this.file); scene.add(this.file)
    this.crumbs = new Crumbs(150, this.y.skin('clay', { clay: true })); this.drops = new Crumbs(60, this.brassPart); scene.add(this.crumbs.mesh, this.drops.mesh)
    // the crucible, what is in it and what comes out of it
    old(S.crucible(), 'iron', this.pot); this.hollow = own(S.hollow(), 'clay', this.pot, { clay: true, side: THREE.DoubleSide }); this.hollow.castShadow = false; const bits: THREE.BufferGeometry[] = []; for (let i = 0; i < 13; i++) { const g = i % 3 === 0 ? T.turned([[0.0075, 0], [0.0088, 0.0005], [0.0092, 0.009], [0.008, 0.0095], [0.0075, 0]], 18) : i % 3 === 1 ? T.block(0.019, 0.0024, 0.011, 0.0006) : T.rod([[-0.011, 0, 0], [-0.004, 0.003, 0], [0.005, 0.0025, 0.002], [0.012, -0.002, 0]], 0.0023, 8); g.rotateX(i * 1.7); g.rotateY(i * 2.3); const a = i * 2.4, r = 0.013 * Math.sqrt(((i * 7) % 13) / 13); g.translate(Math.cos(a) * r, -0.016 + 0.02 * (i / 13), Math.sin(a) * r); bits.push(g) } this.scrap = add(T.join(bits), this.y.skin('brass'), this.pot); this.scrap.position.x = -0.0335
    this.tongs = old(T.tongs(), 'iron', this.pot); this.tongs.position.set(-0.0628, -0.01, 0); this.tongs.rotation.set(0, 0.25, -0.62); this.tongs.scale.setScalar(0.62); scene.add(this.pot)
    const disc = new THREE.CircleGeometry(1, 40); disc.rotateX(-Math.PI / 2); this.bath = own(disc, 'melt'); this.bath.castShadow = false; this.bath.frustumCulled = false; const jet = new THREE.CylinderGeometry(1, 1, 1, 14, 14, true); this.stream = own(jet, 'stream'); this.stream.castShadow = false; this.stream.frustumCulled = false
    const zu = { value: 0 }, zm = flame([1.1, 2.1, 3], [2.6, 2.9, 2.2], zu); for (let i = 0; i < 5; i++) { const g = new THREE.PlaneGeometry(0.032, 0.05 + 0.012 * (i % 2)); g.translate(0, 0.02, 0); const m = new THREE.Mesh(g, zm); m.userData.u = zu; m.renderOrder = 4; m.frustumCulled = false; this.zinc.push(m); scene.add(m) }
    // the wall it is hung on, a peg and a cord
    const lime = T.block(2.6, 2.2, 0.1, 0.004, [PEG.x, PEG.y - 0.1, -0.05]); old(lime, 'lime'); const peg = T.rod([[PEG.x, PEG.y - 0.001, -0.02], [PEG.x, PEG.y, 0.03], [PEG.x, PEG.y + 0.003, 0.08], [PEG.x, PEG.y + 0.007, 0.108]], (t) => 0.0085 - 0.0018 * t, 16); old(peg, 'haft')
    this.cord = old(T.rod([[0.0045, 0.0085, 0.006], [0.011, 0.001, 0.003], [0.0062, -0.02, 0], [0.0022, -0.04, 0], [0, -HANG - 0.0025, 0], [-0.0022, -0.04, 0], [-0.0062, -0.02, 0], [-0.011, 0.001, -0.003], [-0.0045, 0.0085, -0.004], [0.0045, 0.0085, 0.006]], 0.00135, 8), 'haft'); this.cord.position.copy(PEG)
    scene.add(this.embers.points, this.smoke.points)
    this.shape = S.section(this.bell.q, false); this.dress(); const to = this.pose(); this.was = { p: to.p.clone(), q: to.q.clone() }; this.look(true); st.tick = (dt) => this.tick(dt); st.later = [[this.cast, this.brass], [this.loop, this.brassPart]]; st.paint = () => this.glow.paint(this.time)
    const c = st.canvas; c.addEventListener('pointermove', this.moved); c.addEventListener('pointerdown', this.pressed); for (const k of ['pointerup', 'pointercancel'] as const) c.addEventListener(k, this.lifted)
  }

  /* ---- what the hand does */
  private moved = (e: PointerEvent) => { if (this.drag) { this.tip(this.drag.tilt + (e.clientY - this.drag.y) / (this.stage.h * 0.55)); return } if (this.go < 1) return; this.point(e); this.stage.invalidate() }
  private pressed = (e: PointerEvent) => {
    if (e.button > 0 || (this.go < 1 && this.step !== 'pour')) return; const c = this.stage.canvas; c.focus({ preventScroll: true }); c.setPointerCapture?.(e.pointerId)
    if (this.step === 'pour') { this.drag = { y: e.clientY, tilt: this.tilt }; return } this.point(e); if (this.step === 'vents') this.setVent(); else if (this.step === 'break') this.tap(this.pieceUnder(e)); else if (this.step === 'ring') this.chime(); else { this.held = true; this.work(true) }
  }
  private lifted = () => { this.drag = null; if (this.held) { this.held = false; this.work(false) } }
  /** The place on the bell, or on its rim, that is nearest to the pointer. */
  private point(e: PointerEvent) {
    const p = this.stage.ndc(e), a = v(0, 0, 0), cam = this.stage.camera; let best = 9
    if (this.step === 'wax' || this.step === 'clay') { let k = 0; R.CORE.forEach((_, i) => { a.copy(this.spot(i, 90)).project(cam); const d = Math.abs(a.y - p.y); if (d < best) { best = d; k = i } }); this.at = k / (R.ROWS - 1) } else if (this.step === 'vents') { let k = this.aim; for (let i = 0; i < 360; i += 5) { a.set(Math.cos(i * RAD) * 0.045, -0.012, Math.sin(i * RAD) * 0.045).applyMatrix4(this.body.matrixWorld).project(cam); const d = Math.hypot((a.x - p.x) * cam.aspect, a.y - p.y); if (d < best) { best = d; k = i } } this.aim = k }
  }
  private pieceUnder(e: PointerEvent) { const p = this.stage.ndc(e), cam = this.stage.camera; let best = 9, k = -1; this.bell.q.shell.forEach((on, i) => { if (!on) return; const m = S.pieceMiddle(this.bell.q, i), w = m.p.applyMatrix4(this.body.matrixWorld), n = m.n.applyQuaternion(this.body.quaternion), away = n.dot(cam.position.clone().sub(w).normalize()) < 0.12; w.project(cam); const d = Math.hypot((w.x - p.x) * cam.aspect, w.y - p.y) + (away ? 0.6 : 0); if (d < best) { best = d; k = i } }); return k }
  /** Where a slice lies on the screen's side of the yard, at an angle in the world (90 is towards the viewer). */
  private spot(k: number, angle: number, out = 0) { const q = this.bell.q, c = R.CORE[k], a = (angle + this.spin) * RAD, d = (this.step === 'clay' ? q.wax[k] + q.clay[k] : q.wax[k]) + out, r = (c.r + c.nr * d) * MM; return v(Math.cos(a) * r, (c.y + c.ny * d) * MM, Math.sin(a) * r).applyMatrix4(this.body.matrixWorld) }
  nudge(d: number) { this.at = clamp(this.at + d); this.stage.invalidate() }
  turn(d: number) { if (this.step === 'vents') this.aim = (this.aim + d + 360) % 360; else { this.spin += d; this.goal = null } this.stage.invalidate() }
  /** To lay wax or clay, to blow, to saw: as long as the hand holds. */
  work(on: boolean) { if (on === this.working || (on && (this.go < 1 || !['wax', 'clay', 'fire', 'melt', 'cut'].includes(this.step)))) return; this.working = on; if (on && this.step === 'fire') smithy.bellows(); this.tell(); this.stage.invalidate() }
  scrape(on = !this.off) { this.off = on; this.tell(); this.stage.invalidate() }
  setVent() { if (this.step !== 'vents' || this.go < 1) return; if (R.vent(this.bell.q, this.aim)) { noise.set(); this.stale = true; this.dress(); this.tell() } this.stage.invalidate() }
  /** The hand may take hold while the crucible is still on its way; it pours when it is there. */
  tip(to: number) { if (this.step !== 'pour') return; this.tilt = this.bell.q.fill.over ? 0 : clamp(to); this.tell(); this.stage.invalidate() }
  tap(i?: number) {
    const q = this.bell.q; if (this.step !== 'break' || this.go < 1 || R.progress(q, 'break') >= 1) return
    if (i === undefined || i < 0) { let best = 99; q.shell.forEach((on, k) => { if (!on) return; const b = Math.floor(k / R.ROUND), a = (((k % R.ROUND) + 0.5) / R.ROUND) * 360, d = Math.abs((b + 0.5) / R.BANDS - this.at) * 1.5 + R.apart(a - this.spin, 80) / 120; if (d < best) { best = d; i = k } }) }
    const k = i!, m = S.pieceMiddle(q, k), off = R.crack(q, k); if (!off.length) return; this.hitAt = { p: m.p.clone().applyMatrix4(this.body.matrixWorld), n: m.n.clone().applyQuaternion(this.body.quaternion) }; this.hit = 0; noise.crack()
    for (const o of off) { const c = S.pieceMiddle(q, o), w = c.p.applyMatrix4(this.body.matrixWorld), n = c.n.applyQuaternion(this.body.quaternion); for (let j = 0; j < 7; j++) { const s = 0.0028 + Math.random() * 0.0062; this.crumbs.add(w.clone().add(v((Math.random() - 0.5) * 0.024, (Math.random() - 0.5) * 0.018, (Math.random() - 0.5) * 0.024)), [n.x * (0.25 + Math.random() * 0.5) + (Math.random() - 0.5) * 0.2, 0.1 + Math.random() * 0.5, n.z * (0.25 + Math.random() * 0.5) + (Math.random() - 0.5) * 0.2], s) } if (!still()) for (let j = 0; j < 4; j++) this.smoke.add(w, [(Math.random() - 0.5) * 0.12, 0.05 + Math.random() * 0.05, (Math.random() - 0.5) * 0.12], 0.7 + Math.random() * 0.5, 0.02, [0.42, 0.33, 0.25], 0.13) }
    // the next piece turns to the front when this side is bare
    let near = 999, to = 0; q.shell.forEach((on, o) => { if (!on) return; const a = (((o % R.ROUND) + 0.5) / R.ROUND) * 360 - this.spin, d = R.apart(a, 85); if (d < near) { near = d; to = (((a - 85) % 360) + 540) % 360 - 180 } }); if (near > 48 && near < 999) this.goal = this.spin + to
    this.stale = true; this.tell(); this.stage.invalidate()
  }
  chime(force = 1) { if (this.step !== 'ring' || this.go < 1) return; noise.ring(this.bell.q, force); this.swing.w += 1.5 * force; this.swing.cw -= 9 * force; this.stage.invalidate() }
  /** What Space does where a hold makes no sense. */
  once() { if (this.step === 'vents') this.setVent(); else if (this.step === 'break') this.tap(); else if (this.step === 'ring') this.chime() }
  get enough() { return R.enough(this.bell.q, this.step) && (this.step !== 'pour' || this.chill < 0.5) }
  next() { if (this.go < 1 || !this.enough || this.step === 'ring') return; this.to(R.STEPS[R.STEPS.indexOf(this.step) + 1]) }
  private to(s: R.Step) {
    this.work(false); this.held = false; this.drag = null; this.tilt = 0; this.off = false; this.was = { p: this.body.position.clone(), q: this.body.quaternion.clone() }; this.eyeWas = { from: this.eye.from.clone(), at: this.eye.at.clone() }; const far = PLACE[s] === 'wall' || PLACE[this.step] === 'wall'; this.step = s; this.go = still() || far ? 1 : 0; this.goal = null; this.at = s === 'break' ? 0.1 : 0.12
    if (s === 'pour') { this.spin = POUR_SPIN; this.chill = 1 } if (s === 'vents') this.goal = this.near(UP_SPIN); if (s === 'melt') this.fire = Math.max(this.fire, 0.5); if (s === 'cut') this.crumbs.sweep(); if (s === 'ring') { this.swing = { a: 0.1, w: 0, c: 0, cw: 0 }; this.chime(0.9) }
    this.stale = true; this.dress(); if (far) { const p = this.pose(); this.was = p } if (this.go >= 1) this.look(true); this.tell(); this.stage.invalidate()
  }
  /** From the beginning. */
  again() { this.bell.q = R.fresh(); this.fire = 0.3; this.y.knobs.uBaked.value = 0; this.y.knobs.uWet.value = 1; this.spin = 0; this.crumbs.sweep(); this.drops.sweep(); noise.hush(); this.to('wax') }
  /** The failed bell goes back into the crucible; the same wax is cast once more. */
  remelt() { R.again(this.bell.q); this.crumbs.sweep(); this.drops.sweep(); noise.hush(); this.to('melt') }
  view(): View { const q = this.bell.q, s = this.step, i = R.STEPS.indexOf(s); return { step: s, heat: R.heatOf(q.metal), stream: R.streamIs(q.fill.flow), tilt: this.tilt, working: this.working, off: this.off, far: R.progress(q, s), enough: this.enough, busy: this.go < 1, vents: q.vents.length, canVent: R.apart(this.aim, 0) >= 25, mouthUp: UP[s], metal: i >= 5, over: q.fill.over, shape: this.shape, whole: R.whole(q), done: s === 'ring' } }
  private tell() { const w = this.view(), k = JSON.stringify({ ...w, far: Math.round(w.far * 50), tilt: Math.round(w.tilt * 100) }); if (k !== this.last) { this.last = k; this.onChange() } }

  /* ---- which of its things are there, and what they are made of */
  private dress() {
    const q = this.bell.q, s = this.step, i = R.STEPS.indexOf(s), metal = i >= 5, k = this.y.knobs, cut = s === 'pour'; this.cast.material = metal ? this.brass : this.wax; this.loop.material = metal ? this.brassPart : this.waxPart
    const full = Math.min(...q.fill.level) > 1.5; this.cast.visible = metal ? !cut || q.fill.used > 0 : i <= 2; this.loop.visible = (i <= 2 && q.wax[0] > 0.25) || (metal && full); this.core.visible = this.foot.visible = i <= 6; this.clay.visible = i >= 2 && i <= 6; for (const f of this.faces) f.visible = cut; this.funnel.visible = i >= 3 && i <= 5
    k.uCut.value.set(cut ? SLIT[0] * RAD + 0.0001 : 0, cut ? SLIT[1] * RAD : 0); k.uCup.value.set(S.CUP[0], S.CUP[2], i >= 3 ? S.CUPR : 0, 0); k.uVent.value.forEach((o, n) => { const a = (q.vents[n] ?? 0) * RAD; o.set(Math.cos(a) * 0.0515, Math.sin(a) * 0.0515, i >= 3 && n < q.vents.length ? 0.0019 : 0, 0) })
    const want = i >= 1 && s !== 'ring' ? q.vents.length + 1 : 0; if (this.rods.length !== want || this.rods.some((r, n) => n > 0 && r.userData.at !== q.vents[n - 1])) { for (const r of this.rods) { r.removeFromParent(); r.geometry.dispose() } this.rods = Array.from({ length: want }, (_, n) => { const m = new THREE.Mesh(n ? S.ventRod(q.vents[n - 1]) : S.runner(), this.waxPart); m.castShadow = m.receiveShadow = true; m.userData = { at: n ? q.vents[n - 1] : 0, fall: 0 }; this.body.add(m); return m }) }
    this.rods.forEach((r, n) => { r.material = metal ? this.brassPart : this.waxPart; r.visible = i <= 2 || (s === 'pour' ? (n ? this.ventFull(n - 1) : q.fill.used > 0.01) : i >= 6 && !(q.sawn[n] >= 1) && (n === 0 || this.ventFull(n - 1))) })
    this.disc.visible = !UP[s] || PLACE[s] !== 'bench'; this.heap.visible = !this.disc.visible; this.heap.scale.y = cut ? 1.6 : 1; this.ghost.visible = s === 'vents'; for (const r of this.ready) r.visible = i <= 2; this.clapper.visible = this.cord.visible = s === 'ring'; k.uBright.value = q.bright; (this.brassPart.userData.part as { value: number }).value = 0
  }
  private ventFull(n: number) { const q = this.bell.q; return R.reach(q, q.vents[n]) > R.ROWS - 4 }
  private build() { // the skins that follow the rules
    const q = this.bell.q, s = this.step, i = R.STEPS.indexOf(s), metal = i >= 5; if (metal || i <= 2) this.wall.shape(q, metal, this.chill); if (i >= 2 && i <= 6) this.mould.shape(q, s === 'break'); if (s === 'pour' && this.stale) this.mould.open(q, [SLIT[0] * RAD, SLIT[1] * RAD]); this.stale = false
  }
  private pose() {
    const up = UP[this.step], q = new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), this.spin * RAD); if (up) q.premultiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), Math.PI)); const place = PLACE[this.step]
    if (place === 'wall') { const t = new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), this.swing.a); return { p: v(0, -HANG - 0.0945 + 0.002, 0).applyQuaternion(t).add(PEG), q: q.premultiply(t) } }
    if (place === 'fire') return { p: PIT.clone().add(this.step === 'fire' ? v(0, 0.044, 0) : v(-0.088, 0.036, -0.06)), q }
    return { p: v(0, TOP + (up ? (this.step === 'pour' ? 0.111 : 0.089) : 0.018 + S.PLINTH), 0), q }
  }
  look(now = false) {
    const s = this.stage, wall = this.step === 'ring', under = wall && s.inset.x && !s.clear ? Math.min(0.42, 215 / s.h) : 0, o = SHOTS[this.step], f = 2 * Math.tan((s.camera.fov * Math.PI) / 360), d = Math.max((o.wide / f) * (s.h / s.open.w), (o.tall / f / (1 - under)) * (s.h / s.open.h)), at = v(o.at[0], o.at[1] - (under / 2) * (o.tall / (1 - under)), o.at[2]), from = v(...o.from).normalize().multiplyScalar(d).add(at)
    if (now || this.go >= 1) { this.eye.from.copy(from); this.eye.at.copy(at) } else { const k = ease(this.go); this.eye.from.lerpVectors(this.eyeWas.from, from, k); this.eye.at.lerpVectors(this.eyeWas.at, at, k) }
    s.camera.position.copy(this.eye.from); s.camera.lookAt(this.eye.at); this.key.position.copy(wall ? v(PEG.x - 1.35, PEG.y + 0.95, 2) : v(-0.85 + this.eye.at.x * 0.6, 2.5, 1.55)); this.key.target.position.copy(wall ? v(PEG.x, PEG.y - 0.1, 0) : v(this.eye.at.x * 0.8, 0.5, this.eye.at.z * 0.8)); const dusk = PLACE[this.step] === 'fire' ? 0.42 : this.step === 'pour' ? 0.5 : 1, k = now ? 1 : 0.08; this.key.intensity += ((wall ? 21 : 34 * dusk) - this.key.intensity) * k; this.sky.intensity += (0.75 * (wall ? 0.7 : dusk) - this.sky.intensity) * k
  }

  /* ---- time */
  private tick(dt: number): boolean {
    this.time += dt; const q = this.bell.q, s = this.step, calm = still(), u = this.w.u, k = this.y.knobs, slowly = this.ease ? 0.55 : 1; u.uTime.value = calm ? 0 : this.time; let busy = this.go < 1
    if (this.go < 1) this.go = Math.min(1, this.go + dt / 0.95); const ready = this.go >= 1
    // the fire
    const hearth = PLACE[s] === 'fire'; this.fire = R.kindle(this.fire, this.working && hearth, dt); u.uFire.value += (this.fire - u.uFire.value) * (1 - Math.exp(-dt * 5)); if (hearth && this.working) smithy.bellows()
    if (s === 'fire' && ready) R.bake(q, this.fire, dt); if (s === 'melt' && ready) R.melt(q, this.fire, dt)
    if (hearth) { busy = true; if (this.time - this.snap > 0.25 + Math.random() * 0.8) { this.snap = this.time; smithy.crackle(0.1 + this.fire * 0.16) } }
    // the hand
    if (this.working && s === 'wax') { R.wind(q, this.at, dt, this.off); this.stale = true; if (!calm) this.spin += dt * 210; if (this.time - this.sounded > 0.14) { this.sounded = this.time; noise.lay() } this.loop.visible = q.wax[0] > 0.25 }
    if (this.working && s === 'clay') { R.smear(q, this.at, dt); this.stale = true; if (!calm) this.spin += dt * 150; if (this.time - this.sounded > 0.2) { this.sounded = this.time; noise.clay() } }
    if (this.working && s === 'cut') { const n = q.sawn.findIndex((x) => x < 1), what = R.saw(q, dt); if (n >= 0) this.goal = this.near(62 + (n ? q.vents[n - 1] : 0)); else if (what === 'file' && !calm) { this.goal = null; this.spin += dt * 130 } if (what !== 'done') noise.saw(what === 'file' ? 1 : 0); k.uBright.value = q.bright } else if (s === 'cut') { const n = q.sawn.findIndex((x) => x < 1); if (n >= 0) this.goal = this.near(62 + (n ? q.vents[n - 1] : 0)) }
    if (this.goal !== null) { const d = this.goal - this.spin; this.spin += calm ? d : d * (1 - Math.exp(-dt * 6)); if (Math.abs(d) < 0.3) this.goal = null; else busy = true }
    // the pour
    if (s === 'pour' && ready) {
      const f = q.fill, before = f.used; R.pour(q, this.tilt, Math.min(dt, 0.05), slowly); noise.stream(f.flow); if (f.over) { if (this.tilt) this.tilt = Math.max(0, this.tilt - dt * 2.2); this.chill = Math.max(0.03, this.chill * Math.exp(-dt * (this.chill > 0.62 ? 0.16 : 0.5))) } if (before !== f.used || f.time > 0) { this.stale = true; busy = true } if (f.flow > 0 && !q.vents.length && f.used > 0.35) { noise.gurgle(); if (!calm && Math.random() < dt * 14) this.spurt() }
      this.rods.forEach((r, n) => { r.visible = n ? this.ventFull(n - 1) : f.used > 0.01 }); this.loop.visible = Math.min(...f.level) > 1.5; this.cast.visible = f.used > 0
    }
    // wet, dry, burnt
    const dry = s === 'wax' || s === 'vents' || s === 'clay' ? 1 : 0; k.uWet.value += (dry - k.uWet.value) * (1 - Math.exp(-dt * 1.4)); const baked = R.STEPS.indexOf(s) > 3 ? 1 : s === 'fire' ? R.smooth(260, 640, q.mould.t) : 0; k.uBaked.value += (baked - k.uBaked.value) * (1 - Math.exp(-dt * 2)); const own = hearth ? q.mould.t : s === 'pour' ? 380 : 25; (this.clay.material as THREE.Material).userData.part.value = own
    if (this.stale || s === 'pour') this.build()
    // its place
    const to = this.pose(), e = ease(this.go); if (this.go < 1) { this.body.position.lerpVectors(this.was.p, to.p, e); this.body.position.y += Math.sin(e * Math.PI) * 0.12; this.body.quaternion.slerpQuaternions(this.was.q, to.q, e) } else { this.body.position.copy(to.p); this.body.quaternion.copy(to.q) } this.disc.rotation.y = this.spin * RAD; this.body.updateMatrixWorld(true)
    if (s === 'ring') { const g = this.swing; g.w += (-46 * g.a - 0.55 * g.w) * dt; g.a += g.w * dt; g.cw += (-150 * (g.c + g.a) - 1.4 * g.cw) * dt; g.c = clamp(g.c + g.cw * dt, -0.4, 0.4); if (Math.abs(g.c) >= 0.4) g.cw *= -0.35; if (calm) { g.a = g.w = g.c = g.cw = 0 } else { this.spin += dt * 16; busy = true } this.clapper.rotation.z = g.c }
    this.look(ready); this.tools(dt, calm, ready); this.crucible(dt, calm); this.shine(calm); if (this.crumbs.run(dt)) busy = true; if (this.drops.run(dt)) busy = true
    const tall = this.stage.renderer.domElement.height / (2 * Math.tan((this.stage.camera.fov * Math.PI) / 360)); this.embers.run(dt, tall); this.smoke.run(dt, tall)
    if (!calm && hearth && Math.random() < dt * (this.working ? 30 : 3 * this.fire)) this.embers.add(v(PIT.x + (Math.random() - 0.5) * 0.24, PIT.y + 0.03, PIT.z + (Math.random() - 0.5) * 0.24), [(Math.random() - 0.5) * 0.2, 0.35 + Math.random() * 0.6, (Math.random() - 0.5) * 0.2], 0.6 + Math.random() * 0.9, 0.0035 + Math.random() * 0.003, [5, 2, 0.4])
    if (s === 'fire' && q.mould.wax > 0 && q.mould.t > 90 && !calm && Math.random() < dt * 26) this.smoke.add(v(PIT.x + (Math.random() - 0.5) * 0.1, PIT.y + 0.07, PIT.z + (Math.random() - 0.5) * 0.1), [(Math.random() - 0.5) * 0.05, 0.16 + Math.random() * 0.1, 0], 1.1 + Math.random() * 0.7, 0.03, [0.09, 0.08, 0.075], 0.2)
    if (this.time - this.heatWas > 0.12) { this.heatWas = this.time; this.shape = S.section(q, R.STEPS.indexOf(s) >= 5); this.tell() } for (const f of this.flames) f.visible = u.uFire.value > 0.24
    return busy || !calm || this.working || this.hit >= 0 || k.uWet.value % 1 > 0.01
  }
  /** The same turn, the short way round from where it is. */
  private near(deg: number) { const d = (((deg - this.spin) % 360) + 540) % 360 - 180; return this.spin + d }
  private spurt() { const p = v(...S.CUP).applyMatrix4(this.body.matrixWorld); for (let i = 0; i < 3; i++) this.drops.add(p, [(Math.random() - 0.4) * 0.5, 0.5 + Math.random() * 0.6, 0.1 + Math.random() * 0.4], 0.0012 + Math.random() * 0.0016) }
  private tools(dt: number, calm: boolean, ready: boolean) {
    const s = this.step, q = this.bell.q, lay = (s === 'wax' || s === 'clay') && ready, k = Math.round(this.at * (R.ROWS - 1)), on = lay && this.working
    this.mark.visible = lay && !this.working; if (this.mark.visible) for (const m of this.mark.children) { const side = m.userData.k as number, a = side > 0 ? 0 : 180; m.position.copy(this.spot(k, a, 1.5)); m.position.x += side * 0.006 }
    this.feed.visible = on && s === 'wax' && !this.off; this.knife.visible = on && s === 'wax' && this.off; this.dab.visible = on && s === 'clay'; const c = this.spot(k, 48, 0.6)
    if (this.feed.visible) { this.feed.position.copy(c); this.feed.rotation.set(0, 0, 0.05 * Math.sin(this.time * 5)) }
    if (this.knife.visible) { this.knife.position.copy(c); this.knife.rotation.set(0.5, -0.75, 0.32) } if (this.dab.visible) { const b = 1 + 0.12 * Math.sin(this.time * 9); this.dab.position.copy(this.spot(k, 62, 1)); this.dab.scale.set(1.25 * b, 0.86 / b, 0.8); this.dab.rotation.set(0.3, 0.6, this.time * 0.6) }
    if (this.ghost.visible) { const free = R.apart(this.aim, 0) >= 25 && !q.vents.some((a) => R.apart(a, this.aim) < 20) && q.vents.length < R.TOP_VENTS; this.ghost.rotation.y = -this.aim * RAD; this.ghost.scale.setScalar(free ? 1.002 : 0.0001) }
    // the hammer that opens the clay
    if (this.hit >= 0) { this.hit += dt / 0.24; if (this.hit >= 1) this.hit = -1 } this.hammer.visible = s === 'break' && ready && this.hit >= 0; if (this.hammer.visible) { const n = this.hitAt.n, f = this.hit < 0.15 ? 0 : ease((this.hit - 0.15) / 0.85), z = v(0.72, 0.18, 0.62).addScaledVector(n, -v(0.72, 0.18, 0.62).dot(n)).normalize(), Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(n.clone().cross(z), n, z)).multiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), -0.5 * f)); this.hammer.quaternion.copy(Q); this.hammer.position.copy(this.hitAt.p).addScaledVector(n, 0.045 * f) }
    // saw and file
    const i = q.sawn.findIndex((x) => x < 1), move = calm ? 0 : Math.sin(this.time * 13); this.saw.visible = s === 'cut' && ready && i >= 0; this.file.visible = s === 'cut' && ready && i < 0 && q.bright < 1 && this.working
    if (this.saw.visible) { const at = (i ? q.vents[i - 1] : 0) * RAD, p = v(Math.cos(at) * 0.0436, -0.0042, Math.sin(at) * 0.0436).applyMatrix4(this.body.matrixWorld), out = v(Math.cos(at), 0, Math.sin(at)).applyQuaternion(this.body.quaternion).setY(0).normalize(), x = v(0, 1, 0).cross(out), r = i ? 0.0019 : 0.0026; this.saw.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, v(0, 1, 0), out)); this.saw.position.copy(p).addScaledVector(out, 0.0038 + r - 2 * r * q.sawn[i] + (this.working ? 0 : 0.004)).addScaledVector(x, this.working ? move * 0.028 : 0.01) }
    if (this.file.visible) { const w = 0.5 + 0.42 * Math.sin(this.time * 1.9), k = Math.round(w * (R.ROWS - 8)) + 4, p = this.spot(k, -52, 0), n = this.spot(k, -52, 10).sub(p).normalize(), x = v(0, 1, 0).cross(n).normalize().addScaledVector(v(0, -1, 0), 0.42); x.addScaledVector(n, -x.dot(n)).normalize(); this.file.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, x.clone().cross(n))); this.file.position.copy(p).addScaledVector(n, 0.002).addScaledVector(x, 0.03 + 0.026 * move) }
    this.rods.forEach((r, n) => { if (s !== 'cut' || !(q.sawn[n] >= 1) || !r.visible) return; const t = (r.userData.fall += dt); if (calm || t > 0.3) { r.visible = false; return } const a = (r.userData.at as number) * RAD; r.position.set(Math.cos(a) * 0.16 * t, 4.6 * t * t - 0.12 * t, Math.sin(a) * 0.16 * t) })
  }
  /** The crucible in the fire and over the mould, the bath in it, the stream and the burning zinc. */
  private crucible(dt: number, calm: boolean) {
    const s = this.step, q = this.bell.q, m = q.metal, pour = s === 'pour', melt = s === 'melt', on = melt || pour || s === 'fire'; this.pot.visible = on && s !== 'fire'; this.bath.visible = this.pot.visible && m.solid < 0.75; this.scrap.visible = melt && m.solid > 0.02; this.tongs.visible = pour; const zinc = this.zinc[0].userData.u as { value: number }
    const show = melt ? (m.solid > 0 ? 0 : 0.3 + 0.7 * R.smooth(R.READY - 30, R.FLARES + 60, m.t)) * (m.t > R.READY - 30 ? 1 : 0) : pour && !q.fill.over ? 0.34 : 0; zinc.value += (show - zinc.value) * (1 - Math.exp(-dt * 4)); for (const z of this.zinc) z.visible = this.pot.visible && zinc.value > 0.24; if (!this.pot.visible) { this.stream.visible = false; return }
    const a = melt ? 0 : Math.max(0, 0.344 + (this.tilt - 0.14) * 1.39) * ease(this.go), lip = melt ? v(PIT.x + 0.0335 + 0.012, PIT.y + 0.092, PIT.z + 0.02) : v(...S.CUP).applyMatrix4(this.body.matrixWorld).add(v(-0.013, 0.05, 0.001)), away = pour ? (this.go < 1 ? 1 - ease(this.go) : 0) + (q.fill.over ? R.smooth(0.98, 0.7, this.chill) : 0) : 0; lip.x -= away * 0.22; lip.y += away * 0.09; this.pot.position.copy(lip); this.pot.rotation.set(0, 0, -a)
    const used = q.fill.used / R.HOLDS, d0 = melt ? 0.012 + 0.03 * m.solid : 0.005 + 0.053 * used, deep = Math.min(0.062, Math.max(d0, 0.0335 * Math.tan(Math.min(a, 1.4)))), r = lerp(0.0262, 0.0212, deep / 0.07), long = r / Math.cos(Math.min(a, 1.35)), farther = Math.min(long, (0.0705 - deep) / Math.max(0.05, Math.sin(a))), mid = v(-0.0335, -deep, 0).applyAxisAngle(v(0, 0, 1), -a).add(lip), P = this.bath.geometry.attributes.position; for (let i = 1; i < P.count; i++) { const t = ((i - 1) / (P.count - 2)) * Math.PI * 2, c = Math.cos(t); P.setXYZ(i, c * (c > 0 ? long : farther), 0, -Math.sin(t) * r) } P.needsUpdate = true; this.bath.position.copy(mid)
    const T0 = m.t; (this.bath.material as THREE.Material).userData.part.value = T0; (this.scrap.material as THREE.Material).userData.part.value = T0; this.scrap.position.y = -0.03 * (1 - m.solid); (this.hollow.material as THREE.Material).userData.part.value = melt ? Math.min(m.t, 1000) * 0.92 : lerp(1010, 880, used) - 320 * (q.fill.over ? 1 - this.chill : 0); this.y.knobs.uDross.value = melt ? clamp(1.1 - R.smooth(R.MELTS, R.READY + 60, m.t) * 0.55) : 0.75
    this.zinc.forEach((z, i) => z.position.set(mid.x + Math.cos(i * 2.5) * 0.012, mid.y, mid.z + Math.sin(i * 2.5) * 0.012)); if (melt && !calm && m.solid <= 0 && m.t > R.FLARES - 15 && Math.random() < dt * 60) this.smoke.add(mid.clone().add(v((Math.random() - 0.5) * 0.02, 0.03, (Math.random() - 0.5) * 0.02)), [(Math.random() - 0.5) * 0.08, 0.16 + Math.random() * 0.14, (Math.random() - 0.5) * 0.06], 1.3 + Math.random() * 0.8, 0.02, [0.86, 0.88, 0.9], 0.13)
    if (pour) { (this.brassPart.userData.part as { value: number }).value = Math.max(25, (q.fill.used > 0 ? m.t - 40 : 25) * this.chill) }
    // the stream falls in a bow from the lip into the cup; thin when slow, torn when fast
    const f = q.fill.flow; this.stream.visible = pour && f > 0.01; if (this.stream.visible) { (this.stream.material as THREE.Material).userData.part.value = m.t; const end = v(...S.CUP).applyMatrix4(this.body.matrixWorld).add(v(0, -0.008, 0)), a0 = lip.clone().add(v(0.0035, -0.0012, 0)), g = this.stream.geometry, p = g.attributes.position, n = g.attributes.normal, R0 = 0.0011 + 0.0034 * Math.sqrt(f), rows = 15, cols = 15; for (let j = 0; j < rows; j++) { const t = j / (rows - 1), x = lerp(a0.x, end.x, Math.sqrt(t) * 0.65 + t * 0.35), y = lerp(a0.y, end.y, t), z = lerp(a0.z, end.z, t), thin = R0 * (1 - 0.35 * t) * (1 + (calm ? 0 : (0.05 + 0.28 * R.smooth(0.7, 1, f)) * Math.sin(t * 17 - this.time * 34))); for (let i = 0; i < cols; i++) { const w = (i / (cols - 1)) * Math.PI * 2; p.setXYZ(j * cols + i, x + Math.sin(w) * thin, y, z + Math.cos(w) * thin); n.setXYZ(j * cols + i, Math.sin(w), 0, Math.cos(w)) } } p.needsUpdate = n.needsUpdate = true
      if (!calm && f > R.FAST && Math.random() < dt * 30) this.drops.add(end.clone().add(v(0, 0.012, 0)), [(Math.random() - 0.3) * 0.5, 0.3 + Math.random() * 0.5, (Math.random() - 0.2) * 0.4], 0.001 + Math.random() * 0.0013) }
    if (pour && f > 0 && !calm) for (const vent of q.vents) if (Math.random() < dt * 75 * f) { const t = vent * RAD; this.smoke.add(v(Math.cos(t) * 0.0515, -0.026, Math.sin(t) * 0.0515).applyMatrix4(this.body.matrixWorld), [(Math.random() - 0.5) * 0.02, 0.1 + 0.08 * f + Math.random() * 0.05, 0], 0.5 + Math.random() * 0.5, 0.005 + Math.random() * 0.004, [0.7, 0.6, 0.5], 0.085) }
  }
  /** What the hot brass and the coals give to everything else. */
  private shine(calm: boolean) {
    const u = this.w.u, q = this.bell.q, beat = calm ? 1 : 1 + 0.07 * Math.sin(this.time * 9.1) + 0.05 * Math.sin(this.time * 23.7), c = light(790 + 440 * u.uFire.value); u.uBed.value.set(PIT.x, PIT.y + 0.07, PIT.z); u.uCoals.value.set(c[0], c[1], c[2]).multiplyScalar(0.62 * beat)
    if (this.step === 'pour' && (this.pot.visible || q.fill.used > 0)) { const l = light(q.metal.t * (q.fill.over ? this.chill : 1)), f = q.fill.over ? 0.75 : 0.35 + 0.4 * q.fill.flow + 0.3 * Math.min(1, q.fill.used); u.uA.value.copy(this.bath.position).add(v(0, 0.02, 0)); u.uB.value.copy(this.body.position).add(v(0, 0.01, 0.07)); u.uHot.value.set(l[0], l[1], l[2]).multiplyScalar(f) } else if (this.step === 'melt' && q.metal.solid < 0.5) { const l = light(q.metal.t); u.uA.value.copy(this.bath.position).add(v(0, 0.03, 0)); u.uB.value.copy(u.uA.value); u.uHot.value.set(l[0], l[1], l[2]).multiplyScalar(0.4) } else u.uHot.value.set(0, 0, 0)
  }
  /** The picture to keep: the piece in the middle, without the room that the tools take from it on the screen. */
  save() { const s = this.stage, was = s.inset; s.inset = { x: 0, y: 0 }; s.fit(); this.look(true); const kept = s.save('bell'); s.inset = was; s.fit(); this.look(true); return kept }
  dispose() { if (latest === this) latest = null; noise.hush(); smithy.hush(); const c = this.stage.canvas; c.removeEventListener('pointermove', this.moved); c.removeEventListener('pointerdown', this.pressed); for (const k of ['pointerup', 'pointercancel'] as const) c.removeEventListener(k, this.lifted); drop(this.stage.scene); for (const m of [this.wax, this.brass, this.waxPart, this.brassPart]) m.dispose(); this.wall.geometry.dispose(); this.glow.dispose(); this.w.dispose(); this.stage.dispose() }
}
