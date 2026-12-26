/** The things of the smithy as shapes, in metres. The anvil is the one that stands in the Fire (outbox/9/scenes/rooms/fire/smith.py), measure for measure, with a finer skin. */
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type V = [number, number, number]
const TAU = Math.PI * 2
const plain = (g: THREE.BufferGeometry) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); return q }
export const join = (l: THREE.BufferGeometry[]) => { const g = mergeGeometries(l.map(plain)); if (!g) throw new Error('shapes that do not fit together'); return g }
/** A skin over rows of points, closed round if `loop`. Its normals look away from the inside. */
export function sheet(rows: V[][], loop = false): THREE.BufferGeometry {
  const n = rows[0].length, p: number[] = [], ix: number[] = []; for (const r of rows) for (const v of r) p.push(...v)
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - (loop ? 0 : 1); i++) { const a = j * n + i, b = j * n + ((i + 1) % n), c = a + n, d = b + n; ix.push(a, b, c, b, d, c) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g
}
/** Turns the skin inside out if it looks at the point. */
function outward(g: THREE.BufferGeometry, c: V) { const p = g.attributes.position, n = g.attributes.normal; let s = 0; for (let i = 0; i < p.count; i++) s += (p.getX(i) - c[0]) * n.getX(i) + (p.getY(i) - c[1]) * n.getY(i) + (p.getZ(i) - c[2]) * n.getZ(i); if (s < 0) { const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a) } g.computeVertexNormals() } return g }
/** A box with broken edges: `e` is how much is taken off them. */
export function block(x: number, y: number, z: number, e = 0.004, at: V = [0, 0, 0], n = 1): THREE.BufferGeometry {
  const s = new THREE.Shape(), a = x / 2 - e, b = y / 2 - e; s.moveTo(-a, -y / 2); s.lineTo(a, -y / 2); s.quadraticCurveTo(x / 2, -y / 2, x / 2, -b); s.lineTo(x / 2, b); s.quadraticCurveTo(x / 2, y / 2, a, y / 2); s.lineTo(-a, y / 2); s.quadraticCurveTo(-x / 2, y / 2, -x / 2, b); s.lineTo(-x / 2, -b); s.quadraticCurveTo(-x / 2, -y / 2, -a, -y / 2)
  const g = new THREE.ExtrudeGeometry(s, { depth: z - 2 * e, bevelEnabled: true, bevelSize: 0, bevelOffset: 0, bevelThickness: 0, bevelSegments: n, curveSegments: 3 }); g.translate(at[0], at[1], at[2] - z / 2 + e); return g
}
export const turned = (l: [number, number][], n = 40) => new THREE.LatheGeometry(l.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-5), y)), n)
/** A bar along a line of points, thick `r` at each. */
export function rod(l: V[], r: number | ((t: number) => number), n = 10, flat = 1): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(l.map((v) => new THREE.Vector3(...v))), m = Math.max(8, l.length * 6), f = c.computeFrenetFrames(m), of = typeof r === 'number' ? () => r : r, rows: V[][] = []
  for (let i = 0; i <= m; i++) { const p = c.getPointAt(i / m), R = of(i / m); rows.push(Array.from({ length: n }, (_, k) => { const a = (k / n) * TAU, v = p.clone().addScaledVector(f.normals[i], Math.cos(a) * R).addScaledVector(f.binormals[i], Math.sin(a) * R * flat); return [v.x, v.y, v.z] as V })) }
  const cap = (row: V[]) => { const q = row.reduce((s, v) => [s[0] + v[0] / n, s[1] + v[1] / n, s[2] + v[2] / n] as V, [0, 0, 0] as V); return row.map(() => q) }
  const mid = c.getPointAt(0.5); return outward(sheet([cap(rows[0]), rows[0], rows[0], ...rows.slice(1), rows[m], cap(rows[m])], true), [mid.x, mid.y, mid.z])
}

