/** The workshop on the screen: hearth, tub, stake and table, the sheet from rules.ts, and the hammer that falls where one points while the left hand turns the work. */
import * as THREE from 'three'
import { clamp, drop, ease, lerp, Stage, still } from '../kit'
import { bloom, light, world, type SkinName } from '../strike/shade'
import { block, join, log, lump, rod, tongs, tub } from '../strike/shapes'
import * as R from './rules'
import { BARE, CRACKS, skin, yard } from './shade'
import * as S from './shapes'
import { Sheet } from './sheet'
import { noise } from './sounds'

type V = [number, number, number]
export type Place = 'fire' | 'tub' | 'stake' | 'table'
export type Said = 'springy' | 'buckle' | 'crack' | null
export interface View { step: R.Step; place: Place; metal: R.Metal; glow: R.Glow; blowing: boolean; far: number; enough: boolean; spring: number; said: Said; busy: boolean; cutting: boolean; line: number; tight: boolean; outline: string; tally: R.Tally; done: boolean; /** how much of this ring has been gone round */ around: number }
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), UP = v(0, 1, 0), TAU = Math.PI * 2, MM = 0.001
const BLOCK = 0.5, DOWN = 0.16, HEAD = v(0, BLOCK + DOWN, 0), PIT = v(-0.95, 0.03, -0.12), TUB = v(0.78, 0, 0.02), TABLE = v(1.72, 0.4, -0.05), BEAT = 0.205
/** Turns two directions of a thing into two directions of the room. */
const face = (o1: THREE.Vector3, o2: THREE.Vector3, w1: THREE.Vector3, w2: THREE.Vector3) => { const m = (a: THREE.Vector3, b: THREE.Vector3) => { const x = a.clone().normalize(), z = x.clone().cross(b).normalize(), y = z.clone().cross(x); return new THREE.Matrix4().makeBasis(x, y, z) }; return new THREE.Quaternion().setFromRotationMatrix(m(w1, w2).multiply(m(o1, o2).transpose())) }
const round = (a: number) => v(Math.cos(a), 0, Math.sin(a))
interface Pose { p: THREE.Vector3; q: THREE.Quaternion }
let latest: YardScene | null = null
const setLatest = (s: YardScene) => { latest = s }
/** The running game, for the script that plays and draws it. */
export const running = () => latest

/** Many small soft lights or puffs of steam. */
class Motes {
  readonly points: THREE.Points; private p: Float32Array; private c: Float32Array; private s: Float32Array; private w: Float32Array; private life: Float32Array; private full: Float32Array; private next = 0; alive = 0
  constructor(private n: number, private kind: 'ember' | 'steam') {
    this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n); this.w = new Float32Array(n * 3); this.life = new Float32Array(n); this.full = new Float32Array(n)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('aSize', new THREE.BufferAttribute(this.s, 1))
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: kind === 'ember' ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uTall: { value: 800 } }, vertexShader: 'attribute vec4 aColor; attribute float aSize; uniform float uTall; varying vec4 vC; void main() { vC = aColor; vec4 e = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * e; gl_PointSize = clamp(aSize * uTall / -e.z, 0., 400.); }', fragmentShader: 'varying vec4 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = vC.a * (1. - smoothstep(0., 1., d)) * (1. - d * .4); if (a < .002) discard; gl_FragColor = vec4(vC.rgb, a); }' })); this.points.frustumCulled = false; this.points.renderOrder = 5
  }
  add(p: THREE.Vector3, w: V, life: number, size: number, c: V, a = 1) { const i = this.next; this.next = (i + 1) % this.n; this.p.set([p.x, p.y, p.z], i * 3); this.w.set(w, i * 3); this.c.set([...c, a], i * 4); this.s[i] = size; this.life[i] = this.full[i] = life }
  run(dt: number, tall: number) {
    this.alive = 0; (this.points.material as THREE.ShaderMaterial).uniforms.uTall.value = tall
    for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) { this.s[i] = 0; continue } this.alive++; this.life[i] -= dt; const k = clamp(this.life[i] / this.full[i]), o = i * 3; for (let j = 0; j < 3; j++) this.p[o + j] += this.w[o + j] * dt; if (this.kind === 'ember') { this.w[o] += (Math.random() - 0.5) * dt * 2; this.w[o + 2] += (Math.random() - 0.5) * dt * 2; this.c.set(light(800 + 550 * k), i * 4); this.c[i * 4 + 3] = Math.min(1, k * 3) } else { this.w[o + 1] *= 1 - dt * 0.5; this.s[i] += dt * 0.16; this.c[i * 4 + 3] = 0.1 * Math.sin(Math.PI * k) } }
    for (const k of ['position', 'aColor', 'aSize']) this.points.geometry.attributes[k].needsUpdate = true; this.points.visible = this.alive > 0
  }
}
/** Water in the bowl: a disc that fits the wall, with slow rings on it. */
class Water {
  readonly mesh: THREE.Mesh; private n = 72; private m = 10; private g = new THREE.BufferGeometry(); private p = new Float32Array((this.n * this.m + 1) * 3); private q = new Float32Array((this.n * this.m + 1) * 3)
  constructor() {
    const ix: number[] = [], { n, m } = this; for (let j = 0; j < n; j++) { ix.push(0, 1 + ((j + 1) % n), 1 + j); for (let i = 0; i < m - 1; i++) { const a = 1 + i * n + j, b = 1 + i * n + ((j + 1) % n); ix.push(a, b, a + n, b, b + n, a + n) } }
    this.g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); this.g.setAttribute('normal', new THREE.BufferAttribute(this.q, 3)); this.g.setIndex(ix); this.mesh = new THREE.Mesh(this.g, new THREE.MeshPhysicalMaterial({ color: '#3b4a45', roughness: 0.03, metalness: 0, ior: 1.33, transparent: true, opacity: 0.3, depthWrite: false, envMapIntensity: 2.2 })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3
  }
  fill(f: R.Form, b: R.Bowl, high: number, time: number, stir: number) {
    const { n, m, p, q } = this; p.set([0, high * MM, 0], 0); q.set([0, 1, 0], 0)
    for (let j = 0; j < n; j++) { const a = (j / n) * TAU; let lo = 0, hi = R.readRound(b.cut, a); for (let i = 0; i < 14; i++) { const k = (lo + hi) / 2; if (R.read(f.z, k, a) + R.THICK > high) hi = k; else lo = k } const r = R.read(f.r, lo, a) - 0.2
      for (let i = 0; i < m; i++) { const e = r * ((i + 1) / m), o = (1 + i * n + j) * 3, x = Math.cos(a) * e, z = Math.sin(a) * e, w = stir * (0.05 * Math.cos(e * 0.42 - time * 6) + 0.035 * Math.cos(x * 0.21 + z * 0.13 + time * 2.3)); p[o] = x * MM; p[o + 1] = high * MM; p[o + 2] = z * MM; const nx = Math.cos(a) * w + 0.004 * Math.cos(z * 0.11 + time), nz = Math.sin(a) * w + 0.004 * Math.cos(x * 0.09 - time * 0.8), l = 1 / Math.hypot(nx, 1, nz); q[o] = nx * l; q[o + 1] = l; q[o + 2] = nz * l } }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true
  }
}

