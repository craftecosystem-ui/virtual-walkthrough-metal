/**
 * Lays the wares of the bazaar on the table of the middle stall (src/metal/market/table.ts) and writes them as one file, src/metal/market/table.bin.
 *   npx tsx scripts/market/table.ts [--look=<file.obj>]
 * The forms are those of the panel (market/forms.ts) in their finest drawing. They lose triangles only as far as the eye at arm's length cannot tell, `near`, and once more for who comes from afar, `far`.
 * How open each point lies to the sky, among its neighbours and over the cloth, is counted with rays; the light itself is the room's, in the engine.
 */
import fs from 'node:fs'
import path from 'node:path'
import * as THREE from 'three'
import { MeshoptSimplifier as S } from 'meshoptimizer'
import { MeshBVH } from 'three-mesh-bvh'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { drawn, type How } from '../../src/metal/market/forms'
import { BOARD, CLOTH, LAID, RAIL, type Laid } from '../../src/metal/market/table'
import { WARE_IDS, type Ware } from '../../src/metal/market/wares'

/** RAYS=12 in the surroundings: a quick look at forms and places. */
const RAYS = Number(process.env.RAYS ?? 120), HERE = import.meta.dirname, OUT = path.join(HERE, '../../src/metal/market/table.bin'), LAYER: Record<How | 'plain' | 'woven', number> = { beaten: 0, turned: 1, forged: 2, plain: 3, woven: 4 }
/** Triangles for all wares and the cloth together, and by how much a normal between two kept lines may be off. */
const BENT = 0.0011, NEAR = { most: 28240, bend: 0.42 }, FAR = { most: 1500, bend: 9 }
/** The panel lights its pictures as a studio does. Under the canopy the metals have the colours they mirror with, so that copper, brass and bell metal are told apart; iron is rubbed bright by hands. */
const BRIGHT: Record<string, number[]> = { d8a94c: [0.86, 0.66, 0.29], c9774f: [0.88, 0.45, 0.29], c29a5e: [0.72, 0.58, 0.4], c9c7c0: [0.74, 0.73, 0.7], '4b4a4b': [0.17, 0.16, 0.15] }
interface Part { at: number[]; n: number[]; uv: number[]; ix: number[]; tone: number[]; make: [rough: number, metal: number, layer: number, deep: number]; grids?: Grid[]; mid?: number[]; wire?: boolean; thin?: boolean; hung?: boolean; bent?: boolean }
/** Every turned, bent or round shape is a net of lines: point (a, b) is `from + a * step + b`. `kin`: nets that were turned together and must keep the same lines round. */
interface Grid { from: number; as: number; step: number; kin: string }
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