export const TOP = 0.335, HORN = (x: number) => { const t = Math.max(0, Math.min(1, (x - 0.196) / 0.285)); return { y: 0.313 + 0.012 * t * t, r: hornR(t) } }
const HT = [0, 0.12, 0.26, 0.42, 0.58, 0.73, 0.86, 0.95, 1], HR = [0.0465, 0.0462, 0.045, 0.0415, 0.036, 0.0275, 0.018, 0.01, 0]
function hornR(t: number) { let i = 0; while (i < HT.length - 2 && t > HT[i + 1]) i++; const k = (t - HT[i]) / (HT[i + 1] - HT[i]); return HR[i] + (HR[i + 1] - HR[i]) * k }
export const SQUARE = -0.229, ROUND = -0.185
/** London pattern: feet cut in on all four sides, waist, heel, struck face with a square and a round hole, a softer step, a round horn. Horn to +x, 0 under the feet. */
export function anvil(): { body: THREE.BufferGeometry; face: THREE.BufferGeometry; dark: THREE.BufferGeometry } {
  const rows = [[0, 0.18, 0.122, 0.02, 0.016], [0.03, 0.18, 0.122, 0.02, 0.016], [0.034, 0.177, 0.119, 0.0195, 0.0155], [0.046, 0.17, 0.112, 0.018, 0.014], [0.06, 0.15, 0.098, 0.014, 0.01], [0.08, 0.132, 0.084, 0.01, 0.006], [0.1, 0.115, 0.073, 0.006, 0.003], [0.12, 0.104, 0.066, 0.003, 0.001], [0.165, 0.096, 0.058, 0, 0], [0.205, 0.108, 0.056, 0, 0], [0.232, 0.134, 0.056, 0, 0], [0.248, 0.15, 0.05, 0, 0], [0.275, 0.146, 0.046, 0, 0]]
  const ring = rows.map(([y, hx, hz, dx, dz]) => { const c = 0.012, l: V[] = [], a: V[] = [], b: V[] = []; for (let i = 0; i <= 10; i++) { const t = -1 + i / 5, d = (1 + Math.cos(t * Math.PI)) / 2; a.push([t * (hx - c), y, hz - dz * d]); b.push([hx - dx * d, y, -t * (hz - c)]) } l.push(...a, ...b, ...a.map((v) => [-v[0], y, -v[2]] as V), ...b.map((v) => [-v[0], y, -v[2]] as V)); return l })
  const body: THREE.BufferGeometry[] = [outward(sheet(ring, true), [0, 0.12, 0])], face: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = []
  /** A bar of the top; `under`: its lower edge. The struck one has no lid: that is the face, with its holes. */
  const bar = (xs: number[], under: (x: number) => number, top: number, half: number, closed: boolean) => {
    const c = 0.0045, E = [0, 0.15, 0.4, 0.7, 1].map((k) => (k * Math.PI) / 2), sect = (x: number): V[] => { const l: V[] = []; for (const m of [1, -1]) { const p: V[] = E.map((a) => [x, top - c + c * Math.cos(a), m * (half - c + c * Math.sin(a))]); p.push([x, under(x) + 0.004, m * half], [x, under(x), m * (half - 0.004)]); l.push(...(m === 1 ? p : p.reverse())) } return l }
    const g = outward(sheet(xs.map(sect), closed), [(xs[0] + xs[xs.length - 1]) / 2, top - 0.04, 0]); body.push(g)
    for (const x of [xs[0], xs[xs.length - 1]]) { const s = sect(x), q = new THREE.Shape(s.map((v) => new THREE.Vector2(v[2], v[1]))), e = new THREE.ShapeGeometry(q), y = e.attributes.position; const sg = x === xs[0] ? -1 : 1; for (let i = 0; i < y.count; i++) y.setXYZ(i, x, y.getY(i), y.getX(i)); const ix = e.index!; for (let i = 0; i < ix.count; i += 3) { const [a, b, d] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], A = new THREE.Vector3().fromBufferAttribute(y, a), n = new THREE.Vector3().fromBufferAttribute(y, b).sub(A).cross(new THREE.Vector3().fromBufferAttribute(y, d).sub(A)); if (n.x * sg < 0) { ix.setX(i, b); ix.setX(i + 1, a) } } e.computeVertexNormals(); body.push(e) }
  }
  const heel = (x: number) => (x < -0.15 ? 0.292 + ((x + 0.272) / 0.122) * -0.046 : 0.246); bar([-0.272, -0.24, -0.21, -0.18, -0.15, -0.08, 0, 0.07, 0.13], heel, TOP, 0.0575, false); bar([0.13, 0.163, 0.196], (x) => 0.246 - ((x - 0.13) / 0.066) * 0.027, 0.318, 0.052, true)
  // the struck face, laid a hair over the bar, with its two holes
  const f = new THREE.Shape(), w = 0.0531; f.moveTo(-0.2715, -w); f.lineTo(0.1295, -w); f.lineTo(0.1295, w); f.lineTo(-0.2715, w); f.closePath()
  const sq = new THREE.Path(), h = 0.0105; sq.moveTo(SQUARE - h, -h); sq.lineTo(SQUARE - h, h); sq.lineTo(SQUARE + h, h); sq.lineTo(SQUARE + h, -h); sq.closePath(); const ro = new THREE.Path(); ro.absarc(ROUND, 0, 0.0075, 0, TAU, true); f.holes.push(sq, ro)
  const g = new THREE.ShapeGeometry(f, 20); g.rotateX(-Math.PI / 2); g.translate(0, TOP + 0.0004, 0); face.push(g)
  for (const [x, r, n] of [[SQUARE, 0.0149, 4], [ROUND, 0.0075, 20]] as const) { const t = new THREE.CylinderGeometry(r, r, 0.04, n, 1, true, n === 4 ? Math.PI / 4 : 0); t.scale(-1, 1, 1); const ix = t.index!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a) } t.computeVertexNormals(); const N = t.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, -t.attributes.position.getX(i) / r, 0, -t.attributes.position.getZ(i) / r); t.translate(x, TOP - 0.02, 0); dark.push(t); const d = new THREE.CircleGeometry(r * 1.02, n, n === 4 ? Math.PI / 4 : 0); d.rotateX(-Math.PI / 2); d.translate(x, TOP - 0.034, 0); dark.push(d) }
  const T = 28, horn: V[][] = []; for (let i = 0; i <= T; i++) { const t = Math.sin((i / T) * Math.PI * 0.5), x = 0.196 + 0.285 * t, r = Math.max(hornR(t), 0.0008) * (i === T ? 0.02 : 1), yt = 0.313 + 0.012 * t * t; horn.push(Array.from({ length: 32 }, (_, k) => { const a = (k / 32) * TAU; return [x, yt - r + r * Math.sin(a), r * Math.cos(a)] as V })) }
  face.push(outward(sheet(horn, true), [0.3, 0.275, 0])); return { body: join(body), face: join(face), dark: join(dark) }
}

