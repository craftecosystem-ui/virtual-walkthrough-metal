/** The things on the wire drawer's bench, in metres, and the wire itself as a body that can change. */
import * as THREE from 'three'
import { block, join, rod, turned } from '../strike/shapes'
import { HOLES } from './rules'

export type V = [number, number, number]
const MM = 0.001, TAU = Math.PI * 2
/** What a wire looks like along its way: half its breadth across and along `up`, by the point's number and the millimetres from its start. */
export interface Look { up: THREE.Vector3; half: (i: number, mm: number) => [across: number, along: number]; sides?: number; /** 1 round, less: squarer */ square?: number; caps?: boolean }
/** A wire along points, made anew as often as it changes. */
export class Cord {
  readonly geometry = new THREE.BufferGeometry(); private room = 0; private sides = 0
  private p = new Float32Array(0); private n = new Float32Array(0); private u = new Float32Array(0); private t = new Float32Array(0); private r = new Float32Array(0)
  constructor() { this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 9); this.size(2, 6) }
  private size(rows: number, sides: number) {
    if (rows <= this.room && sides === this.sides) return; this.room = Math.ceil(rows * 1.4) + 8; this.sides = sides; const N = sides + 1, c = this.room * N, g = this.geometry, ix = new Uint32Array((this.room - 1) * sides * 6); let k = 0
    this.p = new Float32Array(c * 3); this.n = new Float32Array(c * 3); this.t = new Float32Array(c * 3); this.u = new Float32Array(c * 2); this.r = new Float32Array(c); g.dispose()
    for (const [name, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['aT', this.t, 3], ['aU', this.u, 2], ['aR', this.r, 1]] as const) g.setAttribute(name, new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage))
    for (let j = 0; j < this.room - 1; j++) for (let i = 0; i < sides; i++) { const a = j * N + i, b = a + 1, d = a + N; ix.set([a, b, d, b, d + 1, d], k); k += 6 } g.setIndex(new THREE.BufferAttribute(ix, 1))
  }
  set(l: readonly V[], o: Look) {
    const n = l.length, sides = o.sides ?? 8, N = sides + 1, sq = o.square ?? 1, caps = o.caps ?? true, rows = n + (caps ? 2 : 0); if (n < 2) { this.geometry.setDrawRange(0, 0); return } this.size(rows, sides)
    let mm = 0, row = 0; const T = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Vector3()
    const ring = (i: number, k: number) => {
      const [a, b] = o.half(i, mm), P = l[i]
      for (let j = 0; j <= sides; j++) {
        const w = (j / sides) * TAU, c = Math.cos(w), s = Math.sin(w), x = Math.sign(c) * Math.abs(c) ** sq * a * k, y = Math.sign(s) * Math.abs(s) ** sq * b * k, nx = (Math.sign(c) * Math.abs(c) ** (2 - sq)) / a, ny = (Math.sign(s) * Math.abs(s) ** (2 - sq)) / b, q = 1 / (Math.hypot(nx, ny) || 1), at = row * N + j
        for (let d = 0; d < 3; d++) { const e = at * 3 + d; this.p[e] = P[d] + S.getComponent(d) * x + Q.getComponent(d) * y; this.n[e] = (S.getComponent(d) * nx + Q.getComponent(d) * ny) * q; this.t[e] = T.getComponent(d) } this.u[at * 2] = mm; this.r[at] = Math.min(a, b); this.u[at * 2 + 1] = j / sides
      } row++
    }
    for (let i = 0; i < n; i++) { const a = l[Math.max(0, i - 1)], b = l[Math.min(n - 1, i + 1)]; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); S.crossVectors(o.up, T).normalize(); Q.crossVectors(T, S); if (i) mm += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1], l[i][2] - l[i - 1][2]) / MM; if (caps && !i) ring(0, 0.02); ring(i, 1); if (caps && i === n - 1) ring(i, 0.02) }
    const g = this.geometry; for (const k of ['position', 'normal', 'aT', 'aU', 'aR']) g.attributes[k].needsUpdate = true; g.setDrawRange(0, (rows - 1) * sides * 6)
  }
}

