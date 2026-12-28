/** The wire drawer's bench on the screen: the pin with the file, the drawplate in its vise, the charcoal with the flame, the twisting hook, the steel block, and the leaf. rules.ts says what happens, leaf.ts what is drawn. */
import * as THREE from 'three'
import { clamp, drop, ease, lerp, Stage, still, studio } from '../kit'
import { bloom, world, type SkinName } from '../strike/shade'
import { block, join, rod, turned } from '../strike/shapes'
import * as L from './leaf'
import * as R from './rules'
import { flame, ground, jewel, pane, RING, TINT, tone, timber } from './shade'
import * as S from './shapes'
import { noise } from './sounds'

type V = S.V
export type Place = 'pin' | 'plate' | 'coal' | 'twist' | 'block' | 'pad' | 'light'
export type Said = 'turn' | 'blunt' | 'wide' | 'dry' | 'snap' | 'stuck' | 'through' | 'frame' | 'pointed' | 'softened' | 'melted' | 'broke' | 'thin' | 'full' | 'loose' | 'crowded' | 'lost'
export interface View { step: R.Step; place: Place; metal: R.Metal; feel: R.Feel; hole: number; next: number; d: number; l: number; framed: boolean; wax: number; pointed: number; pull: number; need: number; bears: number; ran: number; glow: R.Glow; soft: number; twist: number; flat: number; fill: number[]; cell: number; joined: number; holding: boolean; enough: boolean; busy: boolean; said: Said | null; tally: R.Tally; done: boolean }
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), UP = v(0, 1, 0), MM = 0.001, TAU = Math.PI * 2
const AT: Record<Place, number> = { pin: -0.62, plate: 0, coal: 0.55, twist: 1.05, block: 1.5, pad: 1.95, light: 6 }
const PIN = 0.04, COAL = 0.034, BLOCK = 0.026, PAD = 0.012, COIL = 0.023, GRAINS = 34, HANG = 1.2
let latest: WireScene | null = null
const setLatest = (s: WireScene) => { latest = s }
/** The running game, for the script that plays and draws it. */
export const running = () => latest