/** The nets a shape is made of, or null where it is none. */
function nets(g: THREE.BufferGeometry, kin: string): Grid[] | null {
  const ix = g.index?.array, n = g.attributes.position.count; if (!ix) return null; const up = [...Array(n).keys()], root = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }; for (let i = 0; i < ix.length; i += 3) { up[root(ix[i + 1])] = root(ix[i]); up[root(ix[i + 2])] = root(ix[i]) }
  // a pole of a ball is one place and several points, some of which no triangle uses
  const out: Grid[] = []; for (let i = 0; i < ix.length; ) { const r = root(ix[i]); let lo = n, hi = 0, step = 0; for (; i < ix.length && root(ix[i]) === r; i += 3) for (const [x, y] of [[0, 1], [1, 2], [2, 0]]) { const p = ix[i + x], q = ix[i + y], d = Math.abs(p - q); lo = Math.min(lo, p, q); hi = Math.max(hi, p, q); if (d > 1 && (!step || d < step)) step = d }
    // the shorter way across a square is one less than the step, or the step itself where it is two
    const size = hi - lo + 1, good = [step + 1, step].find((c) => step && size % c === 0 && (size / c - 1) % 8 === 0); if (!good) return null; out.push({ from: lo, as: size / good, step: good, kin }) }
  return out
}
/** One ware in its parts, by the finest drawing. */
function parts(w: Ware): Part[] {
  const g = drawn(w), out: Part[] = [], v = V(); g.updateMatrixWorld(true)
  g.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; const old = m.geometry, G = old as THREE.BufferGeometry & { parameters?: Record<string, number> }, kind = old.type, own = kind === 'SphereGeometry' || kind === 'TorusGeometry' || kind === 'TubeGeometry' || kind === 'BufferGeometry'
    if (!old.index) m.geometry = toCreasedNormals(old, 0.6); const { position: p, normal: n, uv } = m.geometry.attributes, k = new THREE.Matrix3().getNormalMatrix(m.matrixWorld), s = m.material as THREE.MeshStandardMaterial, told = s.userData as { how?: How; deep?: number }
    const q: Part = { at: [], n: [], uv: [], ix: m.geometry.index ? [...m.geometry.index.array] : [...Array(p.count).keys()], tone: BRIGHT[s.color.getHexString()] ?? s.color.toArray(), make: [s.roughness, s.metalness, LAYER[told.how ?? 'plain'], told.deep ?? 0] }
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); q.at.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(k).normalize(); q.n.push(v.x, v.y, v.z); q.uv.push(uv.getX(i), uv.getY(i)) }
    if (own) {
      q.thin = w !== 'plate' || o.parent!.children.length < 4; q.hung = w === 'bell'; q.bent = kind === 'TubeGeometry'; q.mid = V().setFromMatrixPosition(m.matrixWorld).toArray()
      const c = G.parameters, kin = `${w} ${o.parent!.uuid}`
      if (kind === 'SphereGeometry') q.grids = [{ from: 0, as: c!.heightSegments + 1, step: c!.widthSegments + 1, kin: '' }]
      else if (kind === 'TorusGeometry') { q.grids = [{ from: 0, as: c!.radialSegments + 1, step: c!.tubularSegments + 1, kin }]; q.wire = c!.tube < 0.0025; if (c!.tube < 0.0007) return } // a scratched line thinner than a point of the screen
      else if (kind === 'TubeGeometry') q.grids = [{ from: 0, as: c!.tubularSegments + 1, step: c!.radialSegments + 1, kin: '' }]
      else { const l = nets(old, kin); if (!l) throw new Error(`${w}: a shape that is no net`); q.grids = l }
      for (const e of q.grids) if (e.from + e.as * e.step > p.count) throw new Error(`${w}: ${kind} is no net of ${e.as} by ${e.step}`)
    } else {
      // corners of one place that look the same way are one corner
      const to = new Map<string, number>(), here = [...Array(p.count).keys()].map((i) => { const k = [...q.at.slice(i * 3, i * 3 + 3).map((c) => Math.round(c * 2e5)), ...q.n.slice(i * 3, i * 3 + 3).map((c) => Math.round(c * 12))].join(' '); if (!to.has(k)) to.set(k, i); return to.get(k)! }); q.ix = q.ix.map((i) => here[i])
    }
    out.push(own ? q : faced(q))
  })
  return out
}
/** The side a triangle shows is the side its normals look to; one without a surface is left out. */
function faced(q: Part): Part {
  const a = V(), b = V(), c = V(), e = V(), ix: number[] = []; for (let i = 0; i < q.ix.length; i += 3) { const [x, y, z] = q.ix.slice(i, i + 3); a.fromArray(q.at, x * 3); b.fromArray(q.at, y * 3).sub(a); c.fromArray(q.at, z * 3).sub(a); b.cross(c); if (b.lengthSq() < 1e-18) continue; e.fromArray(q.n, x * 3).add(a.fromArray(q.n, y * 3)).add(a.fromArray(q.n, z * 3)); ix.push(x, ...(b.dot(e) < 0 ? [z, y] : [y, z])) }
  const to = new Map<number, number>(), r: Part = { tone: q.tone, make: q.make, at: [], n: [], uv: [], ix: [] }; for (const i of ix) { let j = to.get(i); if (j === undefined) { to.set(i, (j = to.size)); r.at.push(...q.at.slice(i * 3, i * 3 + 3)); r.n.push(...q.n.slice(i * 3, i * 3 + 3)); r.uv.push(...q.uv.slice(i * 2, i * 2 + 2)) } r.ix.push(j) } return r
}
/** Which of `n` lines are kept so that no point between two of them lies more than `off` beside the straight way from one to the other. `round`: the lines close to a ring and are kept evenly. */
function kept(n: number, others: number, at: (i: number, o: number) => THREE.Vector3, look: (i: number, o: number) => THREE.Vector3, off: number, bend: number, round: number | null, within: (i: number, o: number) => boolean = () => false): number[] {
  if (round) return Array.from({ length: round + 1 }, (_, i) => Math.round((i / round) * (n - 1)))
  const o = [...new Set([0, 0.13, 0.25, 0.4, 0.5, 0.63, 0.75, 0.9].map((t) => Math.round(t * (others - 1))))], keep = new Set([0, n - 1]), line = new THREE.Line3(), near = V()
  const split = (a: number, b: number) => { let worst = 1, w = -1; for (let i = a + 1; i < b; i++) for (const k of o) { line.start.copy(at(a, k)); line.end.copy(at(b, k)); const p = at(i, k), t = line.closestPointToPointParameter(p, true), d = line.closestPointToPoint(p, true, near).distanceTo(p) / off * (within(i, k) ? 0.7 : 1), e = look(a, k).lerp(look(b, k), t).normalize().distanceTo(look(i, k)) / bend, m = Math.max(d, d > 0.12 ? (within(i, k) ? 0.4 : 1) * e * Math.min(1, line.distance() / 0.016) ** 2 : 0); if (m > worst) { worst = m; w = i } } if (w > 0) { keep.add(w); split(a, w); split(w, b) } }
  split(0, n - 1); return [...keep].sort((a, b) => a - b)
}
/** How many even lines a ring of this girth needs. */
const quarters = (n: number) => Math.ceil(n / 4) * 4, roundOf = (r: number, off: number, least: number) => Math.max(least, Math.ceil(Math.PI / Math.acos(Math.max(0, 1 - off / Math.max(r, off)))))
function lighter(l: Part[], k: { off: number; bend: number }): Part[] {
  const far = k.bend > 1, P = (p: Part, i: number) => V().fromArray(p.at, i * 3), N = (p: Part, i: number) => V().fromArray(p.n, i * 3), out: Part[] = [], girth = new Map<string, number>()
  const shape = (p: Part, g: Grid) => { const A = (a: number, b: number) => P(p, g.from + a * g.step + b), span = (n: number, f: (i: number) => THREE.Vector3) => { const b = new THREE.Box3(); for (let i = 0; i < n; i++) b.expandByPoint(f(i)); return b.getSize(V()).length() / 2 / Math.SQRT2 }, mid = (n: number) => [0, 0.25, 0.5, 0.75].map((t) => Math.round(t * (n - 1))), shut = (n: number, o: number, f: (i: number, o: number) => THREE.Vector3) => mid(o).every((c) => f(0, c).distanceTo(f(n - 1, c)) < 1e-5)
    return { ra: Math.max(...mid(g.step).map((b) => span(g.as, (a) => A(a, b)))), rb: Math.max(...[...Array(g.as).keys()].map((a) => span(g.step, (b) => A(a, b)))), shutA: g.as > 5 && shut(g.as, g.step, A), shutB: g.step > 5 && shut(g.step, g.as, (i, o) => A(o, i)) } }
  const all = l.flatMap((p) => (p.grids ?? []).map((g) => ({ p, g, s: shape(p, g) }))); for (const { g, s } of all) if (g.kin) { const key = `${g.kin} ${s.shutB && g.step > 48 ? g.step : g.as}`, r = s.shutB && g.step > 48 ? s.rb : s.ra; girth.set(key, Math.max(girth.get(key) ?? 0, r)) }
  for (const p of l) {
    if (!p.grids) { const [ix] = S.simplifyWithAttributes(new Uint32Array(p.ix), new Float32Array(p.at), 3, new Float32Array(p.n), 3, far ? [0, 0, 0] : [0.02, 0.02, 0.02], null, 0, k.off, far ? ['ErrorAbsolute', 'Permissive', 'Prune'] : ['ErrorAbsolute']); if (ix.length) out.push(faced({ ...p, ix: [...ix] })); continue }
    // a wall is 1 to 3 mm thick, and so much the thinned lines may lie off on both of its sides: the inner side moves in, or it would come through the outer one. At the mouth, where both are seen, it stays
    let low = Infinity, high = -Infinity; if (!far) for (const q of l) if (q.grids?.[0].kin && q.grids[0].kin === p.grids[0].kin) for (let i = 1; i < q.at.length; i += 3) { low = Math.min(low, q.at[i]); high = Math.max(high, q.at[i]) }
    const own = p.at, moved = [...own], step = Math.min(k.off, 0.0031), into = (i: number) => { const y = own[i * 3 + 1], t = Math.min(1, Math.max(0, ((p.hung ? y - low : high - y) - 0.004) / 0.012)); for (let d = 0; d < 3; d++) moved[i * 3 + d] = own[i * 3 + d] + p.n[i * 3 + d] * step * t }, seen = new Set<number>()
    const ix: number[] = []; for (const { g, s } of all.filter((q) => q.p === p)) {
      const thin = Math.min(s.ra, s.rb); if (far && thin < k.off * 0.6) continue
      // the inner side of a vessel's wall is seen through its mouth alone
      const inside = g.kin ? (i: number) => { const c = P(p, i).sub(V().fromArray(p.mid!)); c.y = 0; return c.dot(N(p, i)) < -0.3 * c.length() } : undefined, at = (a: number, b: number) => g.from + a * g.step + b, both = girth.get(`${g.kin} ${g.step}`), those = girth.get(`${g.kin} ${g.as}`), ring = (r: number, kin: number | undefined, n: number) => { const c = roundOf(kin ?? r, k.off * (far ? 1 : 0.34), kin === undefined ? (far ? 3 : r < 0.002 ? 3 : r < 0.004 ? 7 : r < 0.008 ? 10 : 12) : far ? 5 : r < 0.012 ? 8 : 12); return Math.min(n - 1, kin === undefined || far ? c : quarters(c)) }
      // a bent rod shows its corners before anything else does
      const A = kept(g.as, g.step, (i, o) => P(p, at(i, o)), (i, o) => N(p, at(i, o)), far ? k.off : p.bent ? BENT : Math.min(k.off, 0.0031), k.bend, s.shutA ? ring(s.ra, g.kin && g.as > 48 ? those : undefined, g.as) : null, inside && ((i, o) => inside(at(i, o)))), B = kept(g.step, g.as, (i, o) => P(p, at(o, i)), (i, o) => N(p, at(o, i)), far ? k.off : Math.min(k.off, 0.0031), k.bend, s.shutB ? ring(s.rb, g.kin && g.step > 48 ? both : undefined, g.step) : null, inside && ((i, o) => inside(at(o, i))))
      for (let i = 0; i + 1 < A.length; i++) for (let j = 0; j + 1 < B.length; j++) { const a = at(A[i], B[j]), b = at(A[i + 1], B[j]), c = at(A[i + 1], B[j + 1]), d = at(A[i], B[j + 1]); ix.push(a, b, d, c, d, b) }
      if (!far && inside && p.thin) for (const i of A) for (const j of B) { const e = at(i, j); if (inside(e) && !seen.has(e)) { seen.add(e); into(e) } }
    }
    // the side of a thin wire that lies against its vessel
    if (p.wire) for (let i = ix.length - 3; i >= 0; i -= 3) { const c = V(), n = V(); for (let j = 0; j < 3; j++) { c.add(P(p, ix[i + j])); n.add(N(p, ix[i + j])) } c.multiplyScalar(1 / 3).sub(V().fromArray(p.mid!)); if (n.normalize().dot(c.normalize()) < -0.5) ix.splice(i, 3) }
    // from afar nobody sees into a vessel or under it
    if (far) for (let i = ix.length - 3; i >= 0; i -= 3) { const g = p.grids[0]; if (!g.kin) break; const c = V(), n = V(); for (let j = 0; j < 3; j++) { c.add(P(p, ix[i + j])); n.add(N(p, ix[i + j])) } const mid = V().fromArray(p.mid!); c.multiplyScalar(1 / 3).sub(mid); n.normalize(); c.y = 0; if (n.y < -0.75 || (c.length() > 0.004 && n.dot(c.normalize()) < -0.3)) ix.splice(i, 3) }
    if (ix.length) out.push(faced({ ...p, at: moved, ix }))
  }
  return out
}
const RAD = Math.PI / 180
/** Where a piece stands in the museum. It rests on its lowest point; what hangs, hangs by its loop over the rail. */
function placed(l: Laid, whole: Part[]): THREE.Matrix4 {
  const tip = new THREE.Matrix4(); if (l.ware === 'plate') tip.makeRotationX(-0.42) // its picture shows it raised towards the eye
  if (l.tip) tip.makeRotationFromEuler(new THREE.Euler(l.tip[0] * RAD, 0, l.tip[1] * RAD))
  const turn = new THREE.Matrix4().makeRotationY(-l.turn * RAD), m = new THREE.Matrix4().makeScale(l.size, l.size, l.size).premultiply(tip).premultiply(turn), v = V(), b = new THREE.Box3(); for (const p of whole) for (let i = 0; i < p.at.length; i += 3) b.expandByPoint(v.fromArray(p.at, i).applyMatrix4(m))
  const x = BOARD.x - (l.hangs ? RAIL.b : l.b), z = BOARD.z - l.a
  if (l.hangs) { const loop = l.ware === 'bell' ? V(0, 0.1534, 0) : V(-0.0715, 0.2895, 0).applyAxisAngle(V(0, 0, 1), -0.2); loop.multiplyScalar(l.size); return m.premultiply(new THREE.Matrix4().makeTranslation(x - loop.x, RAIL.y + RAIL.r - loop.y, z)) }
  const mid = b.getCenter(V()); return m.premultiply(new THREE.Matrix4().makeTranslation(x - (l.tip || l.ware === 'weights' ? mid.x : 0), BOARD.y + CLOTH.thick - b.min.y - 0.0004, z - (l.tip || l.ware === 'weights' ? mid.z : 0)))
}
function moved(p: Part, m: THREE.Matrix4, tint: number): Part { const k = new THREE.Matrix3().getNormalMatrix(m), v = V(), at: number[] = [], n: number[] = []; for (let i = 0; i < p.at.length; i += 3) { at.push(...v.fromArray(p.at, i).applyMatrix4(m).toArray()); n.push(...v.fromArray(p.n, i).applyMatrix3(k).normalize().toArray()) } return { ...p, at, n, tone: p.make[1] > 0.5 ? p.tone.map((c, i) => c * (1 + tint * [1, 0.8, 0.5][i])) : p.tone } }

