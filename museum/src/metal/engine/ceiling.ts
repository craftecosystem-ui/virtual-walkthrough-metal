/**
 * What the ceiling over the Lamp lacked. In its golden lid lies a slot, all round, into which the railing of the gong goes when the gong stands under the Crown; from below it was a black ring.
 * A gilded ring lies in it now, flush with the lid, and on the last way up, when nobody is on the gong, the railing lifts it. The post, which ended bare in the round eye, opens as a lotus with a bud,
 * and the eye it passes through is lined with gold. All of it wears the lid's own skin and the lid's own stored light, taken from the place of the lid beside it, so that nothing shows where one ends.
 */
import * as THREE from 'three'
import { FLOORS, GONG } from '../world/plan'

const TAU = Math.PI * 2
/** The lid: its height, the eye in it, the slot in it, and the skin it wears, which lies in metres on a circle of seven: outwards from the eye, and round. */
export const LID = { y: 63.85, eye: 4.56, slot: [9.68, 9.88], skin: 'shaft-lid', of: 7, leaves: 32 } as const
/** The highest point of the gong's railing over its floor: the smith left two centimetres to the floor of the Crown. */
export const RAILING = FLOORS.crown - GONG.dock - 0.02
/** The ring: how thick, and how far it stays from the railing under it. */
export const RING = { from: 9.69, to: 9.87, thick: 0.01, over: 0.003 } as const
/** The height of the ring while the gong stands at `y`. */
export const ringAt = (y: number) => Math.max(LID.y, y + RAILING + RING.over)
/** The outline of the capital, from the post's end upwards: metres from the axis, height. Up to the Crown's floor it stays within the hole of the gong's table; what is wider stands over it. */
export const NECK: readonly (readonly [number, number])[] = [[1.447, 64.3], [1.53, 64.36], [1.55, 64.42], [1.53, 64.48], [1.49, 64.52], [1.49, 64.7], [1.56, 64.76], [1.575, 64.82], [1.56, 64.88], [1.42, 64.95], [1.1, 65.0]]
export const BUD: readonly (readonly [number, number])[] = [[0.9, 64.96], [1.08, 65.4], [1.14, 66.0], [1.06, 66.7], [0.84, 67.4], [0.54, 68.0], [0.28, 68.45], [0.17, 68.7], [0.26, 68.8], [0.34, 68.95], [0.26, 69.1], [0.14, 69.2], [0.22, 69.32], [0.27, 69.46], [0.19, 69.66], [0.07, 69.95], [0, 70.2]]
/** Two rows of petals: how many, turned by how much of one, and the line along their middle. */
export const PETALS = [
  { n: 14, turn: 0.5, wide: 0.98, line: [[1.44, 64.92], [1.62, 64.97], [1.85, 65.05], [2.05, 65.13], [2.2, 65.18], [2.32, 65.19], [2.4, 65.15]] },
  { n: 14, turn: 0, wide: 0.98, line: [[1.3, 64.94], [1.4, 65.1], [1.52, 65.28], [1.63, 65.45], [1.73, 65.6], [1.83, 65.7], [1.92, 65.74]] }
] as const
/** The petal of the whole museum: half its width along its length. */
const PETAL: readonly (readonly [number, number])[] = [[0, 0.62], [0.15, 0.84], [0.35, 0.98], [0.55, 1], [0.72, 0.86], [0.85, 0.58], [0.94, 0.26], [1, 0]]
const along = (l: readonly (readonly [number, number])[], t: number) => { let i = 1; while (i < l.length - 1 && l[i][0] < t) i++; const [a, b] = [l[i - 1], l[i]]; return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]) }
/** Above this height of the gong its plate hides the eye in the lid from everybody under it. */
export const HIDDEN_FROM = 62.5
/** The bud stands round the slender lamp of the Crown. So whoever is in the Crown, on its steps or in the open air never has it: only who looks up from inside, no higher than the storey of the Lamp. It goes while the plate of the gong is before it. */
export const UNDER = 58.5, INSIDE = 30
export const capitalShown = (gong: number, eye: { x: number; y: number; z: number }) => gong < HIDDEN_FROM && eye.y < UNDER && Math.hypot(eye.x, eye.z) < INSIDE