/** The plate stands on its long side; its holes lie in a row, the widest at -x. */
export const PLATE = { long: 0.158, tall: 0.046, thick: 0.008, y: 0.104, low: 0.066, gap: 0.0118 } as const
export const holeX = (k: number) => (k - (HOLES.length - 1) / 2) * PLATE.gap
export function plate() {
  const P = PLATE, s = new THREE.Shape(), x = P.long / 2, y = P.low + P.tall, r = 0.0025; s.moveTo(-x + r, P.low); s.lineTo(x - r, P.low); s.quadraticCurveTo(x, P.low, x, P.low + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, P.low + r); s.quadraticCurveTo(-x, P.low, -x + r, P.low)
  const cup = (k: number) => HOLES[k] * MM * 0.5 + 0.0011; HOLES.forEach((_, k) => { const h = new THREE.Path(); h.absarc(holeX(k), P.y, cup(k), 0, TAU, true); s.holes.push(h) })
  const body = new THREE.ExtrudeGeometry(s, { depth: P.thick - 0.0012, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0006, bevelOffset: -0.0006, bevelSegments: 2, curveSegments: 20 }); body.translate(0, 0, -P.thick / 2 + 0.0006)
  // each hole is a small bright cup, and in its middle the dark of the hole itself
  const cups: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = []; HOLES.forEach((d, k) => { const a = cup(k) + 0.0007, b = (d * MM) / 2, c = turned([[b, -0.0018], [b + 0.0003, -0.0012], [a - 0.0007, 0], [a - 0.0002, 0.0002], [a, 0]], 28); c.rotateX(Math.PI / 2); c.translate(holeX(k), P.y, P.thick / 2 + 0.0001); cups.push(c); const e = new THREE.CircleGeometry(b * 1.04, 20); e.translate(holeX(k), P.y, P.thick / 2 - 0.0017); dark.push(e) })
  return { body, cups: join(cups), dark: join(dark) }
}
/** The numbers beside the holes, struck in with small punches: dark, with a light lower lip. */
export function numbers(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 128; const x = c.getContext('2d')!; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 62px Inter, Arial, sans-serif'
  HOLES.forEach((_, k) => { const at = ((holeX(k) + PLATE.long / 2) / PLATE.long) * 2048, tilt = Math.sin(k * 7.3) * 0.06; for (const [d, s] of [[3, 'rgba(255,240,220,.4)'], [0, 'rgba(8,6,5,.93)']] as const) { x.save(); x.translate(at + d * 0.5, 64 + d + Math.sin(k * 3.1) * 3); x.rotate(tilt); x.fillStyle = s; x.fillText(String(k + 1), 0, 0); x.restore() } })
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
/** A bench vise that holds something 8 mm thick upright; its screw runs to +z. `half`: how wide its jaws are to each side. */
export function vise(half = 0.066, thick = 0.008) {
  const t = thick / 2 + 0.0012, jaw = (s: number) => [block(half * 2, 0.03, 0.02, 0.0025, [0, 0.076, s * (t + 0.01)]), block(half * 1.7, 0.05, 0.03, 0.004, [0, 0.04, s * (t + 0.017)])]
  const iron = [...jaw(1), ...jaw(-1), block(half * 1.5, 0.016, 0.13, 0.003, [0, 0.009, -0.01]), block(0.03, 0.026, 0.09, 0.003, [0, 0.03, 0])], screw = turned([[0, 0], [0.0085, 0], [0.0085, 0.028], [0.012, 0.03], [0.0125, 0.047], [0.009, 0.05], [0, 0.0505]], 24); screw.rotateX(Math.PI / 2); screw.translate(0, 0.033, t + 0.03)
  const bar = turned([[0, -0.045], [0.0045, -0.0445], [0.005, -0.041], [0.0028, -0.038], [0.0028, 0.038], [0.005, 0.041], [0.0045, 0.0445], [0, 0.045]], 14); bar.rotateZ(1.15); bar.translate(0, 0.033, t + 0.069)
  const copper = [1, -1].map((s) => block(half * 1.96, 0.027, 0.0011, 0.0003, [0, 0.079, s * (thick / 2 + 0.0006)])); return { iron: join([...iron, screw, bar]), copper: join(copper) }
}
/** Draw tongs that hold at the origin: flat jaws, a rivet, long legs that turn out at their ends. They run to +z. */
export function drawTongs() {
  const l: THREE.BufferGeometry[] = []
  for (const m of [1, -1]) { const j = block(0.011, 0.0052, 0.022, 0.0012, [0, m * 0.0033, 0.0075]); l.push(j, rod([[m * 0.0005, m * 0.0034, 0.016], [0, m * 0.0048, 0.024], [-m * 0.0012, m * 0.0016, 0.034], [-m * 0.002, -m * 0.0045, 0.046], [-m * 0.002, -m * 0.0105, 0.075], [-m * 0.002, -m * 0.013, 0.12], [-m * 0.002, -m * 0.0135, 0.165], [-m * 0.002, -m * 0.0175, 0.18], [-m * 0.002, -m * 0.0235, 0.185]], (t) => 0.0037 - 0.0009 * t, 12, 1.2)) }
  const r = turned([[0, -0.0065], [0.004, -0.006], [0.0048, -0.0045], [0.0042, 0.0045], [0.0048, 0.0045], [0.004, 0.006], [0, 0.0065]], 18); r.rotateZ(Math.PI / 2); r.translate(0, 0, 0.034); l.push(r); return join(l)
}
/** A flat file along x, its cutting side down at y = 0. */
export function fileTool() { const tang = turned([[0, 0], [0.0045, 0.001], [0.0052, 0.006], [0.0088, 0.02], [0.0095, 0.045], [0.0078, 0.075], [0.0042, 0.082], [0, 0.083]], 24); tang.rotateZ(-Math.PI / 2); tang.translate(0.062, 0.0018, 0); const ferrule = turned([[0.0052, 0], [0.0056, 0.001], [0.0056, 0.009], [0.0052, 0.01]], 20); ferrule.rotateZ(-Math.PI / 2); ferrule.translate(0.058, 0.0018, 0); return { body: block(0.122, 0.0028, 0.0072, 0.0004, [0, 0.0018, 0]), haft: tang, ferrule } }
/** The wooden pin at the edge of the bench, with a groove for the rod; its top at 0. */
export function pin() { const s = new THREE.Shape(); s.moveTo(-0.034, -0.03); s.lineTo(0.034, -0.03); s.lineTo(0.034, -0.002); s.quadraticCurveTo(0.034, 0, 0.032, 0); s.lineTo(0.0022, 0); s.lineTo(0, -0.0016); s.lineTo(-0.0022, 0); s.lineTo(-0.032, 0); s.quadraticCurveTo(-0.034, 0, -0.034, -0.002); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelOffset: -0.001, bevelSegments: 2 }); g.translate(0, 0, -0.05); return g }
export function bowl(r = 0.05) { return { shell: turned([[0, 0], [r * 0.5, 0], [r * 0.56, 0.002], [r * 0.9, r * 0.42], [r, r * 0.8], [r * 1.05, r * 0.82], [r * 1.05, r * 0.86], [r * 0.985, r * 0.85], [r * 0.88, r * 0.45], [r * 0.5, 0.004], [0, 0.004]], 56), water: r * 0.66, wide: r * 0.95 } }
/** The mouth of the blowpipe at 0; it runs away along +y. */
export const pipe = () => turned([[0.0011, 0], [0.0021, 0], [0.0024, 0.004], [0.0034, 0.02], [0.0036, 0.022], [0.0034, 0.024], [0.0038, 0.07], [0.0046, 0.2], [0.005, 0.24]], 20)
/** A goldsmith's hammer: its flat round face at 0, looking down, its handle along +x. */
export function smallHammer() {
  const face = turned([[0, 0], [0.0074, 0], [0.0081, 0.0005], [0.0083, 0.0013], [0.0083, 0.0072], [0.0078, 0.0082], [0.0058, 0.0108], [0.0055, 0.0125], [0.0056, 0.0152], [0.0062, 0.0168]], 48), eye = block(0.0142, 0.0136, 0.0134, 0.0014, [0, 0.0232, 0])
  /* the peen: a wedge whose edge lies across the haft */
  const peen = block(0.0116, 0.017, 0.0118, 0.0009, [0, 0.0375, 0]), p = peen.getAttribute('position'); for (let i = 0; i < p.count; i++) { const k = (p.getY(i) - 0.029) / 0.017; p.setX(i, p.getX(i) * (1 - 0.8 * k)); p.setZ(i, p.getZ(i) * (1 + 0.1 * k)) } peen.computeVertexNormals()
  const head = join([face, eye, peen])
  const haft = rod([[-0.0084, 0.0232, 0], [0.02, 0.0232, 0], [0.06, 0.0228, 0], [0.11, 0.0222, 0], [0.17, 0.022, 0], [0.2, 0.022, 0]], (t) => 0.0036 - 0.0006 * Math.sin(Math.min(1, t * 2.4) * Math.PI) + 0.0022 * Math.max(0, t - 0.5), 20, 1.35); return { head, haft }
}
/** Fine tweezers: their tip at 0, along +y. */
export const tweezers = () => join([1, -1].map((m) => rod([[m * 0.0006, 0, 0], [m * 0.0026, 0.014, 0], [m * 0.0074, 0.045, 0], [m * 0.0082, 0.08, 0], [m * 0.0012, 0.125, 0]], (t) => 0.0005 + 0.0004 * Math.min(1, t * 2.4), 10, 1.8)))
/** The twisting hook in its handle: the hook at 0, the handle along +x. */
export function hook() { const h = rod([[0.0012, 0.0016, 0], [-0.0006, 0.0014, 0], [-0.0016, 0, 0], [-0.0006, -0.0015, 0], [0.002, -0.0009, 0], [0.005, 0, 0], [0.03, 0, 0]], 0.0008, 10), f = turned([[0.0012, 0], [0.0046, 0.001], [0.005, 0.004], [0.005, 0.013], [0.0046, 0.014]], 24); f.rotateZ(-Math.PI / 2); f.translate(0.024, 0, 0); const w = turned([[0, 0], [0.005, 0], [0.0062, 0.004], [0.0098, 0.018], [0.0112, 0.04], [0.0098, 0.062], [0.0068, 0.074], [0.0074, 0.082], [0.0052, 0.089], [0, 0.09]], 32); w.rotateZ(-Math.PI / 2); w.translate(0.037, 0, 0); return { steel: join([h, f]), wood: w } }
