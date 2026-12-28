/** The yard on the screen: the core on its round board, the thread that runs from the hand, the clay, the pit with the mould in it, and the bowl that comes out. What the hand does is kept in rules.ts. */
import * as THREE from 'three'
import { clamp, drop, ease, lerp, Stage, still, studio } from '../kit'
import { bloom, light, world } from '../strike/shade'
import { log, lump, rod, tongs } from '../strike/shapes'
import { look, skin } from './look'
import * as R from './rules'
import * as S from './shapes'
import { noise } from './sounds'

type V = [number, number, number]
export type Said = R.Feel | 'gaps' | 'cold' | 'flows' | null
export interface View { step: R.Step; tool: R.Tool; turning: boolean; busy: boolean; enough: boolean; far: number; gaps: boolean; said: Said; blowing: boolean; ready: boolean; turned: boolean; undo: boolean; full: number; done: boolean }
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), MM = 0.001, TAU = Math.PI * 2, BOARD = 0.03, PIT = v(-2.4, 0, 0), CONTACT = Math.PI / 2 + 0.42, FOOT = R.spot(R.LONG).y
/** The finished bowl sits in a ring of cloth: so far, in millimetres, its foot stays above the board. */
const SINK = 3.2
const SHOTS: Record<'bench' | 'fire' | 'fill', { from: V; at: V; wide: number; tall: number }> = { bench: { from: [0.1, 0.56, 1], at: [0, BOARD + 0.026, 0], wide: 0.158, tall: 0.128 }, fire: { from: [0.12, 0.72, 1], at: [PIT.x, 0.02, 0.01], wide: 0.36, tall: 0.3 }, fill: { from: [0.05, 0.6, 1], at: [0, BOARD + 0.036, 0], wide: 0.19, tall: 0.15 } }
let latest: YardScene | null = null
const setLatest = (s: YardScene) => { latest = s }
/** The running game, for the script that plays and draws it. */
export const running = () => latest

/** Small soft lights and puffs. */
class Motes {
  readonly points: THREE.Points; private p: Float32Array; private c: Float32Array; private z: Float32Array; private w: Float32Array; private t: Float32Array; private full: Float32Array; private next = 0; alive = 0
  constructor(private n: number, private ember: boolean) {
    this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.z = new Float32Array(n); this.w = new Float32Array(n * 3); this.t = new Float32Array(n); this.full = new Float32Array(n).fill(1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('aSize', new THREE.BufferAttribute(this.z, 1))
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: ember ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uTall: { value: 800 } }, vertexShader: 'attribute vec4 aColor; attribute float aSize; uniform float uTall; varying vec4 vC; void main() { vC = aColor; vec4 e = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * e; gl_PointSize = clamp(aSize * uTall / -e.z, 0., 300.); }', fragmentShader: 'varying vec4 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = vC.a * (1. - smoothstep(0., 1., d)); if (a < .002) discard; gl_FragColor = vec4(vC.rgb, a); }' })); this.points.frustumCulled = false; this.points.renderOrder = 6
  }
  add(p: THREE.Vector3, w: V, life: number, size: number, c: V, a: number) { const i = this.next; this.next = (i + 1) % this.n; this.p.set([p.x, p.y, p.z], i * 3); this.w.set(w, i * 3); this.c.set([...c, a], i * 4); this.z[i] = size; this.t[i] = this.full[i] = life }
  run(dt: number, tall: number) { this.alive = 0; (this.points.material as THREE.ShaderMaterial).uniforms.uTall.value = tall; for (let i = 0; i < this.n; i++) { if (this.t[i] <= 0) { this.z[i] = 0; continue } this.alive++; this.t[i] -= dt; const k = clamp(this.t[i] / this.full[i]); for (let j = 0; j < 3; j++) this.p[i * 3 + j] += this.w[i * 3 + j] * dt; if (this.ember) { this.w[i * 3] += (Math.random() - 0.5) * dt * 1.6; const c = light(800 + 600 * k); this.c.set(c, i * 4); this.c[i * 4 + 3] = Math.min(1, k * 3) } else { this.z[i] += dt * 0.07; this.c[i * 4 + 3] = this.c[i * 4 + 3] * (1 - dt * 0.4) * (k < 0.3 ? 1 - dt * 4 : 1) } } const g = this.points.geometry; for (const k of ['position', 'aColor', 'aSize']) g.attributes[k].needsUpdate = true; this.points.visible = this.alive > 0 }
}
/** Small pieces that fly, fall and lie: clay from the mould, rice from the hand. */
class Bits {
  readonly mesh: THREE.InstancedMesh; private x: Float32Array; private w: Float32Array; private r: Float32Array; private z: Float32Array; private on: Uint8Array; private next = 0; alive = 0; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private o = v(0, 0, 0); private k = v(1, 1, 1)
  constructor(private n: number, g: THREE.BufferGeometry, mat: THREE.Material, private flat = false) { this.x = new Float32Array(n * 3); this.w = new Float32Array(n * 3); this.r = new Float32Array(n * 3); this.z = new Float32Array(n); this.on = new Uint8Array(n); this.mesh = new THREE.InstancedMesh(g, mat, n); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.clear() }
  add(p: THREE.Vector3, w: V, size: number) { const i = this.next; this.next = (i + 1) % this.n; this.x.set([p.x, p.y, p.z], i * 3); this.w.set(w, i * 3); this.r.set([Math.random() * 6, Math.random() * 6, (Math.random() - 0.5) * 24], i * 3); this.z[i] = size; this.on[i] = 1 }
  /** `floor` gives the height on which a piece comes to rest, or null where it is gone for the eye. */
  run(dt: number, floor: (x: number, z: number, y: number, i: number) => number | null) {
    this.alive = 0; let any = false; for (let i = 0; i < this.n; i++) { if (this.on[i] !== 1) continue; any = true; this.alive++; const o = i * 3; this.w[o + 1] -= 9.8 * dt; for (let j = 0; j < 3; j++) this.x[o + j] += this.w[o + j] * dt; this.r[o] += this.r[o + 2] * dt; const f = floor(this.x[o], this.x[o + 2], this.x[o + 1], i); if (f === null) { this.on[i] = 0; this.z[i] = 0 } else if (this.x[o + 1] < f) { this.x[o + 1] = f; if (Math.abs(this.w[o + 1]) > 0.5 && !this.flat) { this.w[o + 1] *= -0.22; this.w[o] *= 0.45; this.w[o + 2] *= 0.45 } else { this.on[i] = 2; if (this.flat) this.r[o] = 0 } } this.put(i) } if (any) this.mesh.instanceMatrix.needsUpdate = true
  }
  private put(i: number) { const o = i * 3, s = this.z[i]; this.e.set(this.flat && this.on[i] === 2 ? 0 : this.r[o], this.r[o + 1], 0); this.q.setFromEuler(this.e); this.mesh.setMatrixAt(i, this.m.compose(this.o.set(this.x[o], this.x[o + 1], this.x[o + 2]), this.q, this.k.set(s, s * (this.flat ? 1 : 0.62), s))) }
  clear() { this.on.fill(0); this.z.fill(0); this.m.makeScale(0, 0, 0); for (let i = 0; i < this.n; i++) this.mesh.setMatrixAt(i, this.m); this.mesh.instanceMatrix.needsUpdate = true }
}