const SHOTS: Record<Place | 'trim' | 'show', { from: V; at: V; wide: number; tall: number }> = {
  fire: { from: [0.22, 0.74, 0.8], at: [PIT.x, 0.05, PIT.z], wide: 0.52, tall: 0.42 }, tub: { from: [0.1, 0.72, 0.9], at: [TUB.x, 0.27, TUB.z], wide: 0.56, tall: 0.48 }, stake: { from: [0.2, 0.62, 0.78], at: [0, HEAD.y - 0.028, -0.004], wide: 0.31, tall: 0.255 },
  table: { from: [0.16, 0.5, 0.86], at: [TABLE.x, TABLE.y + 0.026, TABLE.z], wide: 0.26, tall: 0.2 }, trim: { from: [0.2, 0.2, 0.95], at: [TABLE.x + 0.012, TABLE.y + 0.03, TABLE.z], wide: 0.27, tall: 0.17 }, show: { from: [0.14, 0.52, 0.84], at: [TABLE.x, TABLE.y + 0.022, TABLE.z], wide: 0.2, tall: 0.16 },
}
export class YardScene {
  readonly stage: Stage; b: R.Bowl = R.fresh(); step: R.Step = 'soften'; place: Place = 'fire'; fire = 0.28; blowing = false; s = R.INNER; a = 0; line = 0; tally: R.Tally = { heats: 1, blows: 0 }
  onChange: () => void = () => {}
  private w = world(); private glow: ReturnType<typeof bloom>; readonly sheet = new Sheet(); private metal: ReturnType<typeof skin>; private work: THREE.Mesh; private hammers: THREE.Group[] = []; private wad: THREE.Mesh; private under: THREE.Mesh; private grip: THREE.Mesh; private gauge = new THREE.Group(); private arm: THREE.Mesh; private water = new Water(); private flames: THREE.Mesh[] = []; private bag: THREE.Mesh; private key: THREE.SpotLight; private red: THREE.PointLight
  private embers = new Motes(110, 'ember'); private steam = new Motes(220, 'steam'); private time = 0; private pose: Pose = { p: v(0, 0, 0), q: new THREE.Quaternion() }; private was: Pose; go = 1; private eye = { from: v(0, 0, 0), at: v(0, 0, 0) }; private eyeWas = { from: v(0, 0, 0), at: v(0, 0, 0) }
  /** The hand: whether it goes on, how far the blow has come, how much of this ring is done. */
  private held = false; swing = -1; private hit = false; private turned = false; private since = 0; private trail = 0; private drag: { y: number; s: number; far: boolean } | null = null; private at = new THREE.Vector2(); private pointing = false; private over = -1; private spin = 0; private cutting = -1; private poured = -1; private wet = 0; private said: Said = null; private last = ''; private path = ''; private shake = 0; private crackled = 0; private ray = new THREE.Raycaster()
  constructor(host: HTMLElement, label: string) {
    const st = (this.stage = new Stage(host, { shadows: true, label })), scene = st.scene; setLatest(this); this.glow = bloom(st); st.resized = () => this.glow.fit(); this.glow.fit()
    scene.background = new THREE.Color(0.018, 0.013, 0.01); scene.environment = yard(st.renderer); scene.environmentIntensity = 0.8
    const key = (this.key = new THREE.SpotLight('#ffedd2', 26, 9, 0.42, 0.8, 2)); key.castShadow = true; key.shadow.mapSize.set(st.low ? 1024 : 2048, st.low ? 1024 : 2048); key.shadow.camera.near = 0.6; key.shadow.camera.far = 6; key.shadow.bias = -0.0002; key.shadow.normalBias = 0.0012; key.shadow.radius = 4; scene.add(key, key.target)
    scene.add(new THREE.HemisphereLight('#e8d8c4', '#6b4a34', 0.55)); this.red = new THREE.PointLight('#ff7a2e', 0, 2.4, 2); this.red.position.copy(PIT).add(v(0, -0.004, 0)) /* under the sheet: what lies on the coals is not lit from above */; scene.add(this.red)
    const put = (g: THREE.BufferGeometry, k: SkinName, o: Parameters<typeof this.w.skin>[1] = {}, to: THREE.Object3D = scene) => { const m = new THREE.Mesh(g, this.w.skin(k, o)); m.castShadow = m.receiveShadow = true; to.add(m); return m }
    const grain = this.w.u.uGrain.value, own = (g: THREE.BufferGeometry, o: THREE.MeshStandardMaterialParameters, to: THREE.Object3D = scene) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial(o)); m.castShadow = m.receiveShadow = true; to.add(m); return m }
    // earth and a limed wall
    const floor = new THREE.PlaneGeometry(7, 5), uv = floor.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 9, uv.getY(i) * 6.4); floor.rotateX(-Math.PI / 2); own(floor, { color: '#5d402c', roughness: 0.96, bumpMap: grain, bumpScale: 5 }); const back = new THREE.PlaneGeometry(7, 2.6); back.translate(0.3, 1.3, -0.95); put(back, 'lime')
    // hearth
    const clay = S.hearth(); own(clay, { color: '#6d4a33', roughness: 0.94, bumpMap: grain, bumpScale: 3 }).position.set(PIT.x, 0, PIT.z)
    const N = 330, one = lump(), heat = new Float32Array(N * 3), coals = new THREE.InstancedMesh(one, this.w.skin('coal'), N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(); let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < N; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()), near = Math.exp(-(r * r) * 1.9), k = 0.011 + rnd() * 0.012; Q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)); coals.setMatrixAt(i, M.compose(v(PIT.x + Math.cos(a) * r * 0.168, PIT.y - 0.045 + near * 0.03 + rnd() * 0.022, PIT.z + Math.sin(a) * r * 0.168), Q, v(k, k, k))); heat.set([clamp(near * 1.12 - rnd() * 0.12), rnd(), 0], i * 3) }
    one.setAttribute('aHeat', new THREE.InstancedBufferAttribute(heat, 3)); coals.castShadow = false; coals.frustumCulled = false; scene.add(coals); const bed = new THREE.CircleGeometry(0.18, 40); bed.rotateX(-Math.PI / 2); bed.translate(PIT.x, PIT.y - 0.05, PIT.z); own(bed, { color: '#0c0a09', roughness: 1 })
    const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: this.w.u.uTime, uFire: this.w.u.uFire, uGrain: this.w.u.uGrain }, vertexShader: 'varying vec2 vU; varying float vK; void main() { vU = uv; vK = modelMatrix[3].x * 31. + modelMatrix[3].z * 17.; vec4 e = modelViewMatrix * vec4(0., position.y, 0., 1.); e.x += position.x; gl_Position = projectionMatrix * e; }', fragmentShader: 'varying vec2 vU; varying float vK; uniform float uTime, uFire; uniform sampler2D uGrain; void main() { float y = vU.y, n = texture2D(uGrain, vec2(vU.x * .16 + vK, y * .2 - uTime * .42 + vK)).r, m = texture2D(uGrain, vec2(vU.x * .4 - vK, y * .34 - uTime * .7)).r; float x = (vU.x - .5) * 2. + (n - .5) * 1.5 * y, body = 1. - smoothstep(0., (1. - y) * (.35 + uFire * .55), abs(x)); float a = body * smoothstep(.28, .72, m + .45 * (1. - y)) * smoothstep(0., .1, y) * (1. - y) * smoothstep(.22, .8, uFire); vec3 c = mix(vec3(3.2, .62, .06), vec3(4.4, 1.7, .26), clamp(1. - y * 1.6, 0., 1.)); gl_FragColor = vec4(c * a * .26, 1.); }' })
    for (let i = 0; i < 17; i++) { const g = new THREE.PlaneGeometry(0.075, 0.115 + 0.022 * (i % 3)), far = 0.128 + 0.011 * (i % 3) /* between the sheet and the wall, never through the sheet */; g.translate(0, 0.055, 0); const m = new THREE.Mesh(g, fm); m.position.set(PIT.x + Math.cos((i / 17) * TAU) * far, PIT.y - 0.01, PIT.z + Math.sin((i / 17) * TAU) * far); m.renderOrder = 4; m.frustumCulled = false; this.flames.push(m); scene.add(m) }
    // the skin bellows with its pipe
    put(rod([[PIT.x - 0.36, 0.05, PIT.z - 0.09], [PIT.x - 0.27, 0.045, PIT.z - 0.07], [PIT.x - 0.17, 0.012, PIT.z - 0.045]], 0.013, 14), 'iron'); const sack = new THREE.SphereGeometry(1, 40, 28), sp = sack.attributes.position; for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i), k = 1 + 0.05 * Math.sin(Math.atan2(z, y) * 13) * (1 - x * x) + 0.1 * Math.max(0, x) * -0.4; sp.setXYZ(i, x * 0.15 * (1 + 0.12 * Math.max(0, x)), y * k * 0.082, z * k * 0.1) } sack.computeVertexNormals()
    this.bag = own(sack, { color: '#4b2c1a', roughness: 0.72, bumpMap: grain, bumpScale: 2 }); this.bag.position.set(PIT.x - 0.49, 0.082, PIT.z - 0.12); this.bag.rotation.y = 0.2
    // the block with the stake
    const wood = log(0.2, BLOCK); put(wood.wood, 'wood'); put(wood.hoops, 'iron'); const post = S.stake(DOWN), stand = new THREE.Group(); stand.position.copy(HEAD); scene.add(stand); put(post.head, 'steel', {}, stand); put(post.arm, 'iron', {}, stand)
    // the tub
    const vat = tub(0.2, 0.3), vg = new THREE.Group(); vg.position.copy(TUB); scene.add(vg); put(vat.wood, 'wood', {}, vg); put(vat.hoops, 'iron', { side: THREE.DoubleSide }, vg); const pool = new THREE.CircleGeometry(vat.r, 48); pool.rotateX(-Math.PI / 2); pool.translate(0, vat.water, 0); put(pool, 'water', {}, vg).castShadow = false
    // the table and what stands on it
    const plank = (w: number, x: number, z: number) => { const g = block(0.05, 0.58, w, 0.004); g.rotateZ(Math.PI / 2); g.translate(TABLE.x + x, TABLE.y - 0.0252, TABLE.z + z); return g }, leg = (x: number, z: number) => block(0.045, TABLE.y - 0.05, 0.045, 0.004, [TABLE.x + x, (TABLE.y - 0.05) / 2, TABLE.z + z])
    // boards run along x: their grain is that of the upright wood, laid down
    for (const [w, z] of [[0.133, -0.135], [0.131, 0], [0.134, 0.1355]] as const) { const g = plank(w - 0.0015, 0, z), m = put(g, 'wood'); g.translate(-TABLE.x, -TABLE.y, -TABLE.z); g.rotateZ(-Math.PI / 2); m.rotation.z = Math.PI / 2; m.position.copy(TABLE) } put(join([leg(-0.24, -0.15), leg(0.24, -0.15), leg(-0.24, 0.15), leg(0.24, 0.15)]), 'wood')
    const gg = S.gauge(); put(gg.foot, 'steel', {}, this.gauge); this.arm = put(gg.arm, 'steel', {}, this.gauge); this.gauge.visible = false; scene.add(this.gauge)
    // finished ware along the wall
    const made = S.ware(), bright = (m: R.Metal) => ({ color: new THREE.Color(...BARE[m]), metalness: 1, roughness: 0.4, bumpMap: grain, bumpScale: 0.35 }) satisfies THREE.MeshStandardMaterialParameters, calm = (m: THREE.Mesh) => { /* a rim that shines too hard would show its steps */ const k = m.material as THREE.MeshStandardMaterial; k.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(1.7));') }; k.customProgramCacheKey = () => 'raise-ware'; return m }
    for (const [k, m, x, z] of [[0, 'copper', -0.36, -0.72], [2, 'brass', 0.02, -0.7], [1, 'brass', 0.26, -0.62], [0, 'brass', 0.45, -0.76], [1, 'copper', 1.3, -0.6], [2, 'copper', 1.6, -0.74], [0, 'copper', 2.02, -0.72]] as const) calm(own(made[k].clone(), bright(m))).position.set(x, 0, z); const tray = calm(own(made[3].clone(), bright('brass'))); tray.rotation.x = Math.PI / 2 - 0.2; tray.position.set(-0.68, 0.15, -0.915); made.forEach((g) => g.dispose())
    // the work, and what holds, strikes and rubs it
    this.metal = skin(this.w.u.uGrain, this.sheet.marks); this.work = new THREE.Mesh(this.sheet.geometry, this.metal.m); this.work.castShadow = this.work.receiveShadow = true; this.work.frustumCulled = false; scene.add(this.work); this.work.add(this.water.mesh)
    for (const flat of [false, true]) { const h = S.hammer(flat), g = new THREE.Group(); put(h.head, 'steel', { soot: flat ? 0.2 : 0.9 }, g); put(h.haft, 'haft', {}, g); g.visible = false; scene.add(g); this.hammers.push(g) }
    const pad = S.wad(); this.wad = own(pad.core, { color: '#4a2f1a', roughness: 1, bumpMap: grain, bumpScale: 4 }); own(pad.dark, { color: '#5e3d22', roughness: 0.95 }, this.wad); own(pad.light, { color: '#8a6238', roughness: 0.9 }, this.wad); this.wad.visible = false; this.grip = put(tongs(), 'iron'); this.grip.frustumCulled = false; this.grip.visible = false
    // where the bowl stands the light does not come under it
    const dim = new THREE.CircleGeometry(1, 48); dim.rotateX(-Math.PI / 2); this.under = new THREE.Mesh(dim, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uIn: { value: 0.3 }, uDark: { value: 0 } }, vertexShader: 'varying vec2 vU; void main() { vU = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vU; uniform float uIn, uDark; void main() { float d = length(vU); gl_FragColor = vec4(0., 0., 0., uDark * pow(1. - smoothstep(uIn, 1., d), 1.7)); }' })); this.under.visible = false; this.under.renderOrder = 1; scene.add(this.under)
    scene.add(this.embers.points, this.steam.points)
    this.reshape(); this.was = this.target(); this.pose = this.target(); this.look(true); st.tick = (dt) => this.tick(dt); st.paint = () => this.glow.paint(this.time)
    const c = st.canvas; c.addEventListener('pointermove', this.moved); c.addEventListener('pointerdown', this.pressed); for (const k of ['pointerup', 'pointercancel'] as const) c.addEventListener(k, this.lifted); c.addEventListener('pointerleave', this.left)
  }

  /* ---- what the hand does */
  /** The place of the sheet under the pointer. */
  private touch(): { s: number; a: number } | null {
    this.work.updateMatrixWorld(); this.ray.setFromCamera(this.at, this.stage.camera); const h = this.ray.intersectObject(this.work, false)[0]; if (!h?.face) return null
    const S = this.sheet.geometry.attributes.aS, p = this.sheet.geometry.attributes.position, f = h.face, q = this.work.worldToLocal(h.point.clone()), w = new THREE.Vector3(), t = new THREE.Triangle(v(0, 0, 0).fromBufferAttribute(p, f.a), v(0, 0, 0).fromBufferAttribute(p, f.b), v(0, 0, 0).fromBufferAttribute(p, f.c)); if (!t.getBarycoord(q, w)) return null
    const x = S.getX(f.a) * w.x + S.getX(f.b) * w.y + S.getX(f.c) * w.z, y = S.getY(f.a) * w.x + S.getY(f.b) * w.y + S.getY(f.c) * w.z; return { s: Math.hypot(x, y), a: Math.atan2(y, x) }
  }
  private moved = (e: PointerEvent) => {
    this.at.copy(this.stage.ndc(e)); if (this.go < 1) return
    if (this.step === 'trim' && this.place === 'table') { if (this.pointing) this.level() } else if (this.place === 'stake') {
      if (this.drag) { const d = this.drag, c = this.stage.camera, far = c.position.distanceTo(HEAD), mm = ((d.y - e.clientY) * 2 * far * Math.tan((c.fov * Math.PI) / 360)) / this.stage.h / MM; if (Math.abs(d.y - e.clientY) > 7) d.far = true; if (d.far) this.ring(d.s + mm * 1.15) } else if (e.pointerType === 'mouse') this.over = this.touch()?.s ?? -1
    }
    this.stage.invalidate()
  }
  private pressed = (e: PointerEvent) => {
    if (e.button > 0 || this.go < 1) return; this.stage.canvas.focus({ preventScroll: true }); this.stage.canvas.setPointerCapture?.(e.pointerId); this.at.copy(this.stage.ndc(e)); this.pointing = true
    if (this.place === 'fire') this.blow(true); else if (this.step === 'trim') this.level(); else { const t = this.touch(); if (t && this.place === 'stake') { this.ring(t.s); this.a = t.a } this.over = -1; if (this.place === 'stake') this.drag = { y: e.clientY, s: this.s, far: false }; this.hold(true) }
    this.stage.invalidate()
  }
  private lifted = () => { this.pointing = false; this.drag = null; this.blow(false); this.hold(false) }
  private left = () => { this.over = -1; if (!this.pointing) this.stage.invalidate() }
  /** The line goes to the height under the pointer. */
  private level() { if (this.cutting >= 0) return; this.ray.setFromCamera(this.at, this.stage.camera); const n = this.stage.camera.getWorldDirection(v(0, 0, 0)).setY(0).normalize(), p = this.ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, TABLE.clone().addScaledVector(n, -0.05)), v(0, 0, 0)); if (p) this.setLine((p.y - TABLE.y) / MM) }
  setLine(mm: number) { const e = R.edgeOf(this.b, this.sheet.form); this.line = clamp(mm, 10, Math.max(12, e.high)); this.tell(); this.stage.invalidate() }
  /** How far out the hammer falls. */
  ring(s: number) { const k = clamp(s, this.step === 'raise' ? R.INNER - 2 : 4, Math.min(R.R0 - 4, R.readRound(this.b.cut, this.a) - 2)); if (Math.abs(k - this.s) > 4) this.trail = 0; this.s = k; this.stage.invalidate() }
  /** Up and down: from ring to ring. At the cut: the line. */
  nudge(d: number) { if (this.go < 1) return; if (this.step === 'trim') this.setLine(this.line + d * 0.7); else { this.trail = 0; this.ring(this.s + d * (R.APART / 2)) } }
  turn(d: number) { if (this.go < 1) return; this.a += d * (R.ALONG / Math.max(this.s, 18)); this.stage.invalidate() }
  hold(on: boolean) { if (on === this.held) return; if (on && (this.go < 1 || this.place === 'fire' || this.place === 'tub' || this.step === 'trim' || this.step === 'show')) return; this.held = on; if (on && this.place === 'stake' && this.swing < 0) { this.swing = 0; this.turned = this.hit = false } this.stage.invalidate() }
  blow(on: boolean) { if (this.blowing === on || (on && (this.place !== 'fire' || this.go < 1))) return; this.blowing = on; if (on) noise.bellows(); this.tell(); this.stage.invalidate() }
  choose(m: R.Metal) { if (this.step !== 'soften' || this.b.heat[0] > 90) return; this.b = R.fresh(m); this.reshape(); this.tell(); this.stage.invalidate() }
  /** Out of the fire into the water, or back into the fire. */
  carry() { if (this.go < 1) return; if (this.place === 'fire') this.to('tub'); else if (this.place === 'stake') { this.tally.heats++; this.to('fire') } }
  cut() { if (this.step !== 'trim' || this.go < 1 || this.cutting >= 0) return; this.cutting = 0; this.stage.invalidate() }
  private to(p: Place) { this.lifted(); this.was = { p: this.pose.p.clone(), q: this.pose.q.clone() }; this.eyeWas = { from: this.eye.from.clone(), at: this.eye.at.clone() }; this.place = p; this.go = still() ? 1 : 0; this.swing = -1; this.wet = 0; this.trail = 0; this.over = -1; if (p !== 'stake') this.said = null; if (p === 'tub') noise.quench(R.hottest(this.b)); if (still()) this.look(true); this.tell(); this.stage.invalidate() }
  get enough() { return this.step !== 'soften' && this.step !== 'show' && this.cutting < 0 && R.progress(this.b, this.sheet.form, this.step) >= (this.step === 'trim' ? 1 : R.ENOUGH) }
  next() {
    if (this.go < 1 || !this.enough) return; const at = this.step; this.said = null; this.trail = 0
    if (at === 'raise') { this.step = 'planish'; this.s = 9; this.swing = -1; this.held = false; this.tell(); this.stage.invalidate(); return }
    if (at === 'planish') { this.step = 'trim'; this.line = R.bestCut(this.b, this.sheet.form); this.to('table') } else if (at === 'trim') { this.step = 'clean'; this.s = 30; this.spin = 0; this.to('table') } else { this.step = 'show'; this.poured = 0; this.to('table'); noise.bowl() }
  }
  again(m: R.Metal = this.b.metal) { this.b = R.fresh(m); this.step = 'soften'; this.s = R.INNER; this.a = this.spin = 0; this.fire = 0.28; this.tally = { heats: 1, blows: 0 }; this.poured = this.cutting = -1; this.water.mesh.visible = false; this.reshape(); this.to('fire') }
  view(): View { const b = this.b, f = this.sheet.form; return { step: this.step, place: this.place, metal: b.metal, glow: R.glowOf(b), blowing: this.blowing, far: R.progress(b, f, this.step), enough: this.enough, spring: R.springiness(b), said: this.said, busy: this.go < 1 || this.place === 'tub', cutting: this.cutting >= 0, line: this.line, tight: R.holds(b), outline: this.path, tally: { ...this.tally }, done: this.step === 'show', around: this.trail / TAU } }
  private tell() { const w = this.view(), k = JSON.stringify({ ...w, far: Math.round(w.far * 60), spring: Math.round(w.spring * 30), line: Math.round(w.line * 2), around: Math.round(w.around * 24) }); if (k !== this.last) { this.last = k; this.onChange() } }

  /* ---- where things are */
  private reshape() { this.sheet.shape(this.b); this.path = this.sheet.outline(this.b, this.a); const u = this.metal.u; u.uBare.value.set(...BARE[this.b.metal]); u.uBurnt.value = this.b.burnt; for (let i = 0; i < CRACKS; i++) { const c = this.b.cracks[i]; u.uCrack.value[i].set(c ? Math.cos(c.a) : 1, c ? Math.sin(c.a) : 0, c ? c.from : 999, 0) } }
  private tilt() { return this.step === 'raise' ? 0.2 : 0 }
  /** Where the sheet belongs now. On the stake the struck place always lies on the round head. */
  private target(): Pose {
    if (this.place === 'fire') { const n = v(0.05, 1, 0.13).normalize(); return { q: face(v(1, 0, 0), UP, v(1, 0, 0), n), p: PIT.clone().add(v(0, 0.022, 0)) } }
    if (this.place === 'tub') { const n = v(0.3, 0.7, 0.5).normalize(), k = this.go < 1 ? 0 : clamp(this.wet / 0.35); return { q: face(v(1, 0, 0), UP, v(1, 0, 0), n), p: v(TUB.x - 0.01, 0.31 - 0.13 * ease(k), TUB.z - 0.02) } }
    if (this.place === 'table') { const f = v(0.24, 0, 0.97).normalize(); if (this.step === 'clean') { const e = R.edgeOf(this.b, this.sheet.form); return { q: face(round(this.spin), UP, f, UP.clone().negate()), p: TABLE.clone().add(v(0, (e.high + 0.6) * MM, 0)) } } return { q: face(round(this.spin), UP, f, UP), p: TABLE.clone().add(v(0, 0.0012, 0)) /* above the shadow it lies in, or that shows through its foot */ } }
    const g = this.sheet.at(this.b, this.s, this.a), k = this.tilt(), N = v(0, Math.cos(k), Math.sin(k)), q = face(g.t, g.n, v(0, Math.sin(k), -Math.cos(k)), N); return { q, p: HEAD.clone().add(v(0, -S.BALL, 0)).addScaledVector(N, S.BALL + R.THICK * MM).sub(g.p.clone().applyQuaternion(q)) }
  }
  private look(now = false) {
    const s = this.stage, show = this.step === 'show', under = show && s.inset.x && !s.clear ? Math.min(0.4, 190 / s.h) : 0 /* the card covers the foot of the picture */, o = SHOTS[this.place === 'table' ? (show ? 'show' : this.step === 'trim' ? 'trim' : 'table') : this.place], f = 2 * Math.tan((s.camera.fov * Math.PI) / 360), d = Math.max((o.wide / f) * (s.h / s.open.w), (o.tall / f / (1 - under)) * (s.h / s.open.h)), at = v(o.at[0], o.at[1] - (under / 2) * (o.tall / (1 - under)), o.at[2]), from = v(...o.from).normalize().multiplyScalar(d).add(at)
    if (now) { this.eye.from.copy(from); this.eye.at.copy(at) } else { const k = ease(this.go); this.eye.from.lerpVectors(this.eyeWas.from, from, k); this.eye.at.lerpVectors(this.eyeWas.at, at, k) }
    const c = s.camera; c.position.copy(this.eye.from); if (this.shake > 0.001) c.position.y += Math.sin(this.time * 95) * this.shake * 0.0007; c.lookAt(this.eye.at)
    this.key.position.set(this.eye.at.x - 1.25, 2.2, 1.35); this.key.target.position.set(this.eye.at.x, this.eye.at.y, this.eye.at.z); this.key.intensity = lerp(this.key.intensity, this.place === 'fire' ? 11 : 27, now ? 1 : ease(this.go)); this.stage.scene.environmentIntensity = this.place === 'fire' ? 0.5 : 0.85
  }

  /* ---- time */
  private tick(dt: number): boolean {
    this.time += dt; const b = this.b, calm = still(), u = this.w.u; u.uTime.value = calm ? 0 : this.time
    this.fire = R.kindle(this.fire, this.blowing, dt); u.uFire.value += (this.fire - u.uFire.value) * (1 - Math.exp(-dt * 5)); if (this.go < 1) this.go = Math.min(1, this.go + dt / 0.8)
    const lies = this.place === 'fire' && this.go > 0.7, dips = this.place === 'tub' && this.go >= 1; if (dips) this.wet += dt; const hot = R.hottest(b)
    if (lies || hot > R.ROOM + 1) { R.pass(b, lies ? 'fire' : dips && this.wet > 0.15 ? 'water' : 'air', dt, this.fire); this.sheet.stain(b); this.metal.u.uBurnt.value = b.burnt }
    if (lies) { if (this.time - this.crackled > 0.25 + Math.random() * 0.8) { this.crackled = this.time; noise.crackle(0.1 + this.fire * 0.16) } if (this.blowing) noise.bellows(); if (!calm && Math.random() < dt * (this.blowing ? 30 : 2 * this.fire)) { const a = Math.random() * TAU; this.embers.add(v(PIT.x + Math.cos(a) * 0.13, PIT.y + 0.03, PIT.z + Math.sin(a) * 0.13), [(Math.random() - 0.5) * 0.2, 0.35 + Math.random() * 0.6, (Math.random() - 0.5) * 0.2], 0.6 + Math.random() * 0.8, 0.0035 + Math.random() * 0.003, [5, 2, 0.4]) } }
    if (dips && hot > 110 && !calm) for (let i = 0; i < 4; i++) this.steam.add(v(TUB.x + (Math.random() - 0.5) * 0.15, 0.24, TUB.z + (Math.random() - 0.5) * 0.15), [(Math.random() - 0.5) * 0.12, 0.3 + Math.random() * 0.3, (Math.random() - 0.5) * 0.1], 1 + Math.random() * 0.8, 0.07 + Math.random() * 0.08, [0.6, 0.57, 0.53], 0.06)
    if (dips && this.wet > 1.1 && hot < 70) { if (this.step === 'soften') this.step = 'raise'; this.s = this.step === 'raise' ? R.INNER : 9; this.to('stake') }
    this.bag.scale.set(1, this.blowing && !calm ? 0.8 + 0.2 * Math.cos(this.time * 5.6) : this.blowing ? 0.82 : 1, 1)
    if (this.cutting >= 0) this.shear(dt, calm); this.strike(dt, calm); this.scour(dt)
    const show = this.step === 'show' && this.place === 'table'; if (show && this.go >= 1) { this.poured = Math.min(1, this.poured + dt / 1.5); if (!calm) this.spin += dt * 0.32 }
    const to = this.target(), k = ease(this.go); if (this.go < 1) { this.pose.p.lerpVectors(this.was.p, to.p, k); this.pose.p.y += Math.sin(k * Math.PI) * 0.14; this.pose.q.slerpQuaternions(this.was.q, to.q, k) } else { const s = calm ? 1 : 1 - Math.exp(-dt * (this.place === 'stake' ? 26 : 16)); this.pose.p.lerp(to.p, s); this.pose.q.slerp(to.q, s) } this.work.position.copy(this.pose.p); this.work.quaternion.copy(this.pose.q); this.work.updateMatrixWorld()
    this.tools(); this.fill(show); this.look(this.go >= 1); this.stage.camera.updateMatrixWorld()
    const beat = calm ? 1 : 1 + 0.07 * Math.sin(this.time * 9.1) + 0.05 * Math.sin(this.time * 23.7), l = light(770 + 420 * u.uFire.value); u.uBed.value.set(PIT.x, PIT.y + 0.06, PIT.z); u.uCoals.value.set(l[0], l[1], l[2]).multiplyScalar(0.8 * beat); this.red.intensity = 0.075 * l[0] * beat; for (const f of this.flames) f.visible = u.uFire.value > 0.24
    const tall = this.stage.renderer.domElement.height / (2 * Math.tan((this.stage.camera.fov * Math.PI) / 360)); this.embers.run(dt, tall); this.steam.run(dt, tall); this.shake *= Math.exp(-dt * 16); this.tell()
    const near = this.pose.p.distanceTo(to.p) > 0.00005 || this.pose.q.angleTo(to.q) > 0.0005
    return this.go < 1 || this.swing >= 0 || this.held || this.blowing || this.cutting >= 0 || this.place === 'fire' || this.place === 'tub' || hot > 40 || near || (show && (!calm || this.poured < 1)) || this.steam.alive > 0 || this.embers.alive > 0 || this.shake > 0.01
  }
  /** One blow after another while the hand is held; the left hand turns the work a little after each. */
  private strike(dt: number, calm: boolean) {
    if (this.place !== 'stake' || this.go < 1 || this.swing < 0) return; this.swing += dt; const fall = calm ? 0.01 : 0.062
    if (!this.hit && this.swing >= fall) {
      this.hit = true; const cracks = this.b.cracks.length, r = (this.step === 'raise' ? R.raise : R.planish)(this.b, this.s, this.a); this.tally.blows++; this.said = r.kind === 'crack' || this.b.cracks.length > cracks ? 'crack' : this.said === 'crack' && r.hard > R.SPRINGY ? 'crack' : r.kind === 'good' ? null : r.kind; this.reshape(); this.shake = 0.5 + r.hard * 0.5; noise.blow(r.hard, this.step); if (r.kind === 'crack') noise.crack()
    }
    if (this.hit && !this.turned && this.swing > fall + 0.055) { this.turned = true; const d = R.ALONG / Math.max(this.s, 12); this.a += d; this.trail = Math.min(TAU, this.trail + d) }
    if (this.swing >= BEAT) { this.turned = this.hit = false; this.swing = this.held ? 0 : -1 }
  }
  /** The wad goes round under the hand and takes the black with it. */
  private scour(dt: number) {
    if (this.step !== 'clean' || this.place !== 'table' || this.go < 1 || !this.held) return; if (this.pointing) { const t = this.touch(); if (t) { this.s = t.s; this.a = t.a } else return; this.spin += dt * 0.9 } else { this.a += (dt / 0.085) * (R.ALONG / Math.max(this.s, 14)) * 0.8; this.spin = this.a }
    this.since += dt; if (this.since > 0.07) { this.since = 0; R.rub(this.b, this.s, this.a); this.sheet.stain(this.b); noise.rub() }
  }
  /** The shears go once round along the line. */
  private shear(dt: number, calm: boolean) {
    const from = Math.floor(this.cutting * R.ROUND); this.cutting = Math.min(1, this.cutting + (calm ? 1 : dt / 1.9)); const to = Math.floor(this.cutting * R.ROUND); for (let j = from; j < to; j++) R.cutTo(this.b, this.sheet.form, this.line, (j + 1) % R.ROUND); if (to > from && to % 6 < to - from + 1) noise.snip(); this.spin = this.cutting * TAU
    if (this.cutting >= 1) { this.cutting = -1; this.spin = 0; R.cutAll(this.b, this.sheet.form, this.line) } this.reshape()
  }
  private tools() {
    const stake = this.place === 'stake' && this.go > 0.6, u = this.metal.u, flat = this.step === 'planish', table = this.place === 'table'; this.hammers.forEach((h, i) => { h.visible = stake && (i === 1) === flat })
    if (stake) {
      const k = this.tilt(), N = v(0, Math.cos(k), Math.sin(k)), at = HEAD.clone().add(v(0, -S.BALL, 0)).addScaledVector(N, S.BALL + R.THICK * MM), fall = still() ? 0.01 : 0.062; let up = 1; if (this.swing >= 0) up = this.swing < fall ? 1 - (this.swing / fall) ** 2 : ease((this.swing - fall) / (BEAT - fall - 0.01))
      const z = v(0.86, 0.02, 0.5), n = N.clone().lerp(UP, 0.3).normalize(); z.addScaledVector(n, -z.dot(n)).normalize(); const h = this.hammers[flat ? 1 : 0]; h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(n.clone().cross(z), n, z)).multiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), -0.3 * up)); h.position.copy(at).addScaledVector(n, 0.046 * up + 0.0002)
    }
    // the chalk ring: where the hammer goes round, or where the pointer would set it
    u.uRing.value.set(this.over >= 0 && !this.held ? this.over : this.s, stake && this.go >= 1 ? (this.held ? 0.35 : 0.85) : 0, 0, 0); u.uLine.value.set((this.line + R.THICK / 2) * MM, table && this.step === 'trim' && (this.b.cutAt === 0 || this.cutting >= 0 || Math.abs(this.b.cutAt - this.line) > 0.8) ? 1 : 0, 0)
    this.gauge.visible = table && this.step === 'trim' && this.go > 0.5; if (this.gauge.visible) { const e = R.edgeOf(this.b, this.sheet.form), w = this.pose.p; this.gauge.position.set(w.x + (e.wide / 2) * MM * 0.93 + 0.072, TABLE.y + 0.0003, w.z + 0.028); this.gauge.rotation.y = 0.14; this.arm.position.y = (this.line + R.THICK / 2) * MM }
    this.wad.visible = table && this.step === 'clean' && this.go >= 1; if (this.wad.visible) { const g = this.sheet.at(this.b, this.s, this.a), n = g.n.clone().applyQuaternion(this.work.quaternion), p = g.p.clone().applyMatrix4(this.work.matrixWorld), rub = this.held && !still() ? 0.004 : 0; this.wad.position.copy(p).addScaledVector(n, 0.0095).add(v(Math.cos(this.time * 21) * rub, 0, Math.sin(this.time * 21) * rub)); this.wad.quaternion.setFromUnitVectors(UP, n) }
    const low = table ? clamp(1 - (this.pose.p.y - TABLE.y - (this.step === 'clean' ? R.edgeOf(this.b, this.sheet.form).high * MM : 0)) / 0.03) : 0; this.under.visible = low > 0; if (low > 0) { const e = R.edgeOf(this.b, this.sheet.form), half = (e.wide / 2) * MM, open = this.step === 'clean', m = (this.under.material as THREE.ShaderMaterial).uniforms; this.under.position.set(this.pose.p.x, TABLE.y + 0.0004, this.pose.p.z); this.under.scale.setScalar(open ? half * 1.22 : half * 1.05); m.uIn.value = open ? 0.78 : 0.24; m.uDark.value = 0.8 * low }
    // the tongs hold the edge between fire and water
    this.grip.visible = this.place === 'tub' || (this.place === 'stake' && this.go < 0.35); if (this.grip.visible) { const g = this.sheet.at(this.b, R.R0 - 4, -0.25), p = g.p.clone().applyMatrix4(this.work.matrixWorld), out = g.t.clone().applyQuaternion(this.work.quaternion).lerp(v(0.8, 0.9, 0.1), 0.6).normalize(), n = g.n.clone().applyQuaternion(this.work.quaternion); this.grip.position.copy(p); this.grip.quaternion.copy(face(v(-1, 0, 0), UP, out, n)); this.grip.scale.set(0.62, 0.3, 0.62) }
  }
  private fill(show: boolean) {
    this.water.mesh.visible = show && this.poured > 0; if (!this.water.mesh.visible) return; const f = this.sheet.form, b = this.b; let top = R.edgeOf(b, f).low; for (const c of R.cracksOf(b)) top = Math.min(top, R.read(f.z, c.from, c.a)); this.water.fill(f, b, Math.max(2.5, 2 + (top - 4.5) * ease(this.poured)), still() ? 0 : this.time, still() ? 0 : 0.12 + 1.1 * (1 - this.poured))
  }
  /** The picture to keep has the whole width to itself: no bench stands beside it. */
  save() { const s = this.stage, was = s.inset; s.inset = { x: 0, y: 0 }; s.fit(); this.look(true); const kept = s.save('bowl'); s.inset = was; s.fit(); this.look(true); return kept }
  dispose() { if (latest === this) latest = null; noise.hush(); const c = this.stage.canvas; c.removeEventListener('pointermove', this.moved); c.removeEventListener('pointerdown', this.pressed); for (const k of ['pointerup', 'pointercancel'] as const) c.removeEventListener(k, this.lifted); c.removeEventListener('pointerleave', this.left); drop(this.stage.scene); this.sheet.dispose(); this.glow.dispose(); this.w.dispose(); this.stage.dispose() }
}