type V = [number, number, number]
/** The stored light of the lid round a circle: `a` in turns from the north over the east, rising from seam to seam. */
interface Light { a: number[]; u: number[]; v: number[] }
/** Reads it from the corners of the lid that lie on the circle nearest to `r`. The seam of the picture, where two corners share a place, becomes the two ends. */
export function lightRound(g: THREE.BufferGeometry, m: THREE.Matrix4, r: number): Light | null {
  const p = g.getAttribute('position'), l = g.getAttribute('uv1'), v = new THREE.Vector3(); if (!p || !l) return null
  const all: { r: number; a: number; u: number; v: number }[] = []; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(m); all.push({ r: Math.hypot(v.x, v.z), a: (Math.atan2(v.x, -v.z) / TAU + 1) % 1, u: l.getX(i), v: l.getY(i) }) }
  const near = Math.min(...all.map((q) => Math.abs(q.r - r))), ring = all.filter((q) => Math.abs(q.r - r) < near + 0.01).sort((x, y) => x.a - y.a); if (ring.length < 12) return null
  const far = (x: { u: number; v: number }, y: { u: number; v: number }) => Math.hypot(x.u - y.u, x.v - y.v), n = ring.length, gap = (x: number, y: number) => Math.abs(((x - y + 1.5) % 1) - 0.5)
  /* two corners at one place: the one that belongs to what lies before the seam comes first */ for (let i = 0; i < n; i++) { const j = (i + 1) % n, x = ring[i], y = ring[j], b = ring[(i + n - 1) % n], e = ring[(j + 1) % n]; if (gap(x.a, y.a) < 1e-3 && far(x, b) + far(y, e) > far(y, b) + far(x, e)) { ring[i] = { ...y, a: x.a }; ring[j] = { ...x, a: y.a } } }
  let at = 0, most = -1; for (let i = 0; i < n; i++) { const d = far(ring[i], ring[(i + 1) % n]); if (d > most) { most = d; at = (i + 1) % n } }
  const turned = ring.map((_, i) => ring[(at + i) % n]), a = turned.map((q, i) => q.a + (at + i >= n ? 1 : 0)); return { a, u: turned.map((q) => q.u), v: turned.map((q) => q.v) }
}
/** `c` tells on which side of the seam the piece lies to which the corner belongs. */
function lit(l: Light, a: number, c: number): [number, number] {
  const first = l.a[0], last = l.a[l.a.length - 1], x = Math.min(last, Math.max(first, a + Math.ceil(first - c))); let i = 1; while (i < l.a.length - 1 && l.a[i] < x) i++
  const w = l.a[i] - l.a[i - 1], t = w > 1e-9 ? (x - l.a[i - 1]) / w : 0; return [l.u[i - 1] + (l.u[i] - l.u[i - 1]) * t, l.v[i - 1] + (l.v[i] - l.v[i - 1]) * t]
}