/** A handloom cloth, undyed with dark blue bands, so that dark iron is seen on it too and the metal is lit from below: it lies on the board and falls over its front edge in soft folds. */
function cloth(far = false): Part[] {
  const { half, to, thick, drop } = CLOTH, blue = [0.03, 0.05, 0.13], undyed = [0.56, 0.47, 0.34], out: Part[] = [], along = [-half, -half + 0.035, -half + 0.06, -half + 0.07, -half + 0.078, half - 0.078, half - 0.07, half - 0.06, half - 0.035, half], R = 0.008
  // `s`: metres along the cloth, from its back over the board and down to the hem
  const down = to + drop, over = [0, to - R, down - 0.05, down - 0.042, down - 0.032, down - 0.012, down], light = (i: number, l: number[], w: number[]) => w.includes(i)
  const point = (a: number, s: number) => {
    const b = to - s, wave = 0.0007 * Math.sin(a * 23 + 2 * Math.sin(b * 9)) * Math.min(1, s * 8); if (b > R) return V(BOARD.x - b, BOARD.y + thick + wave, BOARD.z - a)
    const t = Math.min(1, (R - b) / (R * 1.6)), q = (t * Math.PI) / 2, fall = Math.max(0, R - b - R * 1.6), k = Math.min(1, fall / drop), fold = k * (0.011 * Math.sin(a * 21 + 0.8 * Math.sin(a * 5)) + 0.006 * Math.sin(a * 47 + 1)) + 0.012 * k
    return V(BOARD.x - R + (R + thick) * Math.sin(q) + Math.max(-0.001, fold), BOARD.y - R + (R + thick) * Math.cos(q) - fall, BOARD.z - a)
  }
  for (let i = 0; i + 1 < along.length; i++) for (let j = 0; j + 1 < over.length; j++) {
    const wide = along[i + 1] - along[i], long = over[j + 1] - over[j], top = j === 0, n = far ? (wide > 1 ? 12 : 1) : wide > 1 ? 36 : 1, m = far ? 1 : top ? 1 : long > 0.05 ? 5 : long > 0.015 ? 2 : 1, band = light(i, along, [1, 3, 5, 7]) || light(j, over, [2, 4]), p: Part = { at: [], n: [], uv: [], ix: [], tone: band ? blue : undyed, make: [0.94, 0, LAYER.woven, 0.8] }
    for (let y = 0; y <= m; y++) for (let x = 0; x <= n; x++) {
      const a = along[i] + (wide * x) / n, s = over[j] + (long * y) / m, e = 0.0008, c = point(a, s), da = point(a + e, s).sub(point(a - e, s)), ds = point(a, s + e).sub(point(a, s - e)); p.at.push(...c.toArray()); p.n.push(...da.cross(ds).normalize().multiplyScalar(-1).toArray()); p.uv.push(a / 0.12, s / 0.12)
    }
    for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) { const k = y * (n + 1) + x; p.ix.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2) }
    // up and out is where it is seen from
    if (p.n[1] < 0 || (Math.abs(p.n[1]) < 0.3 && p.n[0] < 0)) p.n = p.n.map((c) => -c)
    { const a = V().fromArray(p.at, p.ix[0] * 3), b = V().fromArray(p.at, p.ix[1] * 3).sub(a), c = V().fromArray(p.at, p.ix[2] * 3).sub(a); if (b.cross(c).dot(V().fromArray(p.n, p.ix[0] * 3)) < 0) for (let q = 0; q < p.ix.length; q += 3) [p.ix[q + 1], p.ix[q + 2]] = [p.ix[q + 2], p.ix[q + 1]] }
    out.push(p)
  }
  return out
}
const geometry = (l: Part[]) => { const g = new THREE.BufferGeometry(), at: number[] = [], ix: number[] = []; for (const p of l) { const k = at.length / 3; for (const v of p.at) at.push(v); for (const i of p.ix) ix.push(i + k) } g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); return g }
const REACH = 0.4, GOLD = Math.PI * (3 - Math.sqrt(5))
/** What share of the sky over a point is free, by the weight it has there. What stands in the way gives a part of its own light back. */
function open(bvh: MeshBVH, p: THREE.Vector3, n: THREE.Vector3, rays: number, off = 0.0015): number {
  const t = Math.abs(n.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0), a = t.clone().cross(n).normalize(), b = n.clone().cross(a), o = p.clone().addScaledVector(n, off), r = new THREE.Ray(o, V()); let free = 0
  for (let i = 0; i < rays; i++) { const u = (i + 0.5) / rays, s = Math.sqrt(u), f = i * GOLD; r.direction.copy(n).multiplyScalar(Math.sqrt(1 - u)).addScaledVector(a, s * Math.cos(f)).addScaledVector(b, s * Math.sin(f)); const h = bvh.raycastFirst(r, THREE.DoubleSide, 0, REACH); free += h ? 0.12 + 0.6 * (h.distance / REACH) ** 1.5 : 1 }
  return free / rays
}
const half = (v: number) => THREE.DataUtils.toHalfFloat(v)
/** All parts as one drawing, with what each point is made of. */
/** What no visitor sees from before the table, near or from the ways above, is not drawn: the back and the foot of every ware. */
const EYES = [-62.1, -61.2, -59.5, -55].flatMap((x) => [16.6, 17.2, 20.5].flatMap((y) => [-6, -2.6, -1, 0, 1, 2.6, 6].map((z) => V(x, y, z))))
function shown(p: Part): Part { const a = V(), b = V(), c = V(), ix: number[] = []; for (let i = 0; i < p.ix.length; i += 3) { a.fromArray(p.at, p.ix[i] * 3); b.fromArray(p.at, p.ix[i + 1] * 3).sub(a); c.fromArray(p.at, p.ix[i + 2] * 3).sub(a); b.cross(c); if (EYES.some((e) => c.copy(e).sub(a).dot(b) > 0)) ix.push(p.ix[i], p.ix[i + 1], p.ix[i + 2]) } return faced({ ...p, ix }) }
function joined(l: Part[], bvh: MeshBVH, rays: number) {
  const n = l.reduce((s, p) => s + p.at.length / 3, 0), at = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Uint16Array(n * 2), tone = new Uint8Array(n * 4), make = new Uint8Array(n * 4), ix: number[] = []; let k = 0; const p3 = V(), n3 = V()
  for (const p of l) {
    const c = p.at.length / 3, box = new THREE.Vector2(Math.floor(Math.min(...p.uv.filter((_, i) => !(i % 2)))), Math.floor(Math.min(...p.uv.filter((_, i) => i % 2))))
    for (let i = 0; i < c; i++) {
      p3.fromArray(p.at, i * 3).toArray(at, (k + i) * 3); n3.fromArray(p.n, i * 3); for (let d = 0; d < 3; d++) { nor[(k + i) * 4 + d] = Math.round(n3.getComponent(d) * 127); tone[(k + i) * 4 + d] = Math.round(Math.sqrt(Math.min(1, p.tone[d])) * 255) }
      tone[(k + i) * 4 + 3] = Math.round(open(bvh, p3, n3, rays) * 255); uv[(k + i) * 2] = half(p.uv[i * 2] - box.x); uv[(k + i) * 2 + 1] = half(p.uv[i * 2 + 1] - box.y); make.set([Math.round(p.make[0] * 255), Math.round(p.make[1] * 255), p.make[2], Math.round(p.make[3] * 255)], (k + i) * 4)
    }
    for (const i of p.ix) ix.push(i + k); k += c
  }
  if (n > 65535) throw new Error(`${n} points are too many`); return { points: n, triangles: ix.length / 3, blocks: [at, nor, uv, tone, make, new Uint16Array(ix)] as const }
}

