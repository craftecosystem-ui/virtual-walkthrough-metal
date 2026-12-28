/** The smithy on the screen: hearth, anvil, tub and wall, the bar from rules.ts, and the hammer that falls where one points. */
import * as THREE from 'three'
import { clamp, drop, ease, lerp, Stage, still, studio } from '../kit'
import { Bar, type Outline } from './bar'
import * as R from './rules'
import { bloom, light, world, type SkinName } from './shade'
import * as S from './shapes'
import { noise } from './sounds'

type V = [number, number, number]
export type Place = 'fire' | 'anvil' | 'tub' | 'wall'
export interface View { step: R.Step; place: Place; glow: R.Glow; ready: boolean; blowing: boolean; turned: boolean; far: number; enough: boolean; over: boolean; shape: Outline; tally: R.Tally; busy: boolean; said: R.Blow['kind'] | 'burning' | null; done: boolean }
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), UP = v(0, 1, 0), MM = 0.001
const BLOCK = 0.52, FACE = BLOCK + S.TOP, PIT = v(-0.62, 0.8, -1.28), TUB = v(0.86, 0, 0.12), WALL = v(6, 1.42, 0), HORN_X = 0.437
/** Which millimetres of the work each step is done at. */
export const REACH: Record<R.Step, [number, number, number]> = { draw: [3, 72, 12], bend: [22, 96, 60], flatten: [4, 40, 16], punch: [10, 27, 18], cool: [0, 0, 0], hang: [0, 0, 0] }
const frame = (x: THREE.Vector3, y: THREE.Vector3) => { const X = x.clone().normalize(), Z = X.clone().cross(y).normalize(), Y = Z.clone().cross(X); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)) }
interface Pose { p: THREE.Vector3; q: THREE.Quaternion }
let latest: SmithScene | null = null
const setLatest = (s: SmithScene) => { latest = s }
/** The running game, for the script that plays and draws it. */
export const running = () => latest

/** Many small soft lights or puffs, moved by hand. */
class Motes {
  readonly points: THREE.Points; private p: Float32Array; private c: Float32Array; private s: Float32Array; private v: Float32Array; private life: Float32Array; private full: Float32Array; private next = 0; alive = 0
  constructor(private n: number, private kind: 'ember' | 'steam') {
    this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n); this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.full = new Float32Array(n)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('aSize', new THREE.BufferAttribute(this.s, 1))
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: kind === 'ember' ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uTall: { value: 800 } }, vertexShader: 'attribute vec4 aColor; attribute float aSize; uniform float uTall; varying vec4 vC; void main() { vC = aColor; vec4 e = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * e; gl_PointSize = clamp(aSize * uTall / -e.z, 0., 400.); }', fragmentShader: 'varying vec4 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = vC.a * (1. - smoothstep(0., 1., d)) * (1. - d * .4); if (a < .002) discard; gl_FragColor = vec4(vC.rgb, a); }' })
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 5
  }
  add(p: THREE.Vector3, w: V, life: number, size: number, c: V, a = 1) { const i = this.next; this.next = (i + 1) % this.n; this.p.set([p.x, p.y, p.z], i * 3); this.v.set(w, i * 3); this.c.set([...c, a], i * 4); this.s[i] = size; this.life[i] = this.full[i] = life }
  run(dt: number, tall: number) {
    this.alive = 0; (this.points.material as THREE.ShaderMaterial).uniforms.uTall.value = tall
    for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) { this.s[i] = 0; continue } this.alive++; this.life[i] -= dt; const k = clamp(this.life[i] / this.full[i]), o = i * 3; for (let j = 0; j < 3; j++) this.p[o + j] += this.v[o + j] * dt; if (this.kind === 'ember') { this.v[o] += (Math.random() - 0.5) * dt * 2.4; this.v[o + 2] += (Math.random() - 0.5) * dt * 2.4; const c = light(800 + 600 * k); this.c.set(c, i * 4); this.c[i * 4 + 3] = Math.min(1, k * 3) } else { this.v[o + 1] *= 1 - dt * 0.5; this.s[i] += dt * 0.16; this.c[i * 4 + 3] = 0.075 * Math.sin(Math.PI * k) } }
    const g = this.points.geometry; for (const k of ['position', 'aColor', 'aSize']) g.attributes[k].needsUpdate = true; this.points.visible = this.alive > 0
  }
}
/** Sparks: short bright lines that fly, fall and cool. */
class Sparks {
  readonly lines: THREE.LineSegments; private n = 260; private p = new Float32Array(this.n * 6); private c = new Float32Array(this.n * 6); private x = new Float32Array(this.n * 3); private w = new Float32Array(this.n * 3); private t = new Float32Array(this.n); private next = 0; alive = 0
  constructor() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3)); this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); this.lines.frustumCulled = false; this.lines.renderOrder = 6 }
  add(p: THREE.Vector3, w: V, heat: number) { const i = this.next; this.next = (i + 1) % this.n; this.x.set([p.x, p.y, p.z], i * 3); this.w.set(w, i * 3); this.t[i] = heat }
  run(dt: number) {
    this.alive = 0
    for (let i = 0; i < this.n; i++) { const o = i * 3, q = i * 6; if (this.t[i] < 620) { this.c.fill(0, q, q + 6); continue } this.alive++; this.t[i] -= dt * 1150; this.w[o + 1] -= 9.8 * dt; const drag = 1 - dt * 1.4; for (let j = 0; j < 3; j++) { this.w[o + j] *= drag; this.x[o + j] += this.w[o + j] * dt }
      if (this.x[o + 1] < FACE + 0.002 && Math.abs(this.x[o + 2]) < 0.055 && this.x[o] > -0.27 && this.x[o] < 0.13 && this.x[o + 1] > FACE - 0.03) { this.x[o + 1] = FACE + 0.002; this.w[o + 1] = Math.abs(this.w[o + 1]) * 0.45 }
      const c = light(this.t[i]); for (let j = 0; j < 3; j++) { this.p[q + j] = this.x[o + j]; this.p[q + 3 + j] = this.x[o + j] - this.w[o + j] * 0.011; this.c[q + j] = c[j] * 2.6; this.c[q + 3 + j] = c[j] * 0.2 } }
    const g = this.lines.geometry; g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; this.lines.visible = this.alive > 0
  }
}
/** Scale that jumps off: it falls, darkens, and stays lying where it fell. */
class Flakes {
  readonly mesh: THREE.InstancedMesh; private n = 220; private x = new Float32Array(this.n * 3); private w = new Float32Array(this.n * 3); private r = new Float32Array(this.n * 4); private t = new Float32Array(this.n); private z = new Float32Array(this.n); private next = 0; alive = 0; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private c = new THREE.Color()
  constructor() { const g = new THREE.CircleGeometry(1, 5); g.scale(1, 0.62, 1); this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), this.n); this.mesh.frustumCulled = false; this.c.setRGB(0, 0, 0); for (let i = 0; i < this.n; i++) { this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0)); this.mesh.setColorAt(i, this.c) } }
  add(p: THREE.Vector3, w: V, heat: number, size: number) { const i = this.next; this.next = (i + 1) % this.n; this.x.set([p.x, p.y, p.z], i * 3); this.w.set(w, i * 3); this.r.set([Math.random() * 6, Math.random() * 6, (Math.random() - 0.5) * 30, 0], i * 4); this.t[i] = heat; this.z[i] = size }
  run(dt: number) {
    this.alive = 0
    for (let i = 0; i < this.n; i++) { if (this.t[i] <= 0) continue; this.alive++; const o = i * 3, a = i * 4, down = this.r[a + 3] > 0
      if (!down) { this.w[o + 1] -= 9.8 * dt; for (let j = 0; j < 3; j++) this.x[o + j] += this.w[o + j] * dt; this.r[a] += this.r[a + 2] * dt; const X = this.x[o], Z = this.x[o + 2], floor = Math.abs(Z) < 0.055 && X > -0.27 && X < 0.13 ? FACE + 0.0012 : X * X + Z * Z < 0.09 ? BLOCK + 0.0012 : 0.001; if (this.x[o + 1] < floor && this.x[o + 1] > floor - 0.06) { this.x[o + 1] = floor; this.r[a + 3] = 1; this.r[a] = -Math.PI / 2 } else if (this.x[o + 1] < -0.1) this.t[i] = 0 }
      this.t[i] = Math.max(1, this.t[i] - dt * (down ? 700 : 420)); this.e.set(this.r[a], down ? 0 : this.r[a + 1], this.r[a + 1]); this.q.setFromEuler(this.e); const s = this.z[i]; this.mesh.setMatrixAt(i, this.m.compose(v(this.x[o], this.x[o + 1], this.x[o + 2]), this.q, v(s, s, s))); const c = light(this.t[i]); this.mesh.setColorAt(i, this.c.setRGB(c[0] * 0.7 + 0.016, c[1] * 0.7 + 0.015, c[2] * 0.7 + 0.016)); if (this.t[i] === 1 && down) this.t[i] = 0 }
    this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
  sweep() { this.t.fill(0); this.m.makeScale(0, 0, 0); for (let i = 0; i < this.n; i++) this.mesh.setMatrixAt(i, this.m); this.mesh.instanceMatrix.needsUpdate = true }
}