class Sheet {
  p: number[] = []; n: number[] = []; t: number[] = []; l: number[] = []; ix: number[] = []
  constructor(private light: Light) {}
  /** A sheet of rows and columns. `at` gives a corner: turn, metres from the axis, height, and its place in the lid's skin. `out`: which side is seen, as a direction in the upright plane through the axis. */
  lay(rows: number, columns: number, at: (i: number, j: number) => { a: number; r: number; y: number; u: number; v: number }, out: (i: number, j: number) => [number, number]) {
    for (let j = 0; j < columns; j++) { // each column has corners of its own, so that no triangle reaches over the seam of the light
      const q = Array.from({ length: (rows + 1) * 2 }, (_, k) => at(k >> 1, j + (k & 1))), mid = (q[0].a + q[q.length - 1].a) / 2, base = this.p.length / 3
      const pos = (k: { a: number; r: number; y: number }): V => [Math.sin(k.a * TAU) * k.r, k.y, -Math.cos(k.a * TAU) * k.r]
      q.forEach((k, m) => { const [r, y] = out(m >> 1, j + (m & 1)), s = Math.hypot(r, y) || 1; this.p.push(...pos(k)); this.n.push((Math.sin(k.a * TAU) * r) / s, y / s, (-Math.cos(k.a * TAU) * r) / s); this.t.push(k.u, k.v); this.l.push(...lit(this.light, k.a, mid)) })
      for (let i = 0; i < rows; i++) { const b = base + i * 2; this.face(b, b + 1, b + 3); this.face(b, b + 3, b + 2) }
    }
  }
  private face(a: number, b: number, c: number) {
    const v = (i: number) => new THREE.Vector3().fromArray(this.p, i * 3), x = v(b).sub(v(a)), y = v(c).sub(v(a)), f = x.cross(y); if (f.lengthSq() < 1e-14) return
    if (f.dot(new THREE.Vector3().fromArray(this.n, a * 3).add(new THREE.Vector3().fromArray(this.n, b * 3)).add(new THREE.Vector3().fromArray(this.n, c * 3))) < 0) this.ix.push(a, c, b); else this.ix.push(a, b, c)
  }
  made() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('uv1', new THREE.Float32BufferAttribute(this.l, 2))
    g.setIndex(this.ix); g.computeBoundingBox(); g.computeBoundingSphere(); return g
  }
}
/** The side of an outline that looks away from the axis (`-1`: to it), at its corner `i`. */
const side = (l: readonly (readonly [number, number])[], i: number, s = 1): [number, number] => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)]; return [(b[1] - a[1]) * s, -(b[0] - a[0]) * s] }
const lengths = (l: readonly (readonly [number, number])[]) => l.reduce<number[]>((o, q, i) => [...o, i ? o[i - 1] + Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0], [])
/** The lid's row of beads between its two mouldings, as metres outwards from the eye. */
const BEADS = [7.47 - LID.eye, 7.67 - LID.eye] as const, SECTOR = (TAU * LID.of) / LID.leaves