export class YardScene {
  readonly stage: Stage; readonly wax = new R.Wax(); metal: Float32Array | null = null; coat = R.net(); shine = R.net(); clay = R.net(1); kiln = R.lit()
  step: R.Step = 'wind'; tool: R.Tool = 'thread'; turning = true; u = 0; s = 3; holding = false; blowing = false; go = 1; full = 1; far = 1
  onChange: () => void = () => {}
  private w = world(); private l = look(this.w); private glow: ReturnType<typeof bloom>; private work = new THREE.Group(); private bowl: THREE.Mesh; private inner: THREE.Mesh; private core: THREE.Mesh; private mould: THREE.Mesh; private cast: THREE.Mesh; private hit: THREE.Mesh; private strand: THREE.Mesh; private mark: THREE.Mesh; private brush = new THREE.Group(); private mallet = new THREE.Group(); private cloth: THREE.Mesh; private pot: THREE.Mesh; private tongs: THREE.Mesh; private flames: THREE.Mesh[] = []; private key: THREE.SpotLight; private props = new THREE.Group()
  private embers = new Motes(110, true); private smoke = new Motes(150, false); private chips: Bits; private falling: Bits; private heap: THREE.InstancedMesh; private heapAt: [number, number, number, number, number][] = []; private bed: THREE.Mesh
  private rot = 0; private speed = 0; private time = 0; private last = ''; private said: Said = null; private gapped = false; private open = 1; private cover = 0; private laying = false; private tap = -1; private next1: (() => void) | null = null; private span = 1; private turnAt = -1; private shakeAt = -1; private level = 0; private leak: { u: number; s: number } | null = null; private poured = 0; private foot = 2.6; private shade: THREE.Mesh; private ring: THREE.Mesh; private ray = new THREE.Raycaster(); private eye = { from: v(0, 0, 0), at: v(0, 0, 0) }; private eyeWas = { from: v(0, 0, 0), at: v(0, 0, 0) }; private drag: number | null = null; private check = 0; private crackled = 0
  constructor(host: HTMLElement, label: string) {
    const st = (this.stage = new Stage(host, { shadows: true, label })), scene = st.scene; setLatest(this); this.glow = bloom(st); st.resized = () => this.glow.fit(); this.glow.fit()
    scene.background = new THREE.Color(0.03, 0.022, 0.016); scene.environment = studio(st.renderer); scene.environmentIntensity = 0.85
    const key = (this.key = new THREE.SpotLight('#ffe6c4', 9, 6, 0.36, 0.75, 2)); key.castShadow = true; key.shadow.mapSize.set(st.low ? 1024 : 2048, st.low ? 1024 : 2048); key.shadow.camera.near = 0.4; key.shadow.camera.far = 4; key.shadow.bias = -0.0002; key.shadow.normalBias = 0.0006; key.shadow.radius = 4; scene.add(key, key.target)
    scene.add(new THREE.HemisphereLight('#d9c4a4', '#5a3c28', 0.62)); const cool = new THREE.DirectionalLight('#a9c0ff', 0.4); cool.position.set(2.4, 1.2, -1.6); scene.add(cool)
    const put = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = scene, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; to.add(o); return o }, L = this.l, wood = this.w.skin('wood'), haft = this.w.skin('haft'), iron = this.w.skin('iron')
    // the ground, with the pit in it, and the wall of the house
    const floor = L.earth('floor'); put(S.ground(2.2, (x, z) => 0.0016 * Math.sin(x * 31 + z * 17) * Math.sin(z * 23 - x * 9)), floor, scene, false); const hole = S.ground(1.5, (x, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x), e = 0.135 + 0.006 * Math.sin(a * 3 + 1) + 0.004 * Math.sin(a * 7); return -0.085 * (1 - R.smooth(e - 0.035, e, r)) + 0.02 * Math.exp(-(((r - e - 0.016) / 0.017) ** 2)) + 0.0014 * Math.sin(x * 40) * Math.sin(z * 37) }, 150); const pit = put(hole, floor, scene); pit.position.copy(PIT)
    for (const x of [0, PIT.x]) { const g = new THREE.PlaneGeometry(2.4, 1.2); g.translate(x, 0.6, -0.62); put(g, L.earth('wall'), scene, false) }
    // what lies about
    put(log(0.072, BOARD).wood, wood); const P = this.props, pr = S.press(), a = new THREE.Group(); put(pr.iron, iron, a); put(pr.wood, haft, a); a.rotation.set(0, 0.5, Math.PI / 2 - 0.08); a.position.set(0.175, 0.014, -0.075); P.add(a); const waxy = L.earth('wax'), hk = put(S.hank(), waxy, P); hk.position.set(0.128, 0.001, 0.035); const bl = put(S.pebble(0.018, 0.013, 0.016, 2), waxy, P); bl.position.set(-0.142, 0.011, -0.05); const d = S.dish(), dg = new THREE.Group(); put(d.clay, L.earth('pot'), dg); put(d.slip, L.earth('slip'), dg, false); dg.position.set(-0.165, 0, -0.135); P.add(dg); scene.add(P)
    const sg = new THREE.CircleGeometry(0.066, 48); sg.rotateX(-Math.PI / 2); this.shade = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uK: { value: 0.9 } }, vertexShader: 'varying vec2 vU; void main() { vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vU; uniform float uK; void main() { float d = length(vU) * 66.; gl_FragColor = vec4(vec3(.012, .008, .005), uK * pow(1. - clamp((d - 33.) / 27., 0., 1.), 1.9)); }' })); this.shade.position.y = BOARD + 0.0007; this.shade.renderOrder = 1; scene.add(this.shade)
    // the work
    const low = st.low, fine = skin(low ? 190 : 270, low ? 220 : 340), smooth = skin(56, 96, false); this.bowl = put(fine, L.bowl, this.work, false); this.inner = put(smooth, L.inner, this.work, false); this.core = put(smooth, L.core, this.work, false); this.mould = put(skin(low ? 90 : 130, low ? 140 : 210), L.mould, this.work, false); for (const m of [this.bowl, this.inner, this.core, this.mould]) m.frustumCulled = false
    const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); this.cast = put(skin(28, 64, false), ghost, this.work); this.cast.receiveShadow = false; this.hit = new THREE.Mesh(skin(40, 72, false), ghost); this.hit.visible = false; this.work.add(this.hit); scene.add(this.work)
    this.strand = put(new THREE.BufferGeometry(), waxy); this.strand.frustumCulled = false; this.mark = new THREE.Mesh(new THREE.TorusGeometry(0.0031, 0.00032, 8, 36), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.12, 0.9) })); scene.add(this.mark)
    const b = S.brush(); put(b.wood, haft, this.brush); put(b.rag, L.earth('slip'), this.brush); scene.add(this.brush); const h = S.mallet(); put(h.iron, iron, this.mallet); put(h.wood, haft, this.mallet); scene.add(this.mallet)
    this.cloth = put(S.rag(0.0155, 0.0095, 0.0125), L.earth('rag')); this.cloth.castShadow = true; this.ring = put(S.ring(0.0285, 0.0048), L.earth('rag')); this.ring.position.y = BOARD
    // the pit: wood, embers, flames, and the mould that stands in it on its cup
    const N = 330, one = lump(), heat = new Float32Array(N * 3), coals = new THREE.InstancedMesh(one, this.w.skin('coal'), N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(); let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < N; i++) { const t = rnd() * TAU, r = Math.sqrt(rnd()) * 0.118, z = 0.006 + rnd() * 0.009; Q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)); coals.setMatrixAt(i, M.compose(v(PIT.x + Math.cos(t) * r, -0.066 + 0.02 * rnd() + r * 0.1, Math.sin(t) * r), Q, v(z, z, z))); heat.set([clamp(1.05 - r * 4.4 - rnd() * 0.14), rnd(), 0], i * 3) } one.setAttribute('aHeat', new THREE.InstancedBufferAttribute(heat, 3)); coals.frustumCulled = false; scene.add(coals); const wd = put(S.sticks(13, 0.128), this.w.skin('wood')); wd.position.set(PIT.x, -0.055, 0)
    const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: this.w.u.uTime, uFire: this.w.u.uFire, uGrain: this.w.u.uGrain }, vertexShader: 'varying vec2 vU; varying float vK; void main() { vU = uv; vK = modelMatrix[3].x * 31. + modelMatrix[3].z * 57.; vec4 e = modelViewMatrix * vec4(0., position.y, 0., 1.); e.x += position.x; gl_Position = projectionMatrix * e; }', fragmentShader: 'varying vec2 vU; varying float vK; uniform float uTime, uFire; uniform sampler2D uGrain; void main() { float y = vU.y, n = texture2D(uGrain, vec2(vU.x * .16 + vK, y * .2 - uTime * .42 + vK)).r, m = texture2D(uGrain, vec2(vU.x * .4 - vK, y * .34 - uTime * .7)).r; float x = (vU.x - .5) * 2. + (n - .5) * 1.5 * y, body = 1. - smoothstep(0., (1. - y) * (.35 + uFire * .5), abs(x)); float a = body * smoothstep(.28, .72, m + .45 * (1. - y)) * smoothstep(0., .1, y) * (1. - y) * smoothstep(.12, .8, uFire); vec3 c = mix(vec3(3.2, .7, .07), vec3(5.5, 2.6, .6), clamp(1. - y * 1.6, 0., 1.)); gl_FragColor = vec4(c * a * .3, 1.); }' })
    for (let i = 0; i < 13; i++) { const g = new THREE.PlaneGeometry(0.085, 0.13 + 0.02 * (i % 4)); g.translate(0, 0.05, 0); const m = new THREE.Mesh(g, fm), t = i * 2.4, r = 0.055 + 0.045 * ((i * 0.618) % 1); m.position.set(PIT.x + Math.cos(t) * r, -0.052, Math.sin(t) * r); m.renderOrder = 4; m.frustumCulled = false; this.flames.push(m); scene.add(m) }
    this.pot = put(S.gourd(), L.earth('pot')); this.pot.position.set(PIT.x, 0.012, 0); const tg = tongs(); tg.scale(0.55, 0.55, 0.55); this.tongs = put(tg, iron); this.tongs.visible = false; this.tongs.frustumCulled = false
    for (let i = 0; i < 6; i++) { const t = [2.5, 3.05, 3.6, -0.75, -0.2, 0.75][i], m = put(S.pebble(0.021 + 0.004 * Math.sin(i * 2), 0.014, 0.018, i * 1.7), L.earth('pot')); m.position.set(PIT.x + Math.cos(t) * 0.176, 0.011, Math.sin(t) * 0.176); m.rotation.y = i * 1.3 } const pipe = rod([[PIT.x + 0.5, 0.02, -0.2], [PIT.x + 0.28, 0.018, -0.1], [PIT.x + 0.13, -0.004, -0.045]], 0.013, 14); put(pipe, haft)
    // clay that flies off, and rice
    const bit = lump(); bit.scale(0.0075, 0.0055, 0.0068); this.chips = new Bits(130, bit, L.earth('pot')); const rice = L.earth('rice'), gr = S.grain(); this.falling = new Bits(260, gr, rice, true); this.heap = new THREE.InstancedMesh(gr, rice, 1300); this.heap.castShadow = false; this.heap.receiveShadow = true; this.heap.frustumCulled = false; this.heap.visible = false; for (let i = 0; i < 1300; i++) { const r = Math.sqrt((i + 0.5) / 1300); this.heapAt.push([Math.cos(i * 2.39996) * r, Math.sin(i * 2.39996) * r, rnd(), rnd() * TAU, (rnd() - 0.5) * 0.7]) } const disc = new THREE.CircleGeometry(1, 48); disc.rotateX(-Math.PI / 2); this.bed = put(disc, rice, scene, false); this.bed.visible = false; scene.add(this.chips.mesh, this.falling.mesh, this.heap, this.embers.points, this.smoke.points)
    this.l.wax(this.wax.h); this.feed(); this.arrange(); this.look(true); st.tick = (dt) => this.tick(dt); st.paint = () => this.glow.paint(this.time)
    const c = st.canvas; c.addEventListener('pointermove', this.moved); c.addEventListener('pointerdown', this.pressed); for (const k of ['pointerup', 'pointercancel'] as const) c.addEventListener(k, this.lifted); c.addEventListener('wheel', this.wheel, { passive: false })
  }
  get place(): 'bench' | 'fire' | 'fill' { return this.step === 'fire' ? 'fire' : this.step === 'fill' ? 'fill' : 'bench' }

  /* ---- the hand */
  private at(e: { clientX: number; clientY: number }): { u: number; s: number } | null { this.work.updateMatrixWorld(); this.hit.visible = true; this.ray.setFromCamera(this.stage.ndc(e), this.stage.camera); const q = this.ray.intersectObject(this.hit)[0]; this.hit.visible = false; if (!q) return null; const p = this.hit.worldToLocal(q.point.clone()); return { u: Math.atan2(p.z, p.x) / TAU, s: R.placeAt(Math.hypot(p.x, p.z) / MM, p.y / MM) } }
  /** Beside the work the hand still has a height. */
  private height(e: { clientX: number; clientY: number }): number { this.ray.setFromCamera(this.stage.ndc(e), this.stage.camera); const o = this.ray.ray, k = -(o.origin.x * o.direction.x + o.origin.z * o.direction.z) / Math.max(1e-6, o.direction.x ** 2 + o.direction.z ** 2), y = (o.origin.y + o.direction.y * k - BOARD) / MM; let best = 0, d = 1e9; for (let s = 0; s <= R.LONG * 0.8; s += 1) { const q = Math.abs(R.spot(s).y - y); if (q < d) { d = q; best = s } } return best }
  private near(u: number) { return this.u + ((((u - this.u + 0.5) % 1) + 1) % 1) - 0.5 }
  private moved = (e: PointerEvent) => {
    if (this.go < 1) return; if (this.drag !== null) { this.rot += (e.clientX - this.drag) * (this.step === 'fill' ? -0.011 : 0.011); this.drag = e.clientX; this.stage.invalidate(); return } if (this.step === 'fire' || this.step === 'fill') return
    for (const q of this.holding ? (e.getCoalescedEvents?.() ?? [e]) : [e]) { const p = this.at(q); if (p) { this.s = p.s; if (this.step !== 'wind') { this.u = this.near(p.u); if (this.laying && this.step === 'draw') this.wax.to(this.u, this.s) } } else if (this.step === 'wind') this.s = this.height(q) } this.stage.invalidate()
  }
  private pressed = (e: PointerEvent) => {
    if (e.button > 0 || this.go < 1) return; this.stage.canvas.focus({ preventScroll: true }); this.stage.canvas.setPointerCapture?.(e.pointerId); if (this.step === 'fire') { this.blow(true); return }
    const p = this.step === 'fill' ? null : this.at(e); if (!p && this.step !== 'wind') { this.drag = e.clientX; return } if (p) { this.s = p.s; if (this.step !== 'wind') this.u = this.near(p.u) } else this.s = this.height(e); this.hold(true)
  }
  private lifted = () => { this.drag = null; if (this.step === 'fire') this.blow(false); this.hold(false) }
  private wheel = (e: WheelEvent) => { if (this.step === 'fire') return; e.preventDefault(); this.turn(Math.sign(e.deltaY || e.deltaX) * 0.03) }
  /** The hand goes to work, or lets go. */
  hold(on: boolean) {
    if (on === this.holding || (on && (this.go < 1 || this.step === 'fire' || this.step === 'fill'))) return; this.holding = on
    if (on) { if (this.step === 'wind') { this.u = (CONTACT + this.rot) / TAU; this.s = R.seat(this.wax, this.u, this.s); this.wax.begin('wind', this.u, this.s); this.laying = true; noise.press() } else if (this.step === 'draw') { this.wax.begin(this.tool, this.u, this.s); this.laying = true; noise.press() } else if (this.step === 'break') this.tap = 0 }
    else if (this.laying) { this.laying = false; this.wax.end(); this.measure() }
    this.tell(); this.stage.invalidate()
  }
  /** With the keys: along the skin, and round it. */
  nudge(du: number, ds: number) { if (this.go < 1) return; if (this.step === 'fill') { this.rot += du * 20; this.stage.invalidate(); return } this.s = clamp(this.s + ds, 1.3, R.LONG); if (this.step === 'wind') this.rot += du * 6; else this.u += du / Math.max(0.12, R.spot(this.s).r / 48); if (this.laying && this.step === 'draw') this.wax.to(this.u, this.s); if (this.step !== 'wind' && !this.turning) { const a = this.u * TAU - this.rot - Math.PI / 2, b = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(b) > 0.7) this.rot += b - Math.sign(b) * 0.7 } this.stage.invalidate() }
  turn(k: number) { this.rot += k * TAU; this.stage.invalidate() }
  spin(on: boolean) { this.turning = on; this.tell() }
  take(t: R.Tool) { this.tool = t; this.tell(); this.stage.invalidate() }
  undo() { if (this.laying || (this.step !== 'wind' && this.step !== 'draw') || !this.wax.strokes.length) return; const back = this.wax.undo(); if (back?.kind === 'wind' && this.step === 'draw') this.step = 'wind'; noise.press(); this.measure(); this.tell(); this.stage.invalidate() }
  blow(on: boolean) { if (this.blowing === on || (on && (this.step !== 'fire' || this.go < 1 || this.kiln.turned))) return; this.blowing = on; if (on) noise.bellows(); this.tell(); this.stage.invalidate() }
  /** Lifts the mould a little and shakes it: does the metal in the cup move? */
  shake() { if (this.step !== 'fire' || this.go < 1 || this.shakeAt >= 0 || this.kiln.turned) return; this.shakeAt = 0; this.said = R.feel(this.kiln); noise.shake(R.smooth(R.SOFT, R.RUNS, this.kiln.m)); this.tell(); this.stage.invalidate() }
  /** Upside down, so that the metal runs from the cup into the mould. While it is solid it goes back into the fire as it was. */
  over() { if (this.step !== 'fire' || this.go < 1 || this.turnAt >= 0 || this.kiln.turned) return; const f = R.feel(this.kiln); if (f === 'wax' || f === 'solid') { this.shake(); this.said = f === 'wax' ? 'wax' : 'cold'; this.tell(); return } this.blow(false); this.far = R.reach(this.kiln); this.kiln.turned = true; this.metal = R.pour(this.wax.h, this.far); this.full = R.holds(this.metal); this.turnAt = 0; this.said = 'flows'; noise.flow(); this.tell(); this.stage.invalidate() }
  private measure() { const g = R.gaps(this.wax.h); this.open = g.open; this.gapped = g.leak !== null; this.tell() }
  get enough() { return this.step === 'wind' ? this.open < 0.3 : this.step === 'draw' || this.step === 'shine' ? true : this.step === 'coat' ? this.cover > 0.8 : this.step === 'fire' ? this.kiln.turned && this.turnAt > 2.4 : this.step === 'break' ? this.cover < 0.02 : false }
  next() {
    if (this.go < 1 || !this.enough) return; this.hold(false); this.said = null; const i = R.STEPS.indexOf(this.step), to = R.STEPS[i + 1]; if (to === 'draw') { this.step = to; this.turning = false } else if (to === 'coat') { this.step = to; this.cover = 0; this.turning = true; this.l.u.uMode.value = 1 }
    else if (to === 'fire') { this.move(1.9, () => { this.step = 'fire'; this.kiln = R.lit(); this.turnAt = this.shakeAt = -1; this.arrange(); this.move(0.9) }); this.span = 1.9; noise.slap(); setTimeout(noise.slap, 420); setTimeout(noise.slap, 900) }
    else if (to === 'break') { this.step = to; this.cover = 1; this.turning = true; this.clay.fill(1); this.l.u.uBaked.value = 1; this.l.u.uHeat.value = 0; this.l.u.uMode.value = 2; this.l.wax(this.metal!); this.feed(); this.arrange(); this.move(0.9) }
    else if (to === 'shine') { this.step = to; this.turning = true } else if (to === 'fill') { this.step = to; this.turning = true; this.level = this.poured = 0; this.leak = this.where(); this.foot = this.lowest(); this.arrange(); this.move(1.7) }
    this.s = to === 'fill' ? this.s : 26; this.u = (Math.PI / 2 + this.rot) / TAU; this.stage.invalidate(); this.tell()
  }
  again() { this.wax.clear(); this.metal = null; this.coat.fill(0); this.shine.fill(0); this.clay.fill(1); this.kiln = R.lit(); this.step = 'wind'; this.turning = true; this.rot = this.speed = 0; this.s = 3; this.open = 1; this.gapped = false; this.cover = 0; this.said = null; this.turnAt = this.shakeAt = -1; this.l.u.uMode.value = this.l.u.uBaked.value = this.l.u.uHeat.value = 0; this.l.wax(this.wax.h); this.chips.clear(); this.falling.clear(); this.feed(); this.arrange(); this.move(0.7); this.tell() }
  private move(span: number, then: (() => void) | null = null) { this.next1 = then; this.span = span; this.go = still() ? 0.999 : 0; this.eyeWas = { from: this.eye.from.clone(), at: this.eye.at.clone() }; this.stage.invalidate() }
  /** The lowest place, with the bowl on its foot, through which rice would run. */
  private where() { const m = this.metal!, g = R.gaps(m); if (g.leak === null) return null; const j = Math.round((g.leak / R.LONG) * (R.H - 1)); for (let i = 0; i < R.W; i += 3) if (m[j * R.W + i] < R.HOLE) return { u: i / R.W, s: g.leak }; return null }
  /** How thick the metal is under the bowl, where it stands. */
  private lowest() { let y = 0; const m = this.metal!, a = R.spot(R.LONG).y; for (let j = Math.floor(R.H * 0.8); j < R.H; j++) { const q = R.spot((j / (R.H - 1)) * R.LONG); for (let i = 0; i < R.W; i += 8) y = Math.max(y, q.y + q.ny * m[j * R.W + i] - a) } return y }
  view(): View { const wind = this.step === 'wind'; return { step: this.step, tool: this.tool, turning: this.turning, busy: this.go < 1 || this.turnAt >= 0 && this.turnAt < 2.4, enough: this.enough, far: wind ? 1 - this.open : this.step === 'coat' ? this.cover : this.step === 'break' ? 1 - this.cover : this.step === 'shine' ? this.cover : 0, gaps: this.gapped && (wind || this.step === 'draw'), said: this.said, blowing: this.blowing, ready: this.step === 'fire' && R.feel(this.kiln) !== 'solid' && R.feel(this.kiln) !== 'wax', turned: this.kiln.turned, undo: (wind || this.step === 'draw') && this.wax.strokes.length > 0 && !this.laying, full: this.full, done: this.step === 'fill' && this.go >= 1 && this.poured >= 1 } }
  private tell() { const w = this.view(), k = JSON.stringify({ ...w, far: Math.round(w.far * 50) }); if (k !== this.last) { this.last = k; this.onChange() } }
  private feed() { this.l.nets(this.coat, this.shine, this.clay) }

  /* ---- where things are */
  private arrange() {
    const metal = this.step === 'break' || this.step === 'shine' || this.step === 'fill', full = this.step === 'fill'; this.mould.visible = this.step === 'break'; this.inner.visible = metal; this.core.visible = this.step === 'break' || this.step === 'shine'; this.work.visible = this.step !== 'fire'; this.shade.visible = this.ring.visible = full; this.pot.visible = this.step === 'fire'; this.props.visible = this.step === 'wind' || this.step === 'draw' || this.step === 'coat'; this.heap.visible = this.bed.visible = false; if (!full) { this.work.rotation.set(0, this.rot, 0); this.work.position.set(0, BOARD, 0) } if (this.step === 'fill' || this.step === 'wind') this.chips.clear()
  }
  look(now = false) {
    const s = this.stage, card = this.step === 'fill' && s.inset.x && !s.clear ? Math.min(0.42, 190 / s.h) : 0 /* the card at the end lies over the foot of the picture */, o = SHOTS[this.place], f = 2 * Math.tan((s.camera.fov * Math.PI) / 360), d = Math.max((o.wide / f) * (s.h / s.open.w), (o.tall / f / (1 - card)) * (s.h / s.open.h)), at = v(o.at[0], o.at[1] - (card / 2) * (o.tall / (1 - card)), o.at[2]), from = v(...o.from).normalize().multiplyScalar(d).add(at)
    if (now || this.go >= 1) { this.eye.from.copy(from); this.eye.at.copy(at) } else if (Math.abs(this.eyeWas.at.x - at.x) > 1) { const k = ease(this.go); this.eye.at.copy(at); this.eye.from.copy(from).sub(at).multiplyScalar(1.25 - 0.25 * k).add(at) } else { const k = ease(this.go); this.eye.from.lerpVectors(this.eyeWas.from, from, k); this.eye.at.lerpVectors(this.eyeWas.at, at, k) }
    s.camera.position.copy(this.eye.from); s.camera.lookAt(this.eye.at); const fire = this.place === 'fire', x = this.eye.at.x; this.key.position.set(x - 0.75, 1.35, 0.85); this.key.target.position.set(x, 0.03, 0); this.key.intensity = fire ? 2.6 : 9.5
  }

  /* ---- time */
  private tick(dt: number): boolean {
    this.time += dt; const calm = still(), U = this.w.u; U.uTime.value = calm ? 0 : this.time; let busy = false
    if (this.go < 1) { this.go = Math.min(1, this.go + dt / this.span); busy = true; if (this.go >= 1) { const f = this.next1; this.next1 = null; f?.() } }
    const wrap = this.next1 && this.step === 'coat'; this.l.u.uGrow.value = wrap ? ease(this.go) : 1; if (this.step === 'coat') this.mould.visible = !!wrap
    // the core turns under the hand
    const want = this.go < 1 ? 0 : this.step === 'wind' ? (this.holding ? TAU * 1.05 : 0) : this.step === 'fill' ? (calm || this.drag !== null ? 0 : 0.42) : this.holding && this.turning ? (this.step === 'draw' ? 1.7 : this.step === 'coat' ? 4.2 : this.step === 'break' ? 1.25 : 3.4) : 0; this.speed += (want - this.speed) * (1 - Math.exp(-dt * 7)); if (Math.abs(this.speed) < 0.004 && !want) this.speed = 0; if (this.speed) busy = true
    this.work_(dt); this.tools(calm); this.look()
    if (this.wax.hi >= this.wax.lo) { this.l.wax(this.wax.h, this.wax.lo, this.wax.hi); this.wax.lo = R.H; this.wax.hi = -1; busy = true }
    if (this.step === 'fire') { this.burn(dt, calm); busy = busy || !calm || this.blowing || this.shakeAt >= 0 || (this.turnAt >= 0 && this.turnAt < 3) || Math.abs(this.kiln.fire - 0.3) > 0.02 || !this.kiln.turned } else { U.uCoals.value.set(0, 0, 0); U.uFire.value = 0; for (const f of this.flames) f.visible = false }
    if (this.step === 'fill') busy = this.fill(dt, calm) || busy
    const tall = this.stage.renderer.domElement.height / (2 * Math.tan((this.stage.camera.fov * Math.PI) / 360)); this.embers.run(dt, tall); this.smoke.run(dt, tall); this.chips.run(dt, (x, z) => (x * x + z * z < 0.0051 ? BOARD + 0.003 : 0.003)); this.tell()
    return busy || this.holding || this.chips.alive > 0 || this.falling.alive > 0 || this.embers.alive > 0 || this.smoke.alive > 0 || this.tap >= 0
  }
  /** What the hand does in this moment. */
  private work_(dt: number) {
    const turn = this.speed * dt, was = this.rot; if (this.step !== 'wind') { this.rot += turn; if (this.holding && this.turning) { this.u += (this.rot - was) / TAU; if (this.laying) this.wax.to(this.u, this.s) } }
    else if (turn && !this.laying) this.rot += turn
    else if (turn) { // the thread is laid piece by piece, and each piece looks for its place
      let left = turn, p = this.wax.strokes[this.wax.strokes.length - 1].pts.at(-1)![1]; while (left > 1e-5 && this.laying) { const step = Math.min(left, 1.4 / Math.max(2.2, R.spot(p).r)); left -= step; this.rot += step; const u = (CONTACT + this.rot) / TAU, q = R.seat(this.wax, u, Math.max(this.s, p)); p = clamp(p + clamp(q - p, -0.12, 0.3), 1.3, R.LONG); this.u = u; if (p >= R.LAST) { R.shut(this.wax, u); this.hold(false) } else this.wax.to(u, p) } noise.wax(); this.check += dt; if (this.check > 0.4) { this.check = 0; this.measure() }
    }
    if (this.holding && this.step === 'draw') noise.wax()
    if (this.holding && this.step === 'coat') { R.rub(this.coat, this.u, this.s, 12, dt * 14); this.cover = R.done(this.coat); this.feed(); noise.slip() }
    if (this.holding && this.step === 'shine') { R.rub(this.shine, this.u, this.s, 11, dt * 5.5); this.cover = R.done(this.shine); this.feed(); noise.rub() }
    if (this.step === 'break' && (this.tap >= 0 || this.holding)) { const a = this.tap; this.tap = a < 0 ? 0 : a + dt; if (a < 0.09 && this.tap >= 0.09) this.strike(); if (this.tap > 0.27) this.tap = this.holding ? 0 : -1 }
    if (this.step !== 'fill') this.work.rotation.y = this.rot
  }
  private spotOf(u: number, s: number, lift = 0) { const q = R.spot(s), a = u * TAU, r = q.r + q.nr * lift; return v(Math.cos(a) * r * MM, (q.y + q.ny * lift) * MM, Math.sin(a) * r * MM) }
  private strike() {
    const n = R.done(this.clay), was = this.clay.slice(); R.rub(this.clay, this.u, this.s, 17, 1, true); this.cover = R.done(this.clay); if (this.cover < 0.09 && this.cover > 0) { this.clay.fill(0); this.cover = 0 } this.feed(); const open = n - this.cover; if (open > 0.002) noise.crack(); else noise.brass(); if (!this.cover && n) noise.brass(0.5); if (still()) return
    for (let k = 0, i = 0; k < 400 && i < (this.cover ? 13 : 46); k++) { const j = Math.floor(Math.random() * was.length); if (was[j] < 0.5 || this.clay[j] > 0.5) continue; i++; const p = this.spotOf((j % R.CW) / R.CW, (Math.floor(j / R.CW) / (R.CH - 1)) * R.LONG, 7).applyMatrix4(this.work.matrixWorld), o = p.clone().sub(v(0, BOARD + 0.02, 0)).normalize(), w = 0.25 + Math.random() * 0.5; this.chips.add(p, [o.x * w, 0.15 + Math.random() * 0.45 + o.y * 0.3, o.z * w], 0.55 + Math.random() * 0.95) }
    const p = this.spotOf(this.u, this.s, 6).applyMatrix4(this.work.matrixWorld); for (let i = 0; i < 5; i++) this.smoke.add(p, [(Math.random() - 0.5) * 0.09, 0.02 + Math.random() * 0.05, 0.03 + Math.random() * 0.06], 0.7 + Math.random() * 0.5, 0.012 + Math.random() * 0.014, [0.3, 0.22, 0.16], 0.16)
  }
  private hose(l: V[]) { const g = rod(l, 0.00165, 8); this.strand.geometry.dispose(); this.strand.geometry = g }
  /** The thread from the hand, the mark, the brush, the hammer and the cloth. */
  private tools(calm: boolean) {
    const s = this.step, ready = this.go >= 1, p = this.laying && s === 'wind' ? this.wax.strokes[this.wax.strokes.length - 1].pts.at(-1)! : [s === 'wind' ? (CONTACT + this.rot) / TAU : this.u, this.s]; this.work.updateMatrixWorld()
    const thick = s === 'break' ? 6 : s === 'wind' || s === 'draw' ? this.wax.thick(p[0], p[1]) : 2.4, at = this.spotOf(p[0], p[1], thick).applyMatrix4(this.work.matrixWorld), q = R.spot(p[1]), a = p[0] * TAU - this.rot, out = v(Math.cos(a) * q.nr, q.ny, Math.sin(a) * q.nr)
    const waxing = ready && (s === 'wind' || s === 'draw'); this.strand.visible = waxing && (s === 'wind' || this.tool !== 'bead'); this.mark.visible = ready && !this.laying && s !== 'fire' && s !== 'fill' && s !== 'break'; this.mark.position.copy(at).addScaledVector(out, 0.0006); this.mark.quaternion.setFromUnitVectors(v(0, 0, 1), out)
    if (this.strand.visible) { const t = v(-Math.sin(a), 0, Math.cos(a)), g = at.clone().addScaledVector(out, -0.0012), m = (x: number, y: number, z: number): V => { const w = g.clone().addScaledVector(t, x).addScaledVector(out, y); return [w.x, w.y + z, w.z] }, sway = calm ? 0 : 0.0012 * Math.sin(this.time * 2.1); if (s === 'wind') this.hose([m(0, 0, 0), m(0.007, 0.0012, 0.0004), m(0.02, 0.008, 0.002 + sway), m(0.042, 0.03, -0.003), m(0.062, 0.075, -0.018), m(0.07, 0.15, -0.05)]); else this.hose([m(0, 0.001, 0), m(0.0015, 0.006, 0.001), m(0.006, 0.016, 0.003 + sway), m(0.016, 0.032, -0.002), m(0.03, 0.06, -0.02), m(0.038, 0.12, -0.055)]) }
    this.brush.visible = ready && s === 'coat'; if (this.brush.visible) { this.brush.position.copy(at); this.brush.quaternion.setFromUnitVectors(v(0, 1, 0), out.clone().multiplyScalar(0.75).add(v(0.45, 0.55, 0.3)).normalize()) }
    this.cloth.visible = ready && s === 'shine'; if (this.cloth.visible) { this.cloth.position.copy(at).addScaledVector(out, 0.0075); this.cloth.quaternion.setFromUnitVectors(v(0, 1, 0), out) }
    this.mallet.visible = ready && s === 'break'; if (this.mallet.visible) { const t = this.tap, lift = t < 0 ? 0.022 : t < 0.09 ? 0.022 + (calm ? 0 : 0.01) * Math.sin((t / 0.09) * Math.PI) - 0.022 * ease(t / 0.09) : 0.022 * ease((t - 0.09) / 0.16), side = v(1, 0.3, 0.12), z = side.addScaledVector(out, -side.dot(out)).normalize(), x = out.clone().cross(z); this.mallet.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, out, z)); this.mallet.rotateX(-lift * 9); this.mallet.position.copy(at).addScaledVector(out, lift) }
  }
  private burn(dt: number, calm: boolean) {
    const k = this.kiln, U = this.w.u; if (this.go >= 1) R.burn(k, dt, this.blowing); if (this.blowing) noise.bellows(); U.uFire.value += (k.fire - U.uFire.value) * (1 - Math.exp(-dt * 5)); for (const f of this.flames) f.visible = true
    if (this.said === 'flows' && this.turnAt > 2.6) this.said = null; const f = R.feel(k); if (!k.turned && this.shakeAt < 0 && this.said && this.said !== 'cold' && this.said !== f) this.said = null; if (!k.turned && this.said === null && (f === 'wax' || f === 'smokes')) this.said = f; if (this.said === 'wax' && f !== 'wax') this.said = null
    if (this.time - this.crackled > 0.2 + Math.random() * 0.7) { this.crackled = this.time; noise.crackle(0.1 + k.fire * 0.2) }
    const beat = calm ? 1 : 1 + 0.07 * Math.sin(this.time * 9.1) + 0.05 * Math.sin(this.time * 23.7), l = light(760 + 420 * U.uFire.value); U.uBed.value.set(PIT.x, 0.005, 0); U.uCoals.value.set(l[0], l[1], l[2]).multiplyScalar(0.34 * beat); this.l.u.uHeat.value = Math.min(3, light(clamp(k.t - 60, 0, 1500))[0] * 0.55); this.l.u.uBaked.value = Math.max(this.l.u.uBaked.value, R.smooth(200, 600, k.t))
    if (!calm) { if (Math.random() < dt * (this.blowing ? 30 : 3)) this.embers.add(v(PIT.x + (Math.random() - 0.5) * 0.16, -0.03, (Math.random() - 0.5) * 0.16), [(Math.random() - 0.5) * 0.12, 0.22 + Math.random() * 0.4, (Math.random() - 0.5) * 0.12], 0.6 + Math.random() * 0.9, 0.0022 + Math.random() * 0.002, [5, 2, 0.4], 1); const waxy = k.wax > 0 && k.t > 260, white = f === 'smokes' && !k.turned; if ((waxy && Math.random() < dt * 22) || (white && Math.random() < dt * 34)) this.smoke.add(v(PIT.x + (Math.random() - 0.5) * 0.05, white ? 0.06 : 0.08, (Math.random() - 0.5) * 0.05), [(Math.random() - 0.5) * 0.05, 0.12 + Math.random() * 0.1, (Math.random() - 0.5) * 0.04], 1.5 + Math.random(), 0.03 + Math.random() * 0.03, white ? [0.85, 0.85, 0.8] : [0.09, 0.08, 0.075], white ? 0.17 : 0.2) }
    // the mould stands on its cup, is shaken, or is turned over with the tongs
    let lift = 0, tilt = 0, roll = k.turned ? Math.PI : 0; if (this.shakeAt >= 0) { this.shakeAt += dt; const t = this.shakeAt / 1.15; lift = 0.035 * Math.sin(Math.min(1, t) * Math.PI); if (!calm) tilt = 0.12 * Math.sin(t * 26) * Math.sin(Math.min(1, t) * Math.PI); if (t >= 1) this.shakeAt = -1 }
    if (this.turnAt >= 0) { this.turnAt = Math.min(9, this.turnAt + dt); const t = clamp(this.turnAt / 1.5); roll = calm ? Math.PI : Math.PI * ease(t * 1.25 - 0.12); lift = 0.085 * Math.sin(Math.min(1, t) * Math.PI) } if (k.turned) lift += 0.004
    this.pot.position.set(PIT.x, 0.012 + lift, 0); this.pot.rotation.set(0, 0.4, 0); this.pot.rotateX(roll); this.pot.rotateZ(tilt); const grip = this.shakeAt >= 0 || (this.turnAt >= 0 && this.turnAt < 1.7); this.tongs.visible = grip; if (grip) { this.tongs.position.set(PIT.x + 0.052, 0.03 + lift, 0.012); this.tongs.rotation.set(roll, 0.35, Math.PI - 0.3) }
  }
  /** The end: the bowl is turned onto its foot, rice is poured in, and stands as high as the wall lets it. */
  private fill(dt: number, calm: boolean): boolean {
    const g = this.go < 1 && this.span > 1.2 ? ease(this.go) : 1, stand = BOARD + (FOOT + this.foot + SINK) * MM; this.rot += this.speed * dt; this.work.rotation.set(0, 0, 0); this.work.rotateX(Math.PI * g); this.work.rotateY(this.rot); this.work.position.set(0, lerp(BOARD, stand, g) + 0.045 * Math.sin(g * Math.PI), 0); this.core.visible = false; if (this.go < 1) return true
    const top = this.leak ? clamp((FOOT - R.spot(this.leak.s).y) / FOOT, 0.02, 0.9) : 0.9, was = this.level; this.poured = calm ? 1 : Math.min(1.6, this.poured + dt / 3.2); this.level = Math.min(top, 0.05 + ease(this.poured / 0.95) * 0.85); const pouring = !calm && this.poured < 0.97, inside = (h: number) => { let best = 0, d = 1e9; for (let s = 0; s <= R.LONG; s += 0.7) { const q = Math.abs(FOOT - R.spot(s).y - h); if (q < d) { d = q; best = R.spot(s).r } } return best }, h = this.level * FOOT, r = Math.max(2, inside(h) - 1.2) * MM, y = stand - (FOOT - h) * MM
    if (was !== this.level || !this.heap.visible) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = v(1, 1, 1), n = Math.round(1300 * Math.min(1, (r / 0.047) ** 2)); this.heap.count = n; const k = Math.sqrt(1300 / n); for (let i = 0; i < n; i++) { const a = this.heapAt[i], R1 = Math.hypot(a[0], a[1]) * k; q.setFromEuler(e.set(0, a[3], a[4])); this.heap.setMatrixAt(i, m.compose(v(a[0] * k * r, y + (0.0062 * (1 - R1 * R1) + a[2] * 0.0012), a[1] * k * r), q, one)) } this.heap.instanceMatrix.needsUpdate = true; this.bed.scale.set(r, 1, r); this.bed.position.set(0, y - 0.0002, 0); this.heap.visible = this.bed.visible = true }
    this.heap.rotation.y = -this.rot
    if (pouring) { for (let i = 0; i < 3; i++) this.falling.add(v((Math.random() - 0.5) * 0.009, y + 0.12 + Math.random() * 0.03, (Math.random() - 0.5) * 0.009), [(Math.random() - 0.5) * 0.03, -0.5, (Math.random() - 0.5) * 0.03], 1); noise.rice() }
    const leaking = this.leak && !calm && this.level >= top - 0.01 && this.poured < 1.5; if (leaking && Math.random() < dt * 60) { const p = this.spotOf(this.leak!.u, this.leak!.s, 2).applyMatrix4(this.work.matrixWorld), o = v(p.x, 0, p.z).normalize(); this.falling.add(p, [o.x * (0.09 + Math.random() * 0.09), 0.02, o.z * (0.09 + Math.random() * 0.09)], 1); noise.rice() }
    this.falling.run(dt, (x, z, yy, i) => { const d = Math.hypot(x, z); if (d < 0.036 && yy < y + 0.012 && yy > BOARD + 0.004) return null; return d < 0.071 ? BOARD + 0.0012 + (i % 5) * 0.0003 : 0.0012 }); return this.poured < 1.6
  }
  /** The picture to keep has the whole width to itself: no bench stands beside it. */
  save() { const s = this.stage, was = s.inset; s.inset = { x: 0, y: 0 }; s.fit(); this.look(true); const kept = s.save('thread-bowl'); s.inset = was; s.fit(); this.look(true); return kept }
  dispose() { if (latest === this) latest = null; noise.hush(); const c = this.stage.canvas; c.removeEventListener('pointermove', this.moved); c.removeEventListener('pointerdown', this.pressed); for (const k of ['pointerup', 'pointercancel'] as const) c.removeEventListener(k, this.lifted); c.removeEventListener('wheel', this.wheel); drop(this.stage.scene); this.glow.dispose(); this.l.dispose(); this.w.dispose(); this.stage.dispose() }
}