const SHOTS: Record<Place | 'horn' | 'hole', { from: V; at: V; wide: number; tall: number }> = {
  fire: { from: [0.42, 0.62, 0.95], at: [-0.5, 0.84, -1.13], wide: 0.74, tall: 0.62 }, anvil: { from: [0.3, 0.44, 1], at: [-0.03, FACE + 0.022, 0], wide: 0.42, tall: 0.36 }, horn: { from: [1, 0.36, 0.52], at: [HORN_X - 0.06, FACE - 0.03, 0.035], wide: 0.36, tall: 0.31 }, hole: { from: [0.14, 0.62, 1], at: [-0.115, FACE + 0.025, 0], wide: 0.33, tall: 0.3 },
  tub: { from: [-0.18, 0.95, 1], at: [TUB.x - 0.03, 0.47, TUB.z], wide: 0.66, tall: 0.6 }, wall: { from: [0.72, 0.1, 1], at: [WALL.x, WALL.y - 0.165, 0.03], wide: 0.3, tall: 0.46 },
}
export class SmithScene {
  readonly stage: Stage; readonly iron: { q: R.Iron } = { q: R.fresh() }
  step: R.Step = 'draw'; place: Place = 'fire'; fire = 0.3; blowing = false; turned = false; mm = REACH.draw[2]; tally: R.Tally = { heats: 1, blows: 0, cold: 0 }; ease = false
  onChange: () => void = () => {}
  private w = world(); private glow: ReturnType<typeof bloom>; private bar = new Bar(); private work: THREE.Mesh; private inner: THREE.Mesh; private tongs: THREE.Mesh; private hammer = new THREE.Group(); private punch: THREE.Mesh; private mark = new THREE.Group(); private lamp = new THREE.Group(); private nail: THREE.Mesh; private flames: THREE.Mesh[] = []; private key: THREE.SpotLight
  private embers = new Motes(120, 'ember'); private steam = new Motes(260, 'steam'); private sparks = new Sparks(); private flakes = new Flakes()
  private time = 0; private pose: Pose = { p: v(0, 0, 0), q: new THREE.Quaternion() }; private was: Pose; private roll = 0; private go = 1; private eye = { from: v(0, 0, 0), at: v(0, 0, 0) }; private eyeWas = { from: v(0, 0, 0), at: v(0, 0, 0) }; private swing = -1; private hit = false; private queued = false; private shake = 0; private shape: Outline = { above: '', beside: '', hole: null }; private last = ''; private said: View['said'] = null; private rock = 0; private hold = false; private ringing = 0
  constructor(host: HTMLElement, label: string) {
    const st = (this.stage = new Stage(host, { shadows: true, label })), scene = st.scene; setLatest(this); this.glow = bloom(st); st.resized = () => this.glow.fit(); this.glow.fit()
    scene.background = new THREE.Color(0.006, 0.0055, 0.006); scene.environment = studio(st.renderer); scene.environmentIntensity = 0.62
    const key = (this.key = new THREE.SpotLight('#ffe2bd', 26, 9, 0.5, 0.7, 2)); key.castShadow = true; key.shadow.mapSize.set(st.low ? 1024 : 2048, st.low ? 1024 : 2048); key.shadow.camera.near = 0.6; key.shadow.camera.far = 6; key.shadow.bias = -0.0002; key.shadow.normalBias = 0.0012; key.shadow.radius = 3; scene.add(key, key.target)
    scene.add(new THREE.HemisphereLight('#c9a27c', '#6a4a34', 0.5)); const cool = new THREE.DirectionalLight('#9db8ff', 0.22); cool.position.set(3, 2, -2.5); scene.add(cool)
    const put = (g: THREE.BufferGeometry, k: SkinName, o: Parameters<typeof this.w.skin>[1] = {}, to: THREE.Object3D = scene) => { const m = new THREE.Mesh(g, this.w.skin(k, o)); m.castShadow = m.receiveShadow = true; to.add(m); return m }
    // floor, wall and hearth
    const floor = new THREE.PlaneGeometry(9, 7); floor.rotateX(-Math.PI / 2); put(floor, 'brick', { soot: 1 }); const back = new THREE.PlaneGeometry(6, 3.4); back.translate(-0.4, 1.7, -1.86); put(back, 'brick', { soot: 0.9 }); const side = new THREE.PlaneGeometry(6, 3.4); side.rotateY(Math.PI / 2); side.translate(-2.6, 1.7, 0.6); put(side, 'brick', { soot: 0.9 })
    const [px, pz] = [0.31, 0.27], X = 0.62, Z = 0.55, Y = 0.85; put(S.join([S.block(X * 2, 0.7, Z * 2, 0.008, [PIT.x, 0.35, PIT.z]), ...([[-1, 0], [1, 0], [0, -1], [0, 1]] as const).map(([a, b]) => (a ? S.block(X - px, Y - 0.7, Z * 2, 0.008, [PIT.x + a * (px + (X - px) / 2), 0.7 + (Y - 0.7) / 2, PIT.z]) : S.block(px * 2 + 0.004, Y - 0.7, Z - pz, 0.008, [PIT.x, 0.7 + (Y - 0.7) / 2, PIT.z + b * (pz + (Z - pz) / 2)])))]), 'brick', { soot: 0.55 })
    const hood = S.sheet([[[PIT.x - X - 0.06, 1.62, PIT.z + Z + 0.03], [PIT.x + X + 0.06, 1.62, PIT.z + Z + 0.03]], [[PIT.x - X - 0.06, 1.72, PIT.z + Z + 0.03], [PIT.x + X + 0.06, 1.72, PIT.z + Z + 0.03]], [[PIT.x - 0.26, 2.9, PIT.z - 0.2], [PIT.x + 0.26, 2.9, PIT.z - 0.2]]] as V[][]); put(hood, 'iron', { side: THREE.DoubleSide })
    put(S.rod([[PIT.x - X - 0.5, 0.79, PIT.z - 0.02], [PIT.x - X, 0.79, PIT.z - 0.02], [PIT.x - px + 0.02, 0.79, PIT.z]], 0.035, 18), 'iron')
    // coals: a heap, hottest in the middle
    const N = 460, lump = S.lump(), heat = new Float32Array(N * 3), coals = new THREE.InstancedMesh(lump, this.w.skin('coal'), N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(); let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < N; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()), x = Math.cos(a) * r * px * 1.02, z = Math.sin(a) * r * pz * 1.02, near = Math.exp(-(r * r) * 2.3), s = 0.014 + rnd() * 0.017; Q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)); coals.setMatrixAt(i, M.compose(v(PIT.x + x, PIT.y - 0.035 + near * 0.075 + rnd() * 0.03, PIT.z + z), Q, v(s, s, s))); heat.set([clamp(near * 1.08 - rnd() * 0.12), rnd(), 0], i * 3) }
    lump.setAttribute('aHeat', new THREE.InstancedBufferAttribute(heat, 3)); coals.castShadow = false; coals.frustumCulled = false; scene.add(coals)
    const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: this.w.u.uTime, uFire: this.w.u.uFire, uGrain: this.w.u.uGrain }, vertexShader: 'varying vec2 vU; varying float vK; void main() { vU = uv; vK = modelMatrix[3].x * 31. + modelMatrix[3].z * 17.; vec4 e = modelViewMatrix * vec4(0., position.y, 0., 1.); e.x += position.x; gl_Position = projectionMatrix * e; }', fragmentShader: 'varying vec2 vU; varying float vK; uniform float uTime, uFire; uniform sampler2D uGrain; void main() { float y = vU.y, n = texture2D(uGrain, vec2(vU.x * .16 + vK, y * .2 - uTime * .42 + vK)).r, m = texture2D(uGrain, vec2(vU.x * .4 - vK, y * .34 - uTime * .7)).r; float x = (vU.x - .5) * 2. + (n - .5) * 1.5 * y, body = 1. - smoothstep(0., (1. - y) * (.35 + uFire * .55), abs(x)); float a = body * smoothstep(.28, .72, m + .45 * (1. - y)) * smoothstep(0., .1, y) * (1. - y) * smoothstep(.22, .8, uFire); vec3 c = mix(vec3(3.2, .62, .06), vec3(5.5, 2.5, .55), clamp(1. - y * 1.6, 0., 1.)); gl_FragColor = vec4(c * a * .3, 1.); }' })
    for (let i = 0; i < 11; i++) { const g = new THREE.PlaneGeometry(0.21, 0.24 + 0.035 * (i % 3), 1, 1); g.translate(0, 0.1, 0); const m = new THREE.Mesh(g, fm); m.position.set(PIT.x + Math.cos(i * 2.4) * 0.1 * Math.sqrt(i / 4), PIT.y + 0.045, PIT.z + Math.sin(i * 2.4) * 0.09 * Math.sqrt(i / 4)); m.renderOrder = 4; m.frustumCulled = false; this.flames.push(m); scene.add(m) }
    // tools on the wall behind
    const rail = S.rod([[-1.5, 1.5, -1.83], [1.6, 1.5, -1.83]], 0.009, 8), T = S.tongs(); put(S.join([rail, ...[0.34, 0.56, 0.82, 1.1].map((x, i) => { const g = T.clone(); g.rotateZ(Math.PI / 2 + 0.04 * (i - 1.5)); g.rotateY(0.2 * i); g.translate(x, 1.41, -1.8); return g })]), 'iron')
    // anvil on its block
    const log = S.log(), a = S.anvil(); put(log.wood, 'wood'); put(log.hoops, 'iron'); const anvil = new THREE.Group(); anvil.position.y = BLOCK; scene.add(anvil); put(a.body, 'iron', {}, anvil); put(a.face, 'steel', {}, anvil); const hole = new THREE.Mesh(a.dark, new THREE.MeshBasicMaterial({ color: '#020202' })); anvil.add(hole)
    // tub
    const tub = S.tub(), at = new THREE.Group(); at.position.copy(TUB); scene.add(at); put(tub.wood, 'wood', {}, at); put(tub.hoops, 'iron', { side: THREE.DoubleSide }, at); const water = new THREE.CircleGeometry(tub.r, 48); water.rotateX(-Math.PI / 2); water.translate(0, tub.water, 0); put(water, 'water', {}, at).castShadow = false
    // the wall it is hung on
    const lime = S.block(2.6, 2.2, 0.1, 0.004, [WALL.x, WALL.y, -0.05]); put(lime, 'lime')
    // the work, and what holds and strikes it
    this.work = put(this.bar.geometry, 'work', { own: true, holes: true }); this.work.frustumCulled = false
    const ig = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true); ig.setAttribute('aHeat', new THREE.BufferAttribute(new Float32Array(ig.attributes.position.count * 3), 3)); this.inner = put(ig, 'work', { own: true, side: THREE.BackSide }, this.work); this.inner.visible = false
    this.tongs = put(T, 'iron'); this.tongs.frustumCulled = false
    const h = S.hammer(); put(h.head, 'iron', {}, this.hammer); put(h.haft, 'haft', {}, this.hammer); scene.add(this.hammer)
    this.punch = put(S.turned([[0, 0], [0.0034, 0], [0.0038, 0.002], [0.0062, 0.045], [0.0075, 0.06], [0.0078, 0.118], [0.0086, 0.123], [0.0068, 0.126], [0, 0.1262]], 18), 'iron')
    const cone = new THREE.ConeGeometry(0.0026, 0.0085, 12), chalk = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.06, 0.98) }); for (const k of [1, -1]) { const m = new THREE.Mesh(cone, chalk); m.rotation.x = k * -Math.PI / 2; m.position.z = k * 0.017; this.mark.add(m) } scene.add(this.mark)
    // lantern and nail for the end
    const lan = S.lantern(); put(lan.iron, 'iron', {}, this.lamp); const gl = new THREE.Mesh(lan.glass, new THREE.MeshPhysicalMaterial({ color: '#fff4e4', transparent: true, opacity: 0.16, roughness: 0.08, metalness: 0, side: THREE.DoubleSide, depthWrite: false })); gl.renderOrder = 3; this.lamp.add(gl)
    const fg = new THREE.SphereGeometry(0.0065, 16, 20); fg.scale(1, 2.5, 1); const fl = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: new THREE.Color(13, 6.6, 1.7) })); fl.position.set(...lan.flame); this.lamp.add(fl); this.lamp.scale.setScalar(0.6); this.lamp.visible = false; scene.add(this.lamp)
    this.nail = put(S.turned([[0.003, -0.02], [0.003, 0], [0.0074, 0.0002], [0.0072, 0.0012], [0.0058, 0.0027], [0.0034, 0.0037], [0, 0.0041]], 11), 'steel'); this.nail.rotation.x = Math.PI / 2; this.nail.visible = false
    scene.add(this.embers.points, this.steam.points, this.sparks.lines, this.flakes.mesh)
    this.reshape(); this.was = this.target(); this.pose = this.target(); this.look(true); st.tick = (dt) => this.tick(dt); st.paint = () => this.glow.paint(this.time)
    const c = st.canvas; c.addEventListener('pointermove', this.moved); c.addEventListener('pointerdown', this.pressed); c.addEventListener('pointerup', this.lifted); c.addEventListener('pointercancel', this.lifted); c.addEventListener('pointerleave', this.lifted)
  }
  /* ---- what the hand does */
  private moved = (e: PointerEvent) => { if (this.place === 'anvil' && this.go >= 1) { this.point(e); this.stage.invalidate() } }
  private pressed = (e: PointerEvent) => { if (e.button > 0) return; this.stage.canvas.focus({ preventScroll: true }); if (this.place === 'fire') { this.hold = true; this.stage.canvas.setPointerCapture?.(e.pointerId); this.blow(true) } else if (this.place === 'anvil' && this.go >= 1) { this.point(e); this.strike() } }
  private lifted = () => { if (this.hold) { this.hold = false; this.blow(false) } }
  /** The place of the bar nearest to the pointer, as it is seen. */
  private point(e: PointerEvent) { const p = this.stage.ndc(e), as = this.stage.w / this.stage.h, far = R.farEnd(this.step); let best = 9, k = 0; const a = v(0, 0, 0); this.bar.spots.forEach((s, i) => { a.set(s.x, s.y, s.z).applyMatrix4(this.work.matrixWorld).project(this.stage.camera); const d = Math.hypot((a.x - p.x) * as, a.y - p.y); if (d < best) { best = d; k = i } }); this.aim(R.placeOf(this.iron.q, k, far)) }
  aim(mm: number) { const [a, b] = REACH[this.step]; if (this.step === 'punch' && this.iron.q.hole) return; this.mm = clamp(mm, a, b); this.stage.invalidate() }
  nudge(d: number) { this.aim(this.mm + d) }
  blow(on: boolean) { if (this.blowing === on || (on && this.place !== 'fire')) return; this.blowing = on; if (on) noise.bellows(); this.tell(); this.stage.invalidate() }
  /** Another side up: for the point a quarter turn, for the hole the whole bar over. */
  turn() { if (this.step === 'punch' && this.place === 'anvil' && this.go >= 1 && R.canTurnOver(this.iron.q)) { R.turnOver(this.iron.q); this.said = null; noise.tap(); this.tell(); this.stage.invalidate(); return } if (this.step !== 'draw' || this.place !== 'anvil') return; this.turned = !this.turned; noise.tap(); this.tell(); this.stage.invalidate() }
  /** From the fire to the work, and back. */
  carry() { if (this.go < 1 || this.step === 'hang') return; if (this.place === 'fire') this.to(this.step === 'cool' ? 'tub' : 'anvil'); else if (this.place === 'anvil') { this.to('fire'); this.tally.heats++ } }
  private to(p: Place) { this.blow(false); this.was = { p: this.pose.p.clone(), q: this.pose.q.clone() }; this.eyeWas = { from: this.eye.from.clone(), at: this.eye.at.clone() }; this.place = p; this.go = still() ? 1 : 0; this.said = null; this.swing = -1; this.queued = false; if (p === 'tub') noise.quench(R.hottest(this.iron.q)); if (still()) this.look(true); this.tell(); this.stage.invalidate() }
  strike() { if (this.place !== 'anvil' || this.go < 1 || R.STEPS.indexOf(this.step) > 3) return; if (this.swing >= 0) { this.queued = true; return } this.swing = 0; this.hit = false; this.stage.invalidate() }
  get enough() { return R.progress(this.iron.q, this.step) >= (this.step === 'punch' ? 1 : R.ENOUGH) }
  next() {
    if (this.go < 1 || !this.enough) return; const i = R.STEPS.indexOf(this.step), far = R.farEnd(this.step); this.step = R.STEPS[Math.min(R.STEPS.length - 1, i + 1)]; this.turned = false; this.mm = REACH[this.step][2]; this.said = null
    if (this.step === 'cool') this.to('tub'); else if (this.step === 'hang') { this.to('wall'); noise.hang() } else if (far !== R.farEnd(this.step)) { this.to('fire'); this.tally.heats++ } else this.to('anvil')
  }
  again() { this.iron.q = R.fresh(); this.step = 'draw'; this.turned = false; this.mm = REACH.draw[2]; this.tally = { heats: 1, blows: 0, cold: 0 }; this.fire = 0.3; this.flakes.sweep(); this.lamp.visible = this.nail.visible = false; this.reshape(); this.to('fire') }
  view(): View { const q = this.iron.q, far = R.farEnd(this.step), t = R.heatAt(q, this.place === 'fire' ? 26 : this.mm, far, 14); return { step: this.step, place: this.place, glow: R.glowOf(t), ready: R.glowOf(t) === 'yellow' || t > 980, blowing: this.blowing, turned: this.turned, far: R.progress(q, this.step), enough: this.enough, over: R.canTurnOver(q), shape: this.shape, tally: { ...this.tally }, busy: this.go < 1, said: this.said, done: this.step === 'hang' } }
  private tell() { const w = this.view(), k = JSON.stringify({ ...w, far: Math.round(w.far * 50) }); if (k !== this.last) { this.last = k; this.onChange() } }

  /* ---- where things are */
  private reshape() { this.bar.shape(this.iron.q); this.shape = this.bar.outline(this.iron.q); const q = this.iron.q, open = !!q.hole && q.hole.depth >= 1, x = this.bar.hole(q); (this.work.material as THREE.Material).userData.hole.value.set(x, 0, 0.0044, q.hole?.depth ?? 0); this.inner.visible = open; if (open) { const s = this.bar.at(q.hole!.slice); this.inner.scale.set(0.0044, s.a * 0.99, 0.0044); this.inner.position.set(x, s.y, 0) } }
  /** Where the bar belongs now. */
  private target(): Pose {
    const q = this.iron.q, L = this.bar.long, tip = this.bar.at(0)
    if (this.place === 'fire') { const d = v(-0.34, -0.1, -0.935).normalize(), far = R.farEnd(this.step), end = PIT.clone().add(v(-0.015, 0.078, -0.075)); if (!far) return { q: frame(d, UP), p: end.clone().addScaledVector(d, -Math.min(L, tip.x + 0.012)) }; const back = d.clone().negate(); return { q: frame(back, v(0, -1, 0)), p: end } }
    if (this.place === 'wall') return { q: frame(v(0, -1, 0), v(0, 0, -1)), p: v(WALL.x, WALL.y, 0.0078) }
    if (this.place === 'tub') { const d = v(-0.42, 0.88, 0.26).normalize(); return { q: frame(d, v(0.6, 0.3, -0.4)), p: v(TUB.x + 0.02, 0.37 - lerp(0, 0.115, ease(this.go * 2 - 1)), TUB.z - 0.02) } }
    if (this.step === 'bend') { const Q = frame(v(0, 0, -1), UP), c = this.bar.at(this.contact()), n = v(Math.sin(c.turn), Math.cos(c.turn), 0), low = v(c.x, c.y, 0).addScaledVector(n, -c.a / 2), h = S.HORN(HORN_X); return { q: Q, p: v(HORN_X, BLOCK + h.y + 0.0006, 0).sub(low.applyQuaternion(Q)) } }
    if (this.step === 'punch') { const Q = q.hole?.over ? frame(v(0.42, 0, 0.91), UP) /* turned over, the hook hangs down before the anvil */ : frame(v(0.985, 0, 0.17), v(0, -1, 0)), x = q.hole ? this.bar.hole(q) : this.mm * MM; return { q: Q, p: v(S.ROUND, FACE + 0.0074, 0).sub(v(x, 0, 0).applyQuaternion(Q)) } }
    const d = v(0.972, 0, -0.235).normalize()
    if (this.step === 'flatten') return { q: frame(d.clone().negate(), v(0, -1, 0)), p: v(0.095, FACE + 0.0074, -0.016) }
    return { q: frame(d, UP), p: v(0.1, FACE + 0.0074, -0.018).addScaledVector(d, -tip.x) }
  }
  /** The slice at which the bar leaves the horn: from there on it is bent. */
  private contact() { const q = this.iron.q; let turn = 0; for (let k = q.l.length - 1; k >= 0; k--) { turn += q.bend[k]; if (turn > 2) return k } return R.sliceAt(q, 90, false) }
  private look(now = false) {
    const s = this.stage, under = this.place === 'wall' && s.inset.x && !s.clear ? Math.min(0.45, 215 / s.h) : 0 /* the card at the end covers the foot of the picture */, o = SHOTS[this.place === 'anvil' && this.step === 'bend' ? 'horn' : this.place === 'anvil' && this.step === 'punch' ? 'hole' : this.place], f = 2 * Math.tan((s.camera.fov * Math.PI) / 360), d = Math.max((o.wide / f) * (s.h / s.open.w), (o.tall / f / (1 - under)) * (s.h / s.open.h)), at = v(o.at[0], o.at[1] - (under / 2) * (o.tall / (1 - under)), o.at[2]), from = v(...o.from).normalize()
    from.multiplyScalar(d).add(at); if (now) { this.eye.from.copy(from); this.eye.at.copy(at) } else { const k = ease(this.go); this.eye.from.lerpVectors(this.eyeWas.from, from, k); this.eye.at.lerpVectors(this.eyeWas.at, at, k); if (this.place === 'wall' || this.eyeWas.at.x > 3) { this.eye.from.copy(from); this.eye.at.copy(at) } }
    const c = s.camera; c.position.copy(this.eye.from); if (this.shake > 0.001) { c.position.y += Math.sin(this.time * 95) * this.shake * 0.0016 } c.lookAt(this.eye.at)
    const lit = this.place === 'wall' ? [v(WALL.x - 1.5, 2.5, 2.1), v(WALL.x, WALL.y - 0.1, 0)] : [v(1.05, 2.7, 1.25), v(this.eye.at.x * 0.5, 0.75, this.eye.at.z * 0.5)]; this.key.position.copy(lit[0]); this.key.target.position.copy(lit[1]); this.key.intensity = this.place === 'wall' ? 7 : 25
  }

  /* ---- time */
  private tick(dt: number): boolean {
    this.time += dt; const q = this.iron.q, far = R.farEnd(this.step), calm = still(), u = this.w.u; u.uTime.value = calm ? 0 : this.time
    this.fire = R.kindle(this.fire, this.blowing, dt); u.uFire.value += (this.fire - u.uFire.value) * (1 - Math.exp(-dt * 5))
    if (this.go < 1) this.go = Math.min(1, this.go + dt / (this.place === 'tub' ? 1.3 : 0.85))
    const where: R.Where = this.go < 0.6 ? 'air' : this.place === 'fire' ? 'fire' : this.place === 'tub' ? 'water' : this.place === 'anvil' ? 'anvil' : 'air', hot = R.hottest(q); R.pass(q, where, { dt, fire: this.fire, far, ease: this.ease ? 0.4 : 1 }); this.bar.warm(q)
    if (this.place === 'fire' && where === 'fire') {
      if (R.hottest(q) > R.BURNS) { if (this.said !== 'burning') { this.said = 'burning'; this.bar.shape(q) } if (!calm && Math.random() < dt * 60) this.burst(this.spotAt(far ? q.l.length - 2 : 1), 2, 1450, 1.5); if (this.time - this.ringing > 0.12) { this.ringing = this.time; noise.crackle(0.5) } } else if (this.said === 'burning') { this.said = null; this.reshape() }
      if (this.time - this.ringing > 0.2 + Math.random() * 0.8) { this.ringing = this.time; noise.crackle(0.12 + this.fire * 0.2) } if (this.blowing) noise.bellows()
    }
    if (!calm && Math.random() < dt * (this.blowing ? 38 : 2 * this.fire)) this.embers.add(v(PIT.x + (Math.random() - 0.5) * 0.22, PIT.y + 0.06, PIT.z + (Math.random() - 0.5) * 0.2), [(Math.random() - 0.5) * 0.25, 0.45 + Math.random() * 0.8, (Math.random() - 0.5) * 0.25], 0.7 + Math.random() * 1.1, 0.0045 + Math.random() * 0.004, [5, 2, 0.4])
    if (this.place === 'tub' && where === 'water' && hot > 110 && !calm) for (let i = 0; i < 4; i++) this.steam.add(v(TUB.x + (Math.random() - 0.5) * 0.13, 0.385, TUB.z + (Math.random() - 0.5) * 0.13), [(Math.random() - 0.5) * 0.12, 0.32 + Math.random() * 0.3, (Math.random() - 0.5) * 0.1], 1.1 + Math.random() * 0.9, 0.07 + Math.random() * 0.1, [0.5, 0.485, 0.47], 0.05)
    // the bar goes to its place
    const to = this.target(), k = ease(this.go); if (this.go < 1) { this.pose.p.lerpVectors(this.was.p, to.p, k); this.pose.p.y += Math.sin(k * Math.PI) * 0.12; this.pose.q.slerpQuaternions(this.was.q, to.q, k) } else { const s = calm ? 1 : 1 - Math.exp(-dt * 20); this.pose.p.lerp(to.p, s); this.pose.q.slerp(to.q, s) } if (this.place === 'wall') { this.pose.p.copy(to.p); this.pose.q.copy(to.q) }
    const roll = this.turned ? -Math.PI / 2 : 0; this.roll += (roll - this.roll) * (calm ? 1 : 1 - Math.exp(-dt * 16)); this.work.quaternion.copy(this.pose.q).multiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), this.roll)); this.work.position.copy(this.pose.p); this.work.updateMatrixWorld()
    this.grip(); this.fall(dt, calm); this.look(this.go >= 1)
    // what the hot iron and the coals give to all others
    let m = 0, a = -1, b = -1; const c = [0, 0, 0]; q.t.forEach((t, i) => { if (t > 640) { if (a < 0) a = i; b = i; const l = light(t); for (let j = 0; j < 3; j++) c[j] += l[j] * q.l[i]; m += q.l[i] } }); if (m) { const A = this.spotAt(a), B = this.spotAt(b); u.uA.value.copy(A); u.uB.value.copy(B); u.uHot.value.set(c[0] / m, c[1] / m, c[2] / m).multiplyScalar(Math.min(1.4, m / 60)) } else u.uHot.value.set(0, 0, 0)
    const beat = calm ? 1 : 1 + 0.07 * Math.sin(this.time * 9.1) + 0.05 * Math.sin(this.time * 23.7), wall = this.place === 'wall'
    if (wall) { u.uBed.value.copy(this.lamp.localToWorld(v(0, -0.187, 0))); const g = this.lamp.visible ? 0.5 * beat : 0; u.uCoals.value.set(5.4 * g, 2.9 * g, 1.05 * g) } else { const l = light(790 + 440 * u.uFire.value); u.uBed.value.set(PIT.x, PIT.y + 0.1, PIT.z); u.uCoals.value.set(l[0], l[1], l[2]).multiplyScalar(0.95 * beat) }
    const tall = this.stage.renderer.domElement.height / (2 * Math.tan((this.stage.camera.fov * Math.PI) / 360)); this.embers.run(dt, tall); this.steam.run(dt, tall); this.sparks.run(dt); this.flakes.run(dt); this.shake *= Math.exp(-dt * 14)
    for (const f of this.flames) f.visible = u.uFire.value > 0.24; this.hang(dt, calm); this.tell()
    // nothing moves any more once the hook hangs and the iron is cold
    return !calm || hot > 40 || this.go < 1 || this.swing >= 0 || this.blowing || Math.abs(this.fire - 0.3) > 0.01
  }
  private spotAt(k: number, up = 0) { const s = this.bar.at(k); return v(s.x + Math.sin(s.turn) * up, s.y + Math.cos(s.turn) * up, s.z).applyMatrix4(this.work.matrixWorld) }
  private grip() {
    const wall = this.place === 'wall'; this.tongs.visible = !wall; if (wall) return; const punching = this.place === 'anvil' && this.step === 'punch', far = R.farEnd(this.step) || this.step === 'cool'; let at: THREE.Vector3, d: THREE.Vector3
    if (punching) { at = this.punch.position.clone().add(v(0, 0.078, 0)); d = v(-0.9, 0.12, 0.42) } else { const q = this.iron.q; let k = R.sliceAt(q, 20, true); if (far) { let turn = 0; k = q.l.length - 1; let x = 0; while (k > 0 && turn < 3 && x < 150) { turn += q.bend[k]; x += q.l[k]; k-- } k = Math.min(q.l.length - 1, k + 17) } at = this.spotAt(k); d = v(far ? 1 : -1, 0, 0).applyQuaternion(this.pose.q); d.y += 0.07 }
    // the jaws lie on both sides of the bar, and the tongs run on in its line
    this.tongs.position.copy(at); this.tongs.quaternion.copy(frame(d.normalize().negate(), punching ? v(0.42, 0, 0.9) : v(0, 0, 1).applyQuaternion(this.pose.q)))
  }
  /** The hammer: it hovers, falls, and springs back. */
  private fall(dt: number, calm: boolean) {
    const on = this.place === 'anvil' && this.go > 0.55, punching = this.step === 'punch', q = this.iron.q; this.hammer.visible = on; this.punch.visible = on && punching; this.mark.visible = on && this.swing < 0 && !punching && this.go >= 1; if (!on) return
    const k = R.sliceAt(q, this.mm, R.farEnd(this.step)), s = this.bar.at(k), flip = R.farEnd(this.step) ? -1 : 1; let top: THREE.Vector3, n: THREE.Vector3
    if (punching) { const deep = q.hole ? (q.hole.over ? (q.hole.depth - R.HALF) / (1 - R.HALF) : (q.hole.depth / R.HALF) * 0.94) : 0, a = this.bar.at(q.hole?.slice ?? k).a; this.punch.position.set(S.ROUND, FACE + a - deep * (a + 0.001) + (deep >= 1 ? 0.075 : 0), 0); top = this.punch.position.clone().add(v(0, 0.1262, 0)); n = UP.clone() } else { n = (this.turned ? v(0, 0, 1) : v(Math.sin(s.turn) * flip, Math.cos(s.turn) * flip, 0)).applyQuaternion(this.work.quaternion).normalize(); top = this.spotAt(k).addScaledVector(n, (this.turned ? s.b : s.a) / 2); if (n.y < 0.05) n.y = 0.05; n.normalize() }
    this.mark.position.copy(this.spotAt(k)); this.mark.quaternion.copy(this.work.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), -s.turn)); this.mark.scale.set(1, 1, Math.max(1, s.b / 0.014))
    let high = punching && (q.hole?.depth ?? 0) >= 1 ? 0.16 : 0.085, tip = 0.32
    if (this.swing >= 0) {
      this.swing += dt; const t = this.swing, A = calm ? 0.01 : 0.13, B = A + 0.075
      if (t < A) { high = lerp(0.085, 0.15, ease(t / A)); tip = lerp(0.32, 0.55, t / A) } else if (t < B) { const f = (t - A) / (B - A); high = 0.15 * (1 - f * f); tip = 0.55 * (1 - f * f) } else { if (!this.hit) { this.hit = true; this.land(k, top) } const f = clamp((t - B) / 0.2); high = 0.085 * ease(f); tip = 0.32 * ease(f) }
      if (this.swing > B + 0.2) { this.swing = -1; if (this.queued) { this.queued = false; this.strike() } }
    }
    const hint = this.step === 'bend' ? v(0.34, 0, -0.94) : punching ? v(1, 0, 0.05) : v(0.86, 0.03, 0.5) /* the handle runs out at the side of the picture */, z = hint.addScaledVector(n, -hint.dot(n)).normalize(), x = n.clone().cross(z), Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, z)); Q.multiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), -tip * 0.8)); this.hammer.quaternion.copy(Q); this.hammer.position.copy(top).addScaledVector(n, high)
  }
  private land(k: number, at: THREE.Vector3) {
    const q = this.iron.q, heat = this.step === 'punch' && q.hole ? q.t[q.hole.slice] : R.heatAt(q, this.mm, R.farEnd(this.step)), crust = q.scale[k], through = q.hole?.depth === 1, b = R.strike(q, this.step, this.mm, this.turned); if (b.kind === 'done' && (through || this.step !== 'punch')) { this.said = 'done'; noise.anvil(0.1, this.step); return }
    this.tally.blows++; if (b.kind === 'cold') this.tally.cold++; this.said = b.kind; this.reshape(); this.shake = 1 - b.soft * 0.6; noise.anvil(b.soft, this.step); if (still()) return
    if (heat > 900) this.burst(at, Math.round(8 + 26 * R.smooth(950, 1250, heat)), heat, 1); const n = Math.round((3 + 13 * crust) * R.smooth(560, 900, heat)); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, w = 0.25 + Math.random() * 0.8; this.flakes.add(at.clone().add(v(Math.cos(a) * 0.012, -0.003, Math.sin(a) * 0.01)), [Math.cos(a) * w, 0.2 + Math.random() * 0.8, Math.sin(a) * w], heat - 120 - Math.random() * 200, 0.0011 + Math.random() * 0.0025) }
  }
  private burst(at: THREE.Vector3, n: number, heat: number, force: number) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, w = (0.5 + Math.random() * 2.3) * force; this.sparks.add(at.clone().add(v(Math.cos(a) * 0.012, 0, Math.sin(a) * 0.012)), [Math.cos(a) * w, 0.1 + Math.random() * Math.random() * 2.2 * force, Math.sin(a) * w], heat - 60 + Math.random() * 220) } }
  /** The end: the hook on its nail, and a lantern if it can hold one. */
  private hang(dt: number, calm: boolean) {
    const on = this.place === 'wall', q = this.iron.q, holds = R.holds(q); this.nail.visible = on; this.lamp.visible = on && holds; if (!on) { this.rock = 0.34; return }
    const h = this.bar.at(q.hole?.slice ?? q.l.length - 8), p = v(h.x, h.y - h.a / 2, 0).applyMatrix4(this.work.matrixWorld); this.nail.position.copy(p); if (!holds) return
    let k = q.l.length - 1; while (k > 0 && this.bar.at(k).turn < Math.PI / 2) k--; const s = this.bar.at(k), low = v(s.x - s.a / 2 - 0.0016, s.y, s.z).applyMatrix4(this.work.matrixWorld); low.z = Math.max(low.z, 0.034); this.lamp.position.copy(low); this.rock *= Math.exp(-dt * 0.55); this.lamp.rotation.set(0, 0, calm ? 0 : this.rock * 0.5 * Math.cos(this.time * 5.6))
  }
  /** The picture to keep has the whole width to itself: no bench stands beside it. */
  save() { const s = this.stage, was = s.inset; s.inset = { x: 0, y: 0 }; s.fit(); this.look(true); const kept = s.save('hook'); s.inset = was; s.fit(); this.look(true); return kept }
  dispose() { if (latest === this) latest = null; noise.hush(); const c = this.stage.canvas; c.removeEventListener('pointermove', this.moved); c.removeEventListener('pointerdown', this.pressed); for (const k of ['pointerup', 'pointercancel', 'pointerleave'] as const) c.removeEventListener(k, this.lifted); drop(this.stage.scene); this.bar.dispose(); this.glow.dispose(); this.w.dispose(); this.stage.dispose() }
}