/** The ring in the slot, at the lid's own height. */
export function slotRing(light: Light) {
  const s = new Sheet(light), n = 192, turns = 42 / LID.leaves, l = [[RING.from, LID.y + RING.thick], [RING.from + 0.004, LID.y], [RING.to - 0.004, LID.y], [RING.to, LID.y + RING.thick]] as const, v = [BEADS[0], BEADS[0] + 0.004, BEADS[1] - 0.004, BEADS[1]]
  s.lay(3, n, (i, j) => ({ a: j / n, r: l[i][0], y: l[i][1], u: (j / n) * TAU * LID.of * turns, v: v[i] }), (i) => [[-1, -0.6], [0, -1], [0, -1], [1, -0.6]][i] as [number, number]); return s.made()
}
/** The lining of the eye, from the lid up to the floor of the Crown: thin, for the gong's table passes it by two centimetres. */
export const THROAT = { r: 4.45, from: LID.y - 0.012, to: FLOORS.crown - 0.03 } as const
export function throat(light: Light) {
  const s = new Sheet(light), n = 128, y = [THROAT.from, LID.y + 0.24, LID.y + 0.46, THROAT.to], v = [7.72 - LID.eye, 7.42 - LID.eye, 7.72 - LID.eye, 7.42 - LID.eye]
  for (let k = 0; k < 3; k++) s.lay(1, n, (i, j) => ({ a: j / n, r: THROAT.r, y: y[k + i], u: (j / n) * TAU * LID.of * (20 / LID.leaves), v: v[k + i] }), () => [-1, 0]); return s.made()
}
/** So far the capital's mirror is turned towards the lid's own, straight down. Turned to the side, as its petals stand, the gold mirrored the blue tiles of the wall. */
export const DOWN = 0.6
/** Never so far that a corner would look into its own sheet. */
function lean(g: THREE.BufferGeometry, k: number) { const n = g.getAttribute('normal') as THREE.BufferAttribute, v = new THREE.Vector3(); for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i); const own = Math.min(k, v.y > 0 ? 0.75 / (1 + v.y) : 1); v.multiplyScalar(1 - own); v.y -= own; v.normalize(); n.setXYZ(i, v.x, v.y, v.z) } return g }
export function capital(light: Light, down: number = DOWN) {
  const s = new Sheet(light)
  { const l = NECK, d = lengths(l), n = 72; s.lay(l.length - 1, n, (i, j) => ({ a: j / n, r: l[i][0], y: l[i][1], u: (j / n) * TAU * LID.of * (8 / LID.leaves), v: BEADS[0] - 0.12 + d[i] * 0.42 }), (i) => side(l, i)) }
  { const l = BUD, d = lengths(l), n = 56, all = d[d.length - 1]; s.lay(l.length - 1, n, (i, j) => ({ a: j / n, r: l[i][0], y: l[i][1], u: (j / n) * TAU * LID.of * (8 / LID.leaves), v: 0.25 + (d[i] / all) * 2.4 }), (i) => side(l, i)) }
  for (const row of PETALS) {
    const l = row.line, d = lengths(l), all = d[d.length - 1], rows = 10, across = 6
    const mid = (t: number) => { let i = 1; while (i < l.length - 1 && d[i] < t * all) i++; const k = (t * all - d[i - 1]) / (d[i] - d[i - 1]); return { r: l[i - 1][0] + (l[i][0] - l[i - 1][0]) * k, y: l[i - 1][1] + (l[i][1] - l[i - 1][1]) * k, out: side(l, i) } }
    for (let k = 0; k < row.n; k++) s.lay(rows, across, (i, j) => { const t = i / rows, w = (j / across) * 2 - 1, q = mid(t), half = along(PETAL, t), cup = 0.07 * w * w * half; return { a: (k + row.turn + (w * half * row.wide) / 2) / row.n, r: q.r - cup, y: q.y + cup * 0.8, u: (k + 0.5) * SECTOR + w * half * SECTOR * 0.485, v: 4.77 - LID.eye + t * 2.12 } }, (i) => mid(i / rows).out)
  }
  return lean(s.made(), down)
}

export const NAMES = { ring: 'ceiling ring', eye: 'ceiling eye', capital: 'ceiling capital' } as const
/** Adds them to a form of the storey of the Lamp, before it is dressed; every other room stays as it is. Returns how many triangles came. */
export function ceiling(room: string, form: THREE.Object3D): number {
  if (!/^shaft-lamp(-far)?$/.test(room)) return 0
  form.updateMatrixWorld(true); let lid: THREE.Mesh | null = null; form.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.Material).name === LID.skin) lid = m }); if (!lid) return 0
  const own = lid as THREE.Mesh, inner = lightRound(own.geometry, own.matrixWorld, LID.eye), outer = lightRound(own.geometry, own.matrixWorld, LID.slot[0]); if (!inner || !outer) return 0
  let n = 0; for (const [name, g] of [[NAMES.ring, slotRing(outer)], [NAMES.eye, throat(inner)], [NAMES.capital, capital(inner)]] as const) { const m = new THREE.Mesh(g, own.material); m.name = name; form.add(m); n += g.index!.count / 3 }
  form.updateMatrixWorld(true); return n
}
/** Before a picture: the ring goes with the railing, and the capital shows only to who looks up from below. */
export function rideCeiling(root: THREE.Object3D, gong: number, eye: { x: number; y: number; z: number }) {
  for (const shape of root.children) for (const m of shape.children) {
    if (m.name === NAMES.capital) m.visible = capitalShown(gong, eye)
    else if (m.name === NAMES.ring) { const y = ringAt(gong) - LID.y; if (m.matrix.elements[13] !== y) { m.matrix.makeTranslation(0, y, 0); m.updateMatrixWorld(true) } }
  }
}