/** A cross-peen hammer of a kilo and a half: its striking face looks to -y and sits at the origin; the handle runs to +z. */
export function hammer() {
  const s = 0.0195, oct = (y: number, r: number, x = 1): V[] => Array.from({ length: 8 }, (_, k) => { const a = ((k + 0.5) / 8) * TAU, q = r / Math.cos(Math.PI / 8); return [Math.cos(a) * q * x, y, Math.sin(a) * q] as V })
  const rows = [oct(0, 0.001), oct(0, s * 0.86), oct(0.0012, s * 0.95), oct(0.004, s), oct(0.024, s), oct(0.029, s * 0.86), oct(0.04, s * 0.84), oct(0.045, s * 1.02), oct(0.075, s * 1.02), oct(0.08, s * 0.88), oct(0.102, s * 0.72, 0.62), oct(0.114, s * 0.98, 0.26), oct(0.118, s * 0.94, 0.12), oct(0.1185, 0.001, 0.1)]
  const head = outward(sheet(rows, true), [0, 0.06, 0]).toNonIndexed(); head.computeVertexNormals()
  const haft = rod([[0, 0.06, -0.026], [0, 0.06, 0.03], [0.001, 0.0595, 0.12], [0, 0.058, 0.22], [0, 0.0575, 0.31], [0, 0.057, 0.36]], (t) => 0.0098 + 0.0035 * Math.sin(t * Math.PI * 1.05) + 0.002 * Math.max(0, t - 0.75) * 4, 14, 1.35); return { head, haft }
}
/** Tongs that hold at the origin; they run to -x, their jaws open towards +x. */
export function tongs() {
  const l: THREE.BufferGeometry[] = []; for (const m of [1, -1]) { l.push(rod([[0.028, m * 0.0135, 0], [0.004, m * 0.0125, 0], [-0.024, m * 0.017, 0], [-0.05, m * 0.013, 0], [-0.075, 0, m * 0.002], [-0.105, -m * 0.011, m * 0.002], [-0.2, -m * 0.017, 0], [-0.36, -m * 0.023, 0], [-0.54, -m * 0.027, 0], [-0.74, -m * 0.029, 0]], (t) => (t < 0.1 ? 0.0058 : 0.0062 - 0.0014 * t), 10, 1.25)) }
  const rivet = new THREE.CylinderGeometry(0.0085, 0.0085, 0.026, 16); rivet.rotateX(Math.PI / 2); rivet.translate(-0.075, 0, 0); l.push(rivet); return join(l)
}
export function lantern() {
  const base = turned([[0, 0], [0.046, 0], [0.05, 0.004], [0.05, 0.012], [0.045, 0.02], [0.034, 0.028], [0.03, 0.034], [0, 0.034]]), cap = turned([[0, 0.146], [0.026, 0.146], [0.03, 0.15], [0.036, 0.152], [0.034, 0.166], [0.03, 0.176], [0.014, 0.186], [0.012, 0.195], [0, 0.196]]), l: THREE.BufferGeometry[] = [base, cap]
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; l.push(rod([[Math.cos(a) * 0.041, 0.02, Math.sin(a) * 0.041], [Math.cos(a) * 0.046, 0.06, Math.sin(a) * 0.046], [Math.cos(a) * 0.045, 0.11, Math.sin(a) * 0.045], [Math.cos(a) * 0.032, 0.155, Math.sin(a) * 0.032]], 0.0017, 6)) }
  const ear = new THREE.TorusGeometry(0.0435, 0.0016, 8, 48); ear.rotateX(Math.PI / 2); ear.translate(0, 0.09, 0); l.push(ear)
  // the wire it hangs by: its top is the origin of the hanging thing
  l.push(rod([[0.036, 0.155, 0], [0.046, 0.19, 0], [0.034, 0.232, 0], [0.008, 0.2515, 0], [0, 0.2525, 0], [-0.008, 0.2515, 0], [-0.034, 0.232, 0], [-0.046, 0.19, 0], [-0.036, 0.155, 0]], 0.0016, 8))
  const glass = turned([[0.03, 0.035], [0.037, 0.05], [0.0405, 0.075], [0.04, 0.1], [0.034, 0.13], [0.028, 0.147]], 48), g = join(l); g.translate(0, -0.2535, 0); glass.translate(0, -0.2535, 0); return { iron: g, glass, flame: [0, -0.187, 0] as V }
}
/** The block under the anvil: oak with two hoops, a little out of round. */
export function log(r = 0.315, h = 0.52) {
  const wob = (a: number, y: number) => 1 + 0.018 * Math.sin(a * 3 + 1) + 0.011 * Math.sin(a * 7 + y * 6) + 0.006 * Math.sin(a * 17), n = 72, ring = (y: number, k: number): V[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, q = r * k * wob(a, y); return [Math.cos(a) * q, y, Math.sin(a) * q] as V })
  const side = outward(sheet([ring(0, 1), ring(h * 0.3, 1.005), ring(h * 0.7, 1), ring(h - 0.012, 0.99), ring(h - 0.003, 0.978)], true), [0, h / 2, 0]), top = outward(sheet([ring(h - 0.003, 0.978), ring(h, 0.965), ring(h, 0.5), ring(h, 0.001)], true), [0, 0, 0])
  const hoop = (y: number) => outward(sheet([[-0.018, 0.0035], [-0.018, 0.0085], [0.018, 0.0085], [0.018, 0.0035]].map(([d, o]) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, q = r * 1.004 * wob(a, y) + o; return [Math.cos(a) * q, y + d, Math.sin(a) * q] as V })), true), [0, y, 0])
  return { wood: join([side, top]), hoops: join([hoop(0.1), hoop(0.4)]) }
}
/** One lump of coal, out of shape. */
export function lump() { const raw = new THREE.IcosahedronGeometry(1, 2); raw.deleteAttribute('uv'); raw.deleteAttribute('normal'); const g = mergeVertices(raw, 1e-4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.17 * Math.sin(x * 4.1 + y * 2.7) + 0.13 * Math.sin(y * 5.3 - z * 4.4) + 0.08 * Math.sin(z * 9 + x * 7); p.setXYZ(i, x * k, y * k * 0.8, z * k) } g.computeVertexNormals(); return g }
/** The round tub of staves, open at the top: staves, hoops, and how high the water stands. */
export function tub(r = 0.25, h = 0.44) {
  const n = 22, l: THREE.BufferGeometry[] = []; for (let i = 0; i < n; i++) { const g = block((TAU * r) / n - 0.0016, h, 0.026, 0.004); g.translate(0, h / 2, r); g.rotateY((i / n) * TAU); l.push(g) }
  const hoop = (y: number) => { const c = new THREE.CylinderGeometry(r + 0.0165, r + 0.0165, 0.03, 48, 1, true); c.translate(0, y, 0); return c }, a = [0.09, h - 0.08].map(hoop); return { wood: join(l), hoops: join(a), water: h - 0.07, r: r - 0.012 }
}