await S.ready
const whole = new Map(WARE_IDS.map((w) => [w, parts(w)] as const)), light = (k: { off: number; bend: number }) => new Map([...whole].map(([w, l]) => [w, lighter(l, k)] as const)), count = (l: Part[]) => l.reduce((s, p) => s + p.ix.length / 3, 0)
/** The finest drawing within the number: every ware may lie equally far from its finest form. */
function within(k: typeof NEAR, rest: number, lo: number, hi: number) { let best = light({ off: hi, bend: k.bend }); for (let i = 0; i < 8; i++) { const off = Math.sqrt(lo * hi), m = light({ off, bend: k.bend }), n = LAID.reduce((s, l) => s + count(m.get(l.ware)!), 0); console.log(`${(off * 1000).toFixed(2)} mm: ${n}`); if (n + rest <= k.most) { best = m; hi = off } else lo = off } console.log(`${k.most}: at most ${(hi * 1000).toFixed(2)} mm off`); return best }
const near = within(NEAR, count(cloth()), 0.0008, 0.01), far = within(FAR, count(cloth(true)), 0.002, 0.03)
for (const w of WARE_IDS) console.log(`${w}: ${count(whole.get(w)!)} triangles, near ${count(near.get(w)!)}, far ${count(far.get(w)!)}`)
const spots = LAID.map((l) => placed(l, whole.get(l.ware)!)), tint = LAID.map((_, i) => ((((i * 7919) % 13) / 12) - 0.5) * 0.16), all = (m: Map<Ware, Part[]>) => LAID.flatMap((l, i) => m.get(l.ware)!.map((p) => moved(p, spots[i], tint[i])))
const goods = all(near), afar = all(far), board = new THREE.BoxGeometry(BOARD.deep, 0.11, BOARD.half * 2); board.translate(BOARD.x - BOARD.deep / 2, BOARD.y - 0.055, BOARD.z)
const solid = geometry([...goods, ...cloth(), { at: [...board.attributes.position.array], n: [], uv: [], ix: [...board.index!.array], tone: [], make: [0, 0, 0, 0] }]), bvh = new MeshBVH(solid)
const boxes = LAID.map((l, i) => { const b = new THREE.Box3(), v = V(); for (const p of near.get(l.ware)!) for (let k = 0; k < p.at.length; k += 3) b.expandByPoint(v.fromArray(p.at, k).applyMatrix4(spots[i])); return { ware: l.ware, min: b.min.toArray().map((v) => +v.toFixed(4)), max: b.max.toArray().map((v) => +v.toFixed(4)) } })
const drawings = { near: joined([...goods.map(shown).filter((p) => p.ix.length), ...cloth()], bvh, RAYS), far: joined([...afar.map(shown).filter((p) => p.ix.length), ...cloth(true)], bvh, Math.min(96, RAYS)) }
// what the wares take from the cloth and the cloth from itself: a picture that lies over the board
const cell = 0.0075, w = Math.round((2 * CLOTH.half) / cell), h = Math.round((CLOTH.to - 0.012) / cell), shade = new Uint8Array(w * h), up = V(0, 1, 0), over = new MeshBVH(geometry(goods)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) shade[y * w + x] = Math.round(255 * Math.min(0.9, 1 - open(over, V(BOARD.x - 0.012 - (y + 0.5) * cell, BOARD.y + CLOTH.thick, BOARD.z + CLOTH.half - (x + 0.5) * cell), up, Math.min(100, RAYS), 0.0006)))
const blocks: ArrayBufferView[] = [], head = { boxes, shade: { w, h, cell }, near: { points: drawings.near.points, triangles: drawings.near.triangles }, far: { points: drawings.far.points, triangles: drawings.far.triangles } }; for (const k of ['near', 'far'] as const) blocks.push(...drawings[k].blocks); blocks.push(shade)
const pad = (b: Buffer, by = 0) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, by)]), said = pad(Buffer.from(JSON.stringify(head)), 32), size = Buffer.alloc(4); size.writeUInt32LE(said.length); const file = Buffer.concat([size, said, ...blocks.map((b) => pad(Buffer.from(b.buffer, b.byteOffset, b.byteLength)))]); fs.writeFileSync(OUT, file)
console.log(`${count(goods) + count(cloth()) - drawings.near.triangles} triangles left out that nobody sees`); console.log(`${LAID.length} pieces; wares near ${count(goods)}, far ${count(afar)}; with the cloth ${drawings.near.triangles} and ${drawings.far.triangles}; ${(file.length / 1000).toFixed(0)} kB`)
// two pieces that stand in one another
for (let i = 0; i < boxes.length; i++) for (let j = 0; j < i; j++) { const a = boxes[i], b = boxes[j], cut = [0, 1, 2].map((k) => Math.min(a.max[k], b.max[k]) - Math.max(a.min[k], b.min[k])); if (cut.every((c) => c > 0.004)) console.log(`near one another: ${j} ${b.ware} and ${i} ${a.ware}, ${cut.map((c) => (c * 1000).toFixed(0))} mm`) }