const SHOTS: Record<Place, { from: V; at: V; wide: number; tall: number }> = {
  pin: { from: [0.22, 0.62, 1], at: [0.034, PIN, 0.003], wide: 0.056, tall: 0.044 }, plate: { from: [-0.66, 0.36, 0.86], at: [0, 0.103, 0.012], wide: 0.19, tall: 0.115 }, coal: { from: [-0.12, 0.72, 1], at: [-0.008, COAL + 0.004, -0.004], wide: 0.14, tall: 0.108 },
  twist: { from: [-0.08, 0.62, 1], at: [0.001, 0.072, 0], wide: 0.106, tall: 0.07 }, block: { from: [-0.3, 0.6, 1], at: [0.002, BLOCK + 0.01, 0], wide: 0.118, tall: 0.08 }, pad: { from: [0.04, 1.3, 0.72], at: [0.002, PAD, 0.001], wide: 0.082, tall: 0.069 }, light: { from: [0.05, 0.02, 1], at: [0, HANG - 0.0326, 0], wide: 0.062, tall: 0.081 },
}
export class WireScene {
  readonly stage: Stage; onChange: () => void = () => {}
  w = R.fresh(); step: R.Step = 'point'; place: Place = 'pin'; side = 0; hole = 0; pull = R.grip(); heat = R.heatOf(RING); tally = R.none(); twist = 0; flat = R.flatOf(); spot = 0; fill = new Array<number>(L.CELLS).fill(0); cell = 0; joint = R.heatOf(L.CELLS); scale = 1; ease = false; holding = false; done = false
  /** 0 to 1 on the way to another place; and the hammer or the file, seconds since it set off, -1 at rest. */
  go = 1; swing = -1
  private world = world(); private tone = tone(); private glow: ReturnType<typeof bloom>; private flame: ReturnType<typeof flame>; private key: THREE.SpotLight; private fillLight: THREE.HemisphereLight
  private rod: S.Cord; private rodMesh: THREE.Mesh; private back = new S.Cord(); private backMesh: THREE.Mesh; private front = new S.Cord(); private frontMesh: THREE.Mesh; private coil = new S.Cord(); private coilMesh: THREE.Mesh; private strands = [new S.Cord(), new S.Cord()]; private strandMesh: THREE.Mesh[]; private band = new S.Cord(); private bandMesh: THREE.Mesh; private rest = new S.Cord(); private restMesh: THREE.Mesh
  private file = new THREE.Group(); private tongs: THREE.Mesh; private wax: THREE.Mesh; private mark: THREE.Mesh; private hook = new THREE.Group(); private hammer = new THREE.Group(); private pipe: THREE.Mesh; private leaf = new THREE.Group(); private frame: THREE.Mesh[] = []; private scrolls: { cord: S.Cord; mesh: THREE.Mesh }[] = []; private grains: THREE.InstancedMesh; private tweezers: THREE.Mesh; private string: THREE.Mesh; private balls: THREE.Mesh
  private time = 0; private from: Place = 'pin'; private eye = { from: v(0, 0, 0), at: v(0, 0, 0) }; private was = { from: v(0, 0, 0), at: v(0, 0, 0) }; private hit = false; private queued = false; private roll = 0; private poke = 1; private jump = 0; private waxing = 1; private said: Said | null = null; private last = ''; private hand: number | null = null; private grab: { x: number; y: number } | null = null; private wander = 0; private near = v(0, 0, 0); private aimed = false; private spin = 0; private spun = 0; private click = 0; private dim = 1; private drawn = ''; private fresh = true
  constructor(host: HTMLElement, label: string) {
    const st = (this.stage = new Stage(host, { shadows: true, label })), scene = st.scene; setLatest(this); this.glow = bloom(st); st.resized = () => { this.glow.fit(); if (this.go >= 1) this.look(true) }; this.glow.fit(); this.flame = flame(this.world)
    scene.background = new THREE.Color(0.011, 0.0095, 0.0085); scene.environment = studio(st.renderer); scene.environmentIntensity = 0.9
    const key = (this.key = new THREE.SpotLight('#ffe6c6', 9, 6, 0.3, 0.75, 2)); key.castShadow = true; key.shadow.mapSize.set(st.low ? 1024 : 2048, st.low ? 1024 : 2048); key.shadow.camera.near = 0.3; key.shadow.camera.far = 3; key.shadow.bias = -0.00012; key.shadow.normalBias = 0.0003; key.shadow.radius = 3.5; scene.add(key, key.target); this.fillLight = new THREE.HemisphereLight('#cdb89c', '#5a4334', 0.8); scene.add(this.fillLight); const cool = new THREE.DirectionalLight('#e6e6e4', 0.3); cool.position.set(3, 2, -2); scene.add(cool)
    const put = (g: THREE.BufferGeometry, m: SkinName | THREE.Material, to: THREE.Object3D = scene, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, typeof m === 'string' ? this.world.skin(m) : m); q.castShadow = q.receiveShadow = true; q.position.set(x, y, z); to.add(q); return q }
    const bright = pane(st.renderer), scratch = ground(); scratch.repeat.set(8, 8); scratch.offset.set(0.5, 0.5); this.bright = bright
    const wire = (c: S.Cord, o: Parameters<typeof jewel>[2] = {}, to: THREE.Object3D = scene) => { const m = put(c.geometry, jewel(this.world, this.tone, o), to); (m.material as THREE.MeshStandardMaterial).envMap = bright; m.frustumCulled = false; return m }, steel = (color: string, roughness: number) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 1, envMap: bright, envMapIntensity: 0.8, bumpMap: scratch, bumpScale: 0.6 })
    /* The skins of Strike are made for things ten times as large and read their grain from the thing's own measures: here the thing is made larger and shown smaller. */
    const fine = (q: THREE.Mesh, k: number) => { q.geometry.scale(k, k, k); q.scale.setScalar(1 / k); return q }
    const paint = (color: string, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), copper = paint('#c4703f', 0.34, 1), brass = paint('#c79a4b', 0.3, 1); copper.envMap = brass.envMap = bright
    // the bench: boards that run along it, and the dusk of the room far behind
    const oak = timber(this.world, { along: 'y', pale: 0x9a7350, deep: 0x4e3423, rough: 0.6, worn: 0.42 }), beech = (along: 'x' | 'y' | 'z') => timber(this.world, { along, pale: 0x9f774f, deep: 0x66412a, rough: 0.55, worn: 0.16 })
    for (let i = 0; i < 4; i++) { const plank = block(0.196, 3.6, 0.05, 0.002); plank.translate(i * 0.31, i * 0.83, 0); const b = put(plank, oak, scene, 0.7 + i * 0.83, -0.025, 0.3 - i * 0.2 + i * 0.31); b.rotation.set(-Math.PI / 2, 0, Math.PI / 2, 'YXZ'); b.position.y = -0.0251 - (i % 2) * 0.0006 }
    const wall = put(new THREE.PlaneGeometry(7, 3), new THREE.MeshBasicMaterial({ map: this.dusk('#4a382a', '#15100c') }), scene, 0.7, 0.6, -1.2); wall.castShadow = wall.receiveShadow = false
    const cloth = put(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: this.dusk('#5b4c40', '#0d0b0a') }), scene, AT.light, HANG - 0.02, -0.6); cloth.castShadow = cloth.receiveShadow = false
    // the pin and the file
    const pin = put(S.pin(), beech('z'), scene, AT.pin, PIN, 0); pin.rotation.y = Math.PI / 2; put(block(0.05, PIN - 0.03, 0.05, 0.002), beech('y'), scene, AT.pin, (PIN - 0.03) / 2, 0)
    const F = S.fileTool(); put(F.body, new THREE.MeshStandardMaterial({ color: '#8d8a86', metalness: 1, roughness: 0.46, bumpMap: this.teeth(), bumpScale: 1.4 }), this.file); put(F.haft, beech('x'), this.file); put(F.ferrule, brass, this.file); scene.add(this.file)
    this.rod = new S.Cord(); this.rodMesh = wire(this.rod)
    // the plate in its vise
    const vise = S.vise(), P = S.plate(); fine(put(vise.iron, 'iron'), 2.6); put(vise.copper, copper); fine(put(P.body, 'steel'), 2.2); put(P.cups, steel('#d8d4cd', 0.2)); put(P.dark, new THREE.MeshBasicMaterial({ color: '#030202' })).castShadow = false
    const nums = new THREE.PlaneGeometry(S.PLATE.long, S.PLATE.long / 16), num = put(nums, new THREE.MeshStandardMaterial({ map: S.numbers(), transparent: true, roughness: 0.6, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }), scene, 0, S.PLATE.y - 0.0092, S.PLATE.thick / 2 + 0.0001); num.castShadow = false
    const tri = new THREE.ConeGeometry(0.0016, 0.0042, 3); tri.rotateX(Math.PI); this.mark = put(tri, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 0.55, 0.3) })); this.mark.castShadow = false
    this.tongs = fine(put(S.drawTongs(), 'iron'), 2.6); const cake = block(0.017, 0.013, 0.012, 0.0028); this.wax = put(cake, new THREE.MeshPhysicalMaterial({ color: '#d39a35', roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5, emissive: '#3a2004', emissiveIntensity: 0.35 })); this.backMesh = wire(this.back); this.frontMesh = wire(this.front)
    const peg = put(turned([[0, 0], [0.006, 0.001], [0.0068, 0.006], [0.0058, 0.012], [0.0058, 0.05], [0.0072, 0.054], [0, 0.056]], 28), beech('y'), scene, 0.02, 0.1505, -0.115); peg.rotation.set(Math.PI / 2, 0, 0.5); const post = put(block(0.02, 0.17, 0.02, 0.002), beech('y'), scene, 0.02, 0.085, -0.125); post.rotation.y = -0.4
    // charcoal on its tile, the bowl of water, the pipe
    const c = AT.coal, coal = block(0.105, 0.024, 0.088, 0.004); put(coal, timber(this.world, { along: 'x', pale: 0x383b40, deep: 0x15171a, rough: 0.66, worn: 0.1, char: true }), scene, c, COAL - 0.012, 0); fine(put(block(0.15, 0.01, 0.13, 0.002), 'lime', scene, c, 0.005, 0), 2.4)
    const B = S.bowl(0.038); put(B.shell, copper, scene, c - 0.105, 0.0002, -0.072); const water = new THREE.CircleGeometry(B.wide, 48); water.rotateX(-Math.PI / 2); put(water, new THREE.MeshStandardMaterial({ color: '#4e6064', roughness: 0.07, metalness: 0.75, envMap: bright, envMapIntensity: 0.55, bumpMap: scratch, bumpScale: 0.05 }), scene, c - 0.105, B.water, -0.072).castShadow = false; this.coilMesh = wire(this.coil, { where: 'ring' }); this.coilMesh.rotation.x = -Math.PI / 2; this.coilMesh.position.set(c, COAL + 0.0012, 0); this.pipe = put(S.pipe(), brass); scene.add(this.flame.mesh)
    // the twisting: a small vise at the left, the hook at the right
    const small = S.vise(0.026, 0.0016), t = AT.twist; fine(put(small.iron, 'iron', scene, t - 0.075), 2.6); put(small.copper, copper, scene, t - 0.075); const H = S.hook(); put(H.steel, steel('#c9c5be', 0.25), this.hook); put(H.wood, beech('x'), this.hook); scene.add(this.hook); this.strandMesh = this.strands.map((s) => wire(s)); this.restMesh = wire(this.rest)
    // the steel block and the small hammer
    put(block(0.112, BLOCK, 0.07, 0.0022), steel('#b4b1ac', 0.3), scene, AT.block, BLOCK / 2, 0); const K = S.smallHammer(); put(K.head, steel('#b5b1ab', 0.2), this.hammer); put(K.haft, beech('x'), this.hammer); scene.add(this.hammer); this.bandMesh = wire(this.band, { rope: 0.8 })
    // the pad, the leaf, the tweezers
    put(block(0.125, 0.15, PAD, 0.002), new THREE.MeshStandardMaterial({ color: '#1d2023', roughness: 0.82 }), scene, AT.pad, PAD / 2, 0).rotation.x = -Math.PI / 2; scene.add(this.leaf); for (let i = 0; i < 7; i++) this.frame.push(wire(new S.Cord(), { where: 'leaf' }, this.leaf)); for (let i = 0; i < L.CELLS; i++) { const cord = new S.Cord(); this.scrolls.push({ cord, mesh: wire(cord, { rope: 0.75, where: 'leaf' }, this.leaf) }) }
    const g = new THREE.TetrahedronGeometry(0.00021); this.grains = new THREE.InstancedMesh(g, paint('#d8d2c6', 0.5, 0.5), GRAINS * L.CELLS); this.grains.frustumCulled = false; this.leaf.add(this.grains); this.balls = put(join([0, 1, 2].map((i) => { const b = new THREE.SphereGeometry(0.00105 - i * 0.00012, 24, 18); b.translate([0, 0.0019, -0.0018][i], [0.0006, -0.0008, -0.0006][i], 0.0011); return b })), new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.16, envMap: bright }), this.leaf)
    this.tweezers = put(S.tweezers(), steel('#c2beb8', 0.24)); this.tweezers.scale.setScalar(0.55); this.ring = put(new THREE.TorusGeometry(0.0017, 0.00032, 12, 40), new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.16, envMap: bright }), scene, AT.light, HANG + 0.0008, 0); this.ring.rotation.y = 1.1; this.string = put(rod([[0, 0, 0], [0.0004, 0.06, 0], [0, 0.2, 0]], 0.00035, 8), paint('#6d2a22', 0.85))
    // what else lies about: rings of wire and a cake of wax
    for (const [x, z, r, n, y] of [[-0.42, -0.19, 0.045, 7, 0], [0.24, -0.22, 0.036, 9, 0], [0.33, -0.17, 0.028, 5, 0], [1.17, -0.17, 0.034, 8, 0], [1.72, -0.14, 0.034, 6, 0]] as const) { const q = new S.Cord(); q.set(this.loops(n, r, 0.0011, 0.004), { up: UP, half: () => [0.00055, 0.00055], sides: 7 }); wire(q).position.set(x, y + 0.001, z) }
    put(cake.clone(), this.wax.material as THREE.Material, scene, 0.13, 0.0066, -0.1).rotation.y = 0.6
    this.look(true); this.shape(); st.tick = (dt) => this.tick(dt); st.paint = () => { this.tone.uPoint.value = 2 / (st.camera.projectionMatrix.elements[5] * st.renderer.domElement.height); this.glow.paint(this.time) }
    const e = st.canvas; e.addEventListener('pointermove', this.moved); e.addEventListener('pointerdown', this.pressed); for (const k of ['pointerup', 'pointercancel'] as const) e.addEventListener(k, this.lifted)
  }
  private teeth() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; x.fillStyle = '#888'; x.fillRect(0, 0, 64, 64); for (const [s, a] of [['#222', 1], ['#eee', -1]] as const) { x.strokeStyle = s; x.lineWidth = 3; for (let i = -64; i < 128; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 64 * a, 64); x.stroke() } } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(110, 110); t.anisotropy = 8; return t }
  private bright: THREE.Texture; private ring: THREE.Mesh
  /** A backdrop that is lighter in its middle. */
  private dusk(a: string, b: string) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!, g = x.createRadialGradient(128, 118, 4, 128, 128, 128); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
  /** Rings of wire lying on each other, a little untidy, round the upright axis. */
  private loops(n: number, r: number, d: number, loose = 0.0016): V[] { const l: V[] = [], m = Math.max(8, Math.round(n * 40)); for (let i = 0; i <= m; i++) { const a = (i / m) * n * TAU, k = Math.floor(a / TAU), f = a / TAU - k, seat = (q: number) => [Math.sin(q * 2.4) * loose, Math.floor(q / 3) * d * 0.9 + (q % 3) * d * 0.25] as const, A = seat(k), B = seat(k + 1), R0 = r + lerp(A[0], B[0], ease(f)); l.push([Math.cos(a) * R0, lerp(A[1], B[1], ease(f)) + d / 2, Math.sin(a) * R0]) } return l }

  /* ---- what the hand does */
  private moved = (e: PointerEvent) => { if (this.place === 'light' && this.grab) { this.spun += (e.clientX - this.grab.x) * 0.012; this.grab.x = e.clientX; this.stage.invalidate(); return } if (this.place === 'coal' || this.place === 'pad') this.aim(e); if (this.grab && this.place === 'plate') { this.hand = this.reach(e); this.stage.invalidate() } if (this.place === 'block' && this.go >= 1) { this.point(e); this.stage.invalidate() } }
  /** How hard a drag pulls: a third of the free picture is as much as soft wire bears. */
  private reach(e: PointerEvent) { const g = this.grab!, o = this.stage.open; return clamp(((e.clientX - g.x) * 0.92 + (e.clientY - g.y) * 0.4) / (Math.min(o.w, o.h * 1.3) * 0.36), 0, 1.6) }
  private pressed = (e: PointerEvent) => {
    if (e.button > 0 || this.go < 1) return; const s = this.stage; s.canvas.focus({ preventScroll: true }); s.canvas.setPointerCapture?.(e.pointerId)
    if (this.place === 'plate') { const p = s.ndc(e), a = v(0, 0, 0); let best = 24, k = -1; for (let i = 0; i < R.HOLES.length; i++) { a.set(S.holeX(i), S.PLATE.y, 0.004).project(s.camera); const q = Math.hypot(((a.x - p.x) * s.w) / 2, ((a.y - p.y) * s.h) / 2); if (q < best) { best = q; k = i } } if (k >= 0 && k !== this.hole) { this.choose(k); return } this.grab = { x: e.clientX, y: e.clientY }; this.hand = 0; this.hold(true) }
    else if (this.place === 'pin') this.strike(); else if (this.place === 'block') { this.point(e); this.strike(false) }
    else if (this.place === 'pad') { const k = this.under(e); if (k >= 0) this.cell = k; this.hold(true) } else if (this.place === 'coal') { this.aim(e); this.aimed = true; this.hold(true) } else if (this.place === 'light') this.grab = { x: e.clientX, y: e.clientY }; else this.hold(true)
  }
  private lifted = () => { this.grab = null; this.aimed = false; if (this.place !== 'light') this.hold(false) }
  private ray(e: PointerEvent, y: number) { const r = new THREE.Raycaster(); r.setFromCamera(this.stage.ndc(e), this.stage.camera); const o = r.ray.origin, d = r.ray.direction, t = (y - o.y) / d.y; return v(o.x + d.x * t, y, o.z + d.z * t) }
  private aim(e: PointerEvent) { if (this.place === 'coal') this.near.copy(this.ray(e, COAL)) }
  private under(e: PointerEvent) { const p = this.leaf.worldToLocal(this.ray(e, PAD + 0.0006)); let best = 0.013 * this.scale, k = -1; L.cells.forEach((c, i) => { const d = Math.hypot(p.x - c.at[0] * MM * this.scale, p.y - c.at[1] * MM * this.scale); if (d < best) { best = d; k = i } }); return k }
  private point(e: PointerEvent) { this.spot = clamp(Math.round(((this.ray(e, BLOCK).x - AT.block) / 0.08 + 0.5) * R.PLACES - 0.5), 0, R.PLACES - 1) }
  /** The metal of the rod, as long as nothing has been done to it. */
  choice(m: R.Metal) { if (!this.untouched) return; this.w = R.fresh(m); this.shape(); this.tell(); this.stage.invalidate() }
  get untouched() { return this.step === 'point' && this.w.faces.every((f) => f === 0) }
  /** A key, a button or a finger is held: pull, blow the flame, twist, or wind. */
  hold(on: boolean) {
    if (on && (this.go < 1 || this.done || this.holding)) return; if (!on && !this.holding) { this.hand = null; return } this.holding = on; if (!on) this.hand = null
    if (this.place === 'plate' && on) { const f = R.fits(this.w, this.hole); this.said = f === 'fits' ? (this.w.wax < 0.1 ? 'dry' : null) : f; if (f !== 'fits' || this.poke < 1) { this.holding = false; this.hand = null } else { this.pull.want = 0 } }
    else if (this.place === 'coal') { noise.flame(on); if (on) this.said = null } else if (this.place === 'pad' && !on) this.lay(); else if (this.place === 'pad') { this.said = null; if (this.fill[this.cell] >= R.MOST) this.holding = false } else if (this.place === 'twist' && on) this.said = null; else if (this.place === 'pin' || this.place === 'block') this.holding = false
    this.tell(); this.stage.invalidate()
  }
  /** The scroll is let go: it lies as it lies, and the hand goes on to an opening that is not full yet. */
  private lay() { const l = R.lieOf(this.fill[this.cell]); if (l === 'empty') return; this.said = l; if (l !== 'full') return; const n = this.fill.findIndex((f, i) => R.lieOf(f) === 'empty' && i >= 0); if (n >= 0) this.cell = n }
  /** Takes the scroll out again. */
  takeOut() { if (this.place !== 'pad' || this.go < 1) return; this.holding = false; this.fill[this.cell] = 0; this.joint.soft[this.cell] = this.joint.gone[this.cell] = false; this.said = null; this.shape(); this.tell(); this.stage.invalidate() }
  choose(k: number) { if (this.go < 1 || this.holding) return; if (this.place === 'plate') { this.hole = clamp(k, 0, R.HOLES.length - 1); this.pull = R.grip(); const f = R.fits(this.w, this.hole); this.said = f === 'fits' ? null : f; this.poke = 0 } else if (this.place === 'pad') { this.cell = (k + L.CELLS) % L.CELLS; this.said = null } else if (this.place === 'block') this.spot = clamp(k, 0, R.PLACES - 1); this.tell(); this.stage.invalidate() }
  /** The arrow keys. */
  nudge(d: number) { this.choose((this.place === 'plate' ? this.hole : this.place === 'pad' ? this.cell : this.spot) + d) }
  rub() { if (this.place !== 'plate' || this.go < 1 || this.holding) return; R.rub(this.w); this.waxing = still() ? 1 : 0; this.said = null; noise.wax(); this.tell(); this.stage.invalidate() }
  repoint() { if (this.place !== 'plate' || this.go < 1 || this.holding) return; R.point(this.w); this.pull = R.grip(); this.poke = 0; this.said = 'pointed'; noise.file(); this.tell(); this.stage.invalidate() }
  /** One stroke of the file, or one blow of the small hammer; the hammer goes on along the thread by itself. */
  strike(onward = true) { if (this.go < 1 || (this.place !== 'pin' && this.place !== 'block')) return; if (this.swing >= 0) { this.queued = true; return } this.swing = 0; this.hit = false; this.onward = onward; this.stage.invalidate() }
  private onward = true
  turn() { if (this.place !== 'pin' || this.go < 1) return; this.side = (this.side + 1) % 4; this.said = null; noise.tap(); this.tell(); this.stage.invalidate() }
  toFire() { if (this.go < 1 || this.holding || (this.place !== 'plate' && this.place !== 'twist')) return; this.heat = R.heatOf(RING); this.tally.heats++; this.to('coal') }
  /** Out of the flame into the water, and back to the work. */
  water() { if (this.go < 1 || this.place !== 'coal' || this.step === 'solder') return; this.hold(false); const melted = this.heat.gone.some(Boolean); if (R.hottest(this.heat) > 90) noise.quench(); R.quench(this.w, this.heat); if (this.step === 'draw') { this.pull = R.grip(); this.poke = 0 } this.to(this.step === 'draw' ? 'plate' : this.step === 'twist' ? 'twist' : 'block'); this.said = melted ? 'lost' : 'softened'; this.shape(); this.tell() }
  private to(p: Place) { this.hold(false); this.from = this.place; this.was = { from: this.eye.from.clone(), at: this.eye.at.clone() }; this.place = p; this.go = still() ? 1 : 0; this.said = null; this.swing = -1; this.queued = false; this.fresh = true; this.shape(); if (still()) this.look(true); this.tell(); this.stage.invalidate() }
  get enough(): boolean { const s = this.step; return s === 'point' ? R.pointed(this.w) >= 1 : s === 'draw' ? this.place === 'plate' && R.fine(this.w) : s === 'twist' ? this.place === 'twist' && this.twist >= 0.6 : s === 'flatten' ? this.place === 'block' && R.flatEnough(this.flat) : s === 'fill' ? this.fill.every((f) => f >= R.SOME) : this.joint.soft.every((q, i) => q && !this.joint.gone[i]) }
  next() {
    if (this.go < 1 || this.done || !this.enough) return; const s = this.step; this.holding = false
    if (s === 'point') { this.step = 'draw'; this.hole = 0; this.pull = R.grip(); this.to('plate') } else if (s === 'draw') { this.step = 'twist'; this.twist = 0; this.to('twist') }
    else if (s === 'twist') { R.twistDone(this.w); this.step = 'flatten'; this.heat = R.heatOf(RING); this.tally.heats++; this.to('coal') }
    else if (s === 'flatten') { this.step = 'fill'; this.scale = L.scaleFor(R.cordOf(this.w), this.thick); this.build(); this.cell = 0; this.to('pad') } else if (s === 'fill') { this.step = 'solder'; this.to('coal') } else { this.done = true; this.to('light'); noise.done() }
  }
  /** Something has melted on the leaf: back to the pad with it. */
  mend() { if (this.step !== 'solder' || this.go < 1 || this.done) return; this.step = 'fill'; const k = this.joint.gone.findIndex(Boolean); this.joint.t.fill(R.ROOM); this.joint.gone.forEach((g, i) => { if (g) { this.fill[i] = 0; this.joint.gone[i] = this.joint.soft[i] = false } }); if (k >= 0) this.cell = k; this.to('pad') }
  again() { const m = this.w.metal; this.w = R.fresh(m); this.step = 'point'; this.done = false; this.led = [0, 4]; this.side = this.hole = this.twist = this.cell = this.spot = 0; this.pull = R.grip(); this.tally = R.none(); this.flat = R.flatOf(); this.fill.fill(0); this.joint = R.heatOf(L.CELLS); this.to('pin') }
  get thick() { return L.thickOf(this.w.d, R.meanOf(this.flat)) }
  view(): View {
    const w = this.w, q = (n: number, k = 50) => Math.round(n * k) / k, onLeaf = this.step === 'solder', h = onLeaf ? this.joint : this.heat
    return { step: this.step, place: this.place, metal: w.metal, feel: R.feelOf(w), hole: this.hole, next: R.nextHole(w), d: w.d, l: w.l, framed: !!w.frame, wax: q(w.wax, 10), pointed: R.pointed(w), pull: q(this.pull.f), need: q(Math.min(1.5, R.needs(w, this.hole))), bears: q(R.bears(w, this.ease)), ran: q(this.pull.s, 20), glow: R.glowOf(onLeaf ? R.hottest(h) : h.t.reduce((s, t) => s + t, 0) / RING, w.metal), soft: q(R.softShare(h), 24), twist: q(this.twist), flat: q(clamp((1 - R.meanOf(this.flat)) / (1 - R.FLAT))), fill: this.fill.map((f) => q(f, 20)), cell: this.cell, joined: this.joint.soft.filter((s, i) => s && !this.joint.gone[i]).length, holding: this.holding, enough: this.enough, busy: this.go < 1, said: this.said, tally: { ...this.tally }, done: this.done }
  }
  private tell() { const k = JSON.stringify(this.view()); if (k !== this.last) { this.last = k; this.onChange() } }

  /* ---- where things are */
  private here(p: Place) { return this.place === p || (this.go < 0.98 && this.from === p) }
  /** What stands on the picture only at its own place, and the wire in all its bodies. */
  private shape() {
    this.tone.uTint.value.setRGB(...TINT[this.w.metal]); for (const m of [this.balls, this.ring]) (m.material as THREE.MeshStandardMaterial).color.setRGB(...TINT[this.w.metal]); this.pinned(); this.ringed(); this.twisted(); this.beaten(); if (this.step === 'fill' || this.step === 'solder' || this.done) this.scrolls.forEach((_, i) => this.wound(i)); this.drawn = ''; this.threaded()
  }
  private pinned() { const l: V[] = []; for (let i = 0; i <= 40; i++) l.push([-0.155 + 0.2 * (i < 12 ? (i / 12) * 0.88 : 0.88 + ((i - 12) / 28) * 0.12), 0, 0]); const f = this.w.faces, r = R.ROD.d * MM * 0.5; this.rod.set(l, { up: UP, sides: 16, half: (_, mm) => { const t = R.smooth(176, 200, mm); return [r * (1 - 0.34 * t * (f[1] + f[3])), r * (1 - 0.34 * t * (f[0] + f[2]))] } }) }
  private ringed() { const d = this.w.d * MM, n = clamp(this.w.l / (COIL * TAU * 1000), 1.2, 13); const l = this.loops(n, COIL, d, Math.min(0.0016, 0.4 * MM + d * 0.6)).map(([x, y, z]): V => [x, -z, y]); this.coil.set(l, { up: v(0, 0, 1), half: () => [d / 2, d / 2], sides: 8 }) }
  /** Behind the plate the wire that waits, before it what has come through. */
  private threaded() {
    const w = this.w, x = S.holeX(this.hole), s = this.pull.s, d = w.d * MM, key = `${this.hole} ${w.d} ${w.l.toFixed(1)} ${s.toFixed(3)} ${this.poke.toFixed(2)} ${w.tip}`; if (key === this.drawn) return; this.drawn = key; const y = S.PLATE.y, ok = R.fits(w, this.hole) === 'fits', left = (w.l * (1 - s) * MM), draw = lerp(0.03, 0, ease(this.poke))
    const l: V[] = []; if (d > 0.0014) for (let i = 0; i <= 16; i++) l.push([x, y - 0.012 * (i / 16) ** 2, -draw - left * (i / 16)])
    else { // it comes off a ring that hangs on the peg
      const r = 0.031, C = [0.0075, y + 0.0205, -0.092] as const, U = [0.83, 0, 0.55] as const, a0 = -1.75, on = (a: number, q: number): V => [C[0] + U[0] * Math.cos(a) * q, C[1] + Math.sin(a) * q, C[2] + U[2] * Math.cos(a) * q], n = clamp((left - 0.05) / (TAU * r), 0.12, 14), m = Math.ceil(n * 36), A: V = [x, y, -draw], B = on(a0, r), ta = [0, 0, -0.07], tb = [U[0] * Math.sin(a0) * -0.055 * -1, Math.cos(a0) * -0.055 * -1, U[2] * Math.sin(a0) * -0.055 * -1]
      for (let i = 0; i < 14; i++) { const t = i / 14, h1 = 2 * t ** 3 - 3 * t * t + 1, h2 = t ** 3 - 2 * t * t + t, h3 = 1 - h1, h4 = t ** 3 - t * t; l.push([0, 1, 2].map((k) => A[k] * h1 + ta[k] * h2 + B[k] * h3 + tb[k] * h4) as V) }
      const turn = s * 5; for (let i = 0; i <= m; i++) { const a = a0 - (i / m) * n * TAU, k = i / 36 + turn, q = r + Math.sin(k * 2.1) * 0.0009 * Math.min(1, i / 18), z = (Math.sin(k * 1.3) * 0.0017) * Math.min(1, i / 18), p = on(a, q); l.push([p[0] - 0.55 * z, p[1], p[2] + 0.83 * z]) }
    }
    this.back.set(l, { up: v(-0.55, 0.12, 0.83).normalize(), half: () => [d / 2, d / 2], sides: 8 })
    const to = R.HOLES[this.hole] * MM, out = this.out, f: V[] = []; if (ok) for (let i = 0; i <= 14; i++) f.push([x, y, -0.002 + (out + 0.002) * (i < 6 ? (i / 6) * 0.6 : 0.6 + ((i - 6) / 8) * 0.4)]); const all = (out + 0.002) * 1000, tip = Math.min(w.tip, R.HOLES[this.hole]) * MM * 0.5; this.front.set(f, { up: UP, sides: 10, half: (_, mm) => { const r = lerp(to / 2, tip * 0.72, R.smooth(all - 17, all, mm)); return [r, r] } })
  }
  /** How far the point stands out before the plate. */
  private get out() { return S.PLATE.thick / 2 + 0.019 * ease(this.poke) + this.pull.s * Math.min(0.34, longer(this.w, this.hole)) }
  private twisted() {
    const d = this.w.d * MM, t = this.twist, n = t * 30, gap = lerp(0.0021, d * 0.5, R.smooth(0, 0.3, t)), a = AT.twist - 0.049, b = AT.twist + 0.018, m = Math.max(40, Math.ceil(n * 12)); this.strands.forEach((c, k) => { const l: V[] = []; for (let i = 0; i <= m; i++) { const u = i / m, end = Math.min(1, u * 14, (1 - u) * 14), g = Math.max(d * 0.5, gap * (0.35 + 0.65 * end)), w = u * n * TAU + k * Math.PI ; l.push([lerp(a, b, u), 0.0765 + Math.cos(w) * g - 0.0016 * Math.sin(u * Math.PI) * (1 - R.smooth(0, 0.3, t)), Math.sin(w) * g]) } c.set(l, { up: v(0, 1, 0), half: () => [d / 2, d / 2], sides: 8 }) })
    const over = clamp(this.w.l / 1000 / (0.036 * TAU), 1.2, 9); this.rest.set(this.loops(over, 0.036, d, 0.0014), { up: UP, half: () => [d / 2, d / 2], sides: 7 }); this.restMesh.position.set(AT.twist + 0.004, 0.0005, -0.07)
  }
  private beaten() { const d = this.w.d * MM * 0.85, l: V[] = [], n = 80; for (let i = 0; i <= n; i++) l.push([AT.block - 0.047 + (0.094 * i) / n, 0, 0.0006 * Math.sin(i * 0.11)]); const f = this.flat, at = (i: number) => { const p = clamp((i / n) * 1.175 - 0.0875) * R.PLACES - 0.5, k = Math.floor(p), a = f[clamp(k, 0, 7)], b = f[clamp(k + 1, 0, 7)]; return a + (b - a) * ease(p - k) }; l.forEach((p, i) => { p[1] = BLOCK + d * at(i) }); this.band.set(l, { up: UP, sides: 14, square: 0.8, half: (i) => { const h = at(i); return [(d * 1.0) / Math.sqrt(h), d * h] } }) }
  /** The frame, once it is known how large the leaf becomes. */
  private build() {
    const s = this.scale * MM, d = (this.w.frame?.d ?? 1) * MM, z = d * 0.62, thin = d * 0.3, lines: L.P[][] = [[...[...L.STEM].reverse(), ...L.outline(1).slice(1)], L.outline(-1), L.ribLine(), ...[1, 2, 3].flatMap((j) => [within(L.vein(j, 1)), within(L.vein(j, -1))])]
    while (this.frame.length < lines.length) { const m = new THREE.Mesh(new S.Cord().geometry, this.frame[0].material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.leaf.add(m); this.frame.push(m) }
    lines.forEach((l, i) => { const c = new S.Cord(), k = i > 2 ? 0.72 : i === 2 ? 0.9 : 1; c.set(l.map(([x, y]): V => [x * s, y * s, z]), { up: v(0, 0, 1), sides: 12, square: 0.62, half: () => [thin * k, z * (i > 1 ? 0.92 : 1)] }); this.frame[i].geometry.dispose(); this.frame[i].geometry = c.geometry })
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(); let q = 5; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; L.cells.forEach((c, i) => { for (let j = 0; j < GRAINS; j++) { const a = rnd(), r = c.far[Math.floor(a * L.RAYS)] * Math.sqrt(rnd()); Q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)); const e = 0.6 + rnd() * 0.8; this.grains.setMatrixAt(i * GRAINS + j, M.compose(v((c.at[0] + Math.cos(a * TAU) * r) * s, (c.at[1] + Math.sin(a * TAU) * r) * s, z * 1.9 + 0.0001), Q, v(e, e, e))) } }); this.grains.instanceMatrix.needsUpdate = true
  }
  private wound(i: number) {
    const q = this.scrolls[i], f = this.fill[i], gone = this.joint.gone[i]; q.mesh.visible = f > 0.01; if (f <= 0.01) return; const s = MM, t = this.thick, d = (this.w.frame?.d ?? 1) * 0.62, h = Math.min(d * 0.95, this.w.d * 1.05)
    const l = L.scroll(L.cells[i], t, f, this.scale).map(([x, y, up], k): V => (gone ? [x * s + Math.sin(k * 0.31) * 0.0007, y * s + Math.cos(k * 0.23) * 0.0008, 0.0003 + 0.0002 * Math.sin(k)] : [x * s, y * s, (h + up * 0.24) * s])); q.cord.set(l, { up: v(0, 0, 1), sides: 8, square: 0.75, half: (k) => (gone ? [0.0005 + 0.0005 * Math.sin(k * 0.17) ** 2, 0.0004] : [(t * s) / 2, h * s]) })
  }
  private look(now = false) {
    const s = this.stage, o = SHOTS[this.place], c = s.camera, under = this.place === 'light' && !s.clear ? clamp(((this.card?.offsetHeight ?? 0) + (s.inset.x ? 46 : 12) - (s.h - s.open.h)) / s.open.h, 0, 0.55) : 0 /* the card at the end covers the foot of the picture */, f = 2 * Math.tan((c.fov * Math.PI) / 360), drawn = R.last(this.w) /* all of it hangs on the peg: the whole bench again */, thin = this.place === 'plate' && !drawn ? lerp(1, 0.78, R.smooth(1.4, 0.45, this.w.d)) : 1, wide = o.wide * thin, tall = o.tall * thin * (this.place === 'light' || this.place === 'pad' ? lerp(1, this.scale, 0.7) : 1), d = Math.max((wide / f) * (s.h / s.open.w), (tall / f / (1 - under)) * (s.h / s.open.h)), narrow = s.open.w < s.open.h * 1.2
    const at = v(AT[this.place] + o.at[0], o.at[1] - (under / 2) * (tall / (1 - under)), o.at[2]); if (this.place === 'plate') { const x = S.holeX(this.hole); at.x = lerp(0, x, 1 - (1 - (1 - thin) / 0.22) * (narrow ? 0.4 : 0.75)); at.x += 0.012 * thin; at.z = 0.016 * thin } if (this.place === 'coal' && this.step === 'solder') at.z += 0.002
    const from = v(...o.from).normalize().multiplyScalar(d).add(at); if (now) { this.eye.from.copy(from); this.eye.at.copy(at) } else if (this.go < 1) { const k = ease(this.go), jump = this.place === 'light' || this.was.at.x > 3; this.eye.from.lerpVectors(this.was.from, from, jump ? 1 : k); this.eye.at.lerpVectors(this.was.at, at, jump ? 1 : k); if (!jump) this.eye.from.y += Math.sin(k * Math.PI) * 0.09 } else { this.eye.from.lerp(from, this.follow); this.eye.at.lerp(at, this.follow) }
    c.near = 0.02; c.position.copy(this.eye.from); c.lookAt(this.eye.at); c.updateProjectionMatrix(); const hang = this.place === 'light'; this.key.position.set(this.eye.at.x + (hang ? -0.45 : -0.42), this.eye.at.y + (hang ? 0.6 : 0.95), this.eye.at.z + (hang ? 0.75 : 0.5)); this.key.target.position.copy(this.eye.at)
  }
  private follow = 1; private card: HTMLElement | null = null
  /** The card at the end covers the foot of the picture; how much of it is read whenever the look is set, because the card grows and shrinks with the window. */
  covered(e: HTMLElement) { if (e !== this.card) { this.card = e; if (this.go >= 1) this.look(true); this.stage.invalidate() } }

  /* ---- time */
  private tick(dt: number): boolean {
    this.time += dt; const calm = still(), u = this.world.u; u.uTime.value = calm ? 0 : this.time; if (this.go < 1) this.go = Math.min(1, this.go + dt / 0.9); this.follow = calm ? 1 : 1 - Math.exp(-dt * 5)
    const quick = (a: number, len: number) => (calm ? 1 : Math.min(1, a + dt / len)); if (this.poke < 1 && this.go >= 1) this.poke = quick(this.poke, 0.45); this.waxing = quick(this.waxing, 0.9); this.jump *= Math.exp(-dt * 5); this.click -= dt
    let busy = this.swing >= 0 || this.poke < 1 || this.waxing < 1 || this.go < 1 || this.jump > 0.01 || this.holding
    if (this.here('pin')) this.filing(dt, calm); if (this.here('plate')) busy = this.drawing(dt) || busy; if (this.here('coal')) busy = this.burning(dt, calm) || busy; if (this.here('twist')) this.twisting(dt); if (this.here('block')) this.beating(dt, calm); if (this.here('pad')) this.winding(dt)
    this.stand(dt, calm); this.look(this.fresh && this.go >= 1); if (this.go >= 1) this.fresh = false
    const dim = this.place === 'coal' ? 0.42 : 1; this.dim += (dim - this.dim) * (calm ? 1 : 1 - Math.exp(-dt * 4)); const hang = this.place === 'light'; this.key.intensity = (hang ? 6.5 : 9.5) * this.dim; this.fillLight.intensity = (hang ? 0.2 : 0.8) * this.dim; this.stage.scene.environmentIntensity = (hang ? 1.15 : 0.9) * lerp(0.5, 1, (this.dim - 0.42) / 0.58)
    this.tell(); return busy || hang || Math.abs(this.dim - dim) > 0.004 || (!calm && this.eye.at.distanceTo(this.key.target.position) > 1e-5) || this.settling()
  }
  private settling() { const a = this.eye.at.x + this.eye.from.z, m = Math.abs(a - this.stood) > 2e-5; this.stood = a; return m }
  private stood = 0
  private filing(dt: number, calm: boolean) {
    const want = this.side * Math.PI * 0.5; let d = want - (this.roll % TAU); if (d < -0.01) d += TAU; this.roll += d * (calm ? 1 : 1 - Math.exp(-dt * 14)); if (d > 0.01) this.stage.invalidate()
    const done = R.pointed(this.w) >= 1 /* the file is laid aside and the point can be seen */; let x = done ? 0.05 : 0.012, up = 0.004, off = done ? 0.022 : 0.018; if (this.swing >= 0) { this.swing += dt; const t = this.swing / (calm ? 0.05 : 0.42), k = clamp(t); x = lerp(0.034, -0.03, ease(k)); up = t > 0.12 && t < 0.88 ? 0 : 0.004; off = 0; if (k > 0.5 && !this.hit) { this.hit = true; const r = R.file(this.w, this.side); this.said = r === 'turn' ? 'turn' : r === 'good' && this.w.faces[this.side] >= 1 && R.pointed(this.w) < 1 ? 'turn' : null; noise.file(); this.pinned() } if (t >= 1) { this.swing = -1; if (this.queued) { this.queued = false; this.strike() } } }
    this.rodMesh.position.set(AT.pin, PIN - 0.0005, 0); this.rodMesh.rotation.x = -this.roll; const a = 1.02, r = 0.001 * (1 - 0.34 * (this.w.faces[this.side] ?? 0)); this.file.rotation.set(0, -a, 0); this.file.rotateX(0.05); const to = v(AT.pin + 0.036 + Math.cos(a) * x + off * 1.5, PIN - 0.0002 + r + up, Math.sin(a) * x + off); if (this.swing < 0 && !calm && this.file.position.x) { this.file.position.lerp(to, 1 - Math.exp(-dt * 12)); if (this.file.position.distanceTo(to) > 2e-4) this.stage.invalidate() } else this.file.position.copy(to)
  }
  private drawing(dt: number) {
    const p = this.pull, w = this.w, before = p.s
    if (this.place === 'plate' && this.go >= 1 && this.poke >= 1 && (this.holding || p.f > 0.002 || p.idle < 0.4)) {
      const r = R.tug(p, w, this.hole, { dt, hand: this.holding ? (this.hand ?? 'hold') : 'let', ease: this.ease }); noise.wire(r === 'runs' ? clamp((p.s - before) / Math.max(dt, 1e-3) / 0.85) : 0, p.f / R.bears(w, this.ease))
      if (r === 'snap') { this.said = p.s < 0.02 && R.needs(w, this.hole) > R.bears(w, this.ease) * 0.9 ? 'stuck' : 'snap'; this.tally.snaps++; this.tally.stops += p.stops; R.snap(w); this.pull = R.grip(); this.holding = false; this.hand = null; this.grab = null; this.jump = 1; noise.snap() }
      else if (r === 'through') { this.tally.stops += p.stops; const cut = R.through(w, this.hole); this.pull = R.grip(); this.holding = false; this.hand = null; this.grab = null; this.poke = 0; this.said = cut ?? 'through'; this.hole = R.nextHole(w); noise.through() }
    }
    this.threaded(); const x = S.holeX(this.hole), ok = R.fits(w, this.hole) === 'fits', near = clamp(this.pull.f / R.bears(w, this.ease)), shiver = this.holding && !still() ? Math.max(0, near - 0.62) * 0.0011 * Math.sin(this.time * 88) : 0, park = v(x + 0.02, S.PLATE.y - 0.012, 0.05), at = v(x + shiver, S.PLATE.y + shiver * 0.6, this.out - 0.0075), k = ok ? ease(this.poke * 2 - 1) : 0
    this.tongs.position.lerpVectors(park, at, k); this.tongs.position.z += this.jump * 0.06; this.tongs.position.x += this.jump * 0.012; this.tongs.rotation.set(0.05 + this.jump * 0.25, lerp(0.3, 0.04, k), 0.2)
    this.mark.position.set(x, S.PLATE.y + 0.0118 + (still() ? 0 : Math.sin(this.time * 3) * 0.0004), S.PLATE.thick / 2 + 0.0012); this.mark.visible = !this.holding; const q = this.waxing; this.wax.visible = q < 1; this.wax.position.set(x - 0.001, S.PLATE.y + 0.003, lerp(-0.075, -0.018, 0.5 - 0.5 * Math.cos(q * TAU * 1.5)))
    return p.f > 0.002 || this.holding
  }
  /** Where the flame is held: by the pointer, or by itself round the coil and over the leaf. */
  private burning(dt: number, calm: boolean) {
    const on = this.holding && this.place === 'coal', leaf = this.step === 'solder', h = leaf ? this.joint : this.heat, c = AT.coal, to = v(0, 0, 0); if (on && !this.aimed) this.wander += dt
    if (this.aimed || (!on && this.near.x > c - 0.05 && this.near.x < c + 0.05 && this.grab)) to.copy(this.near); else if (leaf) { if (on) this.led = L.lead(this.led, h.t, dt); to.copy(this.leafAt(this.led)) } else to.set(c + Math.cos((this.wander / 1.6) * TAU) * COIL, COAL + 0.002, Math.sin((this.wander / 1.6) * TAU) * COIL)
    to.x = clamp(to.x, c - 0.048, c + 0.048); to.z = clamp(to.z, -0.04, 0.045); const from = to.clone().add(v(0.05, 0.034, 0.02)); if (!on) from.add(v(0.03, 0.02, 0.012)); if (this.pipe.userData.set && !calm) this.pipe.position.lerp(from, 1 - Math.exp(-dt * 14)); else this.pipe.position.copy(from); this.pipe.userData.set = true; this.pipe.quaternion.setFromUnitVectors(UP, v(0.78, 0.42, 0.36).normalize())
    const F = this.flame.u; F.uFrom.value.copy(this.pipe.position); F.uTo.value.lerpVectors(this.pipe.position, to, 1); F.uOn.value += ((on ? 1 : 0) - F.uOn.value) * (calm ? 1 : 1 - Math.exp(-dt * 16)); this.flame.mesh.visible = F.uOn.value > 0.01
    const at = (k: number) => v(c + Math.cos((k / RING) * TAU) * COIL, COAL, -Math.sin((k / RING) * TAU) * COIL), wide = 0.0265, run = this.place === 'coal' && this.go >= 1, joined = h.soft.slice(), at2 = leaf ? this.leaf.worldToLocal(to.clone()).divideScalar(MM * this.scale) : null, given = at2 && L.flameOn([at2.x, at2.y])
    if (run) for (const k of R.warm(h, this.w.metal, on ? given || ((i) => { const p = at(i); return Math.exp(-(((p.x - to.x) ** 2 + (p.z - to.z) ** 2) / wide ** 2)) }) : null, dt, !leaf)) { this.tally.melts++; this.said = 'melted'; if (leaf) this.wound(k) }
    if (leaf) { this.joint.soft.forEach((s, i) => { if (s && !joined[i]) noise.flow() }); L.cells.forEach((q, i) => this.tone.uCells.value[i].set(q.at[0] * MM * this.scale, q.at[1] * MM * this.scale, h.t[i] / 1000, clamp((h.t[i] - 120) / 380 + (h.soft[i] ? 0.5 : 0), 0, 0.75))); const M = new THREE.Matrix4().makeScale(0, 0, 0); this.joint.soft.forEach((s, i) => { if (s && !joined[i]) { for (let j = 0; j < GRAINS; j++) this.grains.setMatrixAt(i * GRAINS + j, M); this.grains.instanceMatrix.needsUpdate = true } }) }
    else { for (let i = 0; i < RING; i++) this.tone.uRing.value[i] = h.t[i] / 1000; this.black = Math.max(this.black, this.w.metal === 'silver' ? clamp((R.hottest(h) - 150) / 400) : clamp((R.hottest(h) - 150) / 400) * 0.3); this.tone.uDark.value = this.black }
    const lit = F.uOn.value * (calm ? 1 : 1 + 0.12 * Math.sin(this.time * 31) + 0.08 * Math.sin(this.time * 17)); this.world.u.uBed.value.lerpVectors(from, to, 0.72).add(v(0, 0.008, 0)); this.world.u.uCoals.value.set(2.6, 1.35, 0.62).multiplyScalar(lit * 0.034)
    return on || R.hottest(h) > 60 || F.uOn.value > 0.01
  }
  private black = 0; private led: L.P = [0, 4]
  private leafAt(p: L.P) { return this.leaf.localToWorld(v(p[0] * MM * this.scale, p[1] * MM * this.scale, 0)) }
  private twisting(dt: number) {
    if (this.holding && this.place === 'twist') { this.twist = Math.min(1.15, this.twist + dt * 0.24); this.spin += dt * 0.24 * 30 * TAU * 0.5; if (this.click <= 0) { this.click = 0.11; noise.twist(this.twist) } if (this.twist > R.twistBears(this.w)) { R.twistBreaks(this.w); this.tally.snaps++; this.twist = 0; this.holding = false; this.said = 'broke'; noise.snap() } else if (this.twist >= 1.15) this.holding = false; this.twisted() }
    this.hook.position.set(AT.twist + 0.018, 0.0765, 0); this.hook.rotation.x = this.spin
  }
  private beating(dt: number, calm: boolean) {
    const x = AT.block + ((this.spot + 0.5) / R.PLACES - 0.5) * 0.08, top = BLOCK + this.w.d * MM * 1.7 * this.flat[this.spot]; let high = 0.022, tip = 0.3
    if (this.swing >= 0) { this.swing += dt; const t = this.swing, A = calm ? 0.01 : 0.09, B = A + 0.06; if (t < A) { high = lerp(0.022, 0.036, ease(t / A)); tip = lerp(0.3, 0.46, t / A) } else if (t < B) { const f = (t - A) / (B - A); high = 0.036 * (1 - f * f); tip = 0.46 * (1 - f * f) } else { if (!this.hit) { this.hit = true; this.said = R.beat(this.flat, this.spot) === 'thin' ? 'thin' : null; noise.hammer(); this.beaten() } const f = clamp((t - B) / 0.13); high = 0.022 * ease(f); tip = 0.3 * ease(f) } if (this.swing > B + 0.13) { this.swing = -1; if (this.onward) this.spot = (this.spot + 1) % R.PLACES; if (this.queued) { this.queued = false; this.strike(this.onward) } } }
    this.hammer.position.set(this.swing >= 0 ? x : lerp(this.hammer.position.x || x, x, calm ? 1 : 1 - Math.exp(-dt * 16)), top + high, 0); this.hammer.rotation.set(0, -0.42, 0); this.hammer.rotateZ(-tip * 0.62)
  }
  private winding(dt: number) {
    if (this.holding && this.place === 'pad') { this.fill[this.cell] = Math.min(R.MOST, this.fill[this.cell] + dt * 0.44); if (this.click <= 0) { this.click = 0.13; noise.wind(this.fill[this.cell]) } this.wound(this.cell); if (this.fill[this.cell] >= R.MOST) { this.holding = false; this.lay() } }
  }
  /** What lies or hangs where, and what is not there at all. */
  private stand(dt: number, calm: boolean) {
    const at = (p: Place) => this.here(p); this.rodMesh.visible = this.file.visible = at('pin'); this.file.visible = this.place === 'pin'; for (const m of [this.backMesh, this.frontMesh, this.tongs]) m.visible = at('plate'); if (!at('plate')) this.mark.visible = this.wax.visible = false; const leafy = this.step === 'fill' || this.step === 'solder' || this.done; this.coilMesh.visible = at('coal') && !(leafy && this.step !== 'fill') && !leafy; this.pipe.visible = at('coal'); if (!at('coal')) { this.flame.mesh.visible = false; this.flame.u.uOn.value = 0; this.world.u.uCoals.value.set(0, 0, 0); this.pipe.userData.set = false }
    for (const m of [...this.strandMesh, this.hook, this.restMesh]) m.visible = at('twist'); this.bandMesh.visible = this.hammer.visible = at('block'); if (this.place !== 'coal' && this.go >= 1) { this.black = 0; this.tone.uDark.value = 0 }
    this.leaf.visible = leafy; this.grains.visible = this.step === 'solder' && !this.done; this.string.visible = this.ring.visible = this.done; this.tweezers.visible = this.place === 'pad' && this.go >= 1; this.tone.uShine.value = this.done ? 1 : 0; if (!leafy) return
    const k = this.scale; this.balls.scale.setScalar(lerp(0.7, 1, k)); if (this.step === 'fill') this.tone.uCells.value.forEach((c, i) => c.set(L.cells[i].at[0] * MM * k, L.cells[i].at[1] * MM * k, 0, this.joint.soft[i] ? 0.6 : 0)); if (this.done) this.tone.uCells.value.forEach((c) => { c.z = c.w = 0 })
    if (this.done) { this.spun *= Math.exp(-dt * 1.4); if (!calm) this.turned += dt * 0.42; this.turned += this.spun * dt * 5; this.leaf.rotation.set(0, calm ? 0.35 + this.turned : 0.55 * Math.sin(this.turned) + this.spun * 0.4, Math.PI, 'YXZ'); const e = L.STEM[L.STEM.length - 1], p = v(e[0] * MM * k, (e[1] + 0.8) * MM * k, 0.0004).applyEuler(this.leaf.rotation); this.leaf.position.set(AT.light - p.x, HANG - 0.0009 - p.y, -p.z); this.string.position.set(AT.light, HANG + 0.0024, 0); return }
    const pad = this.place === 'pad' ? ease(this.go) : 1 - ease(this.go), solder = this.step === 'solder' || (this.from === 'coal' && this.go < 1); this.leaf.rotation.set(-Math.PI / 2, 0, 0.3); const x = solder ? lerp(AT.coal, AT.pad, pad) : AT.pad, y = solder ? lerp(COAL, PAD, pad) + Math.sin(pad * Math.PI) * 0.05 : PAD; this.leaf.position.set(x + 0.0093 * k, y + 0.0002, 0.0275 * k)
    if (this.tweezers.visible) { this.leaf.updateMatrixWorld(); const l = L.scroll(L.cells[this.cell], this.thick, Math.max(0.02, this.fill[this.cell]), k), e = l[l.length - 1], p = this.leaf.localToWorld(v(e[0] * MM, e[1] * MM, 0.001)); if (!this.holding) p.add(v(0.007, 0.012, 0.012)); this.tweezers.position.lerp(p, this.holding || calm ? 1 : 1 - Math.exp(-dt * 12)); this.tweezers.quaternion.setFromUnitVectors(UP, v(0.72, 0.3, 0.62).normalize()) }
  }
  private turned = 0
  /** The picture to keep shows the leaf alone, in the middle, without the room the bench and the card take. */
  save() {
    const s = this.stage, card = this.card, inset = s.inset, set = () => { s.fit(); this.look(true) }; this.card = null; s.inset = { x: 0, y: 0 }; set(); const kept = s.save('wire-leaf') /* taken at once */
    this.card = card; s.inset = inset; set(); s.paint(); return kept
  }
  dispose() { if (latest === this) latest = null; noise.hush(); const c = this.stage.canvas; c.removeEventListener('pointermove', this.moved); c.removeEventListener('pointerdown', this.pressed); for (const k of ['pointerup', 'pointercancel'] as const) c.removeEventListener(k, this.lifted); this.stage.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; m?.map?.dispose(); m?.bumpMap?.dispose() }); drop(this.stage.scene); this.bright.dispose(); this.glow.dispose(); this.world.dispose(); this.stage.dispose() }
}
/** A vein ends in the frame, not beyond it. */
const within = (l: L.P[]): L.P[] => { const a = l[l.length - 2], b = l[l.length - 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(0.05, 1 - 0.32 / d); return [...l.slice(0, -1), [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]] }
/** How long the wire will be when all of it has come through this hole, in metres. */
const longer = (w: R.Wire, hole: number) => R.longer(w.l, w.d, R.HOLES[hole]) * MM
