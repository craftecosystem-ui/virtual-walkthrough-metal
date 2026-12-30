import * as THREE from 'three'
import { shadeMaterial } from './rest'

/** How much of the light a work keeps from the surface it stands on: 0 none to 255 all, over a rectangle in metres. */
export interface Foot { data: Uint8Array; size: number; min: [x: number, z: number]; max: [x: number, z: number] }
export const SIZE = 48
/** The light of a room is stored in points about so wide. What is wider than this lies in it already. */
const STORED = 0.02
/** The seam is drawn a little towards the eye, so that it never flickers with its stand: seen flat and from some metres that is up to this much of height. A sheet that lies lower, such as the bottom of a copper pan, would let it through as a black patch. */
const THIN = 0.012
/** So many small sums make one step, about a millisecond on a laptop. */
const WORK = 50000

/** The triangles of a work that look up and lie so low over the surface at `y` that the seam would be seen through them. `at`: its points, `index`: their triangles, or none if every three points are one. Appended to `out`, corner by corner. */
export function lidsOf(at: ArrayLike<number>, index: ArrayLike<number> | null, y: number, out: number[] = []): number[] {
  const top = y + THIN, n = index ? index.length : at.length / 3
  for (let i = 0; i + 2 < n; i += 3) {
    const a = (index ? index[i] : i) * 3, b = (index ? index[i + 1] : i + 1) * 3, c = (index ? index[i + 2] : i + 2) * 3
    if (at[a + 1] > top || at[b + 1] > top || at[c + 1] > top || (at[b + 2] - at[a + 2]) * (at[c] - at[a]) - (at[b] - at[a]) * (at[c + 2] - at[a + 2]) <= 0) continue
    out.push(at[a], at[a + 1], at[a + 2], at[b], at[b + 1], at[b + 2], at[c], at[c + 1], at[c + 2])
  }
  return out
}
/** Which points of the picture lie under such triangles, with all four neighbours: the seam round the edge of the work stays. */
function* under(lids: ArrayLike<number>, left: number, back: number, cell: number): Generator<void, Uint8Array> {
  const m = new Uint8Array(SIZE * SIZE), out = new Uint8Array(SIZE * SIZE)
  for (let i = 0; i + 8 < lids.length; i += 9) {
    if (i && i % 18000 === 0) yield
    const x = [0, 3, 6].map((k) => (lids[i + k] - left) / cell - 0.5), z = [2, 5, 8].map((k) => (lids[i + k] - back) / cell - 0.5), d = (z[1] - z[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (z[0] - z[2])
    for (let k = 0; k < 3; k++) { const X = Math.round(x[k]), Z = Math.round(z[k]); if (X >= 0 && Z >= 0 && X < SIZE && Z < SIZE) m[Z * SIZE + X] = 1 }
    if (!d) continue
    for (let Z = Math.max(0, Math.ceil(Math.min(...z))); Z <= Math.min(SIZE - 1, Math.max(...z)); Z++) for (let X = Math.max(0, Math.ceil(Math.min(...x))); X <= Math.min(SIZE - 1, Math.max(...x)); X++) {
      const p = ((z[1] - z[2]) * (X - x[2]) + (x[2] - x[1]) * (Z - z[2])) / d, q = ((z[2] - z[0]) * (X - x[2]) + (x[0] - x[2]) * (Z - z[2])) / d; if (p >= 0 && q >= 0 && p + q <= 1) m[Z * SIZE + X] = 1
    }
  }
  for (let z = 1; z < SIZE - 1; z++) for (let x = 1; x < SIZE - 1; x++) { const k = z * SIZE + x; if (m[k] && m[k - 1] && m[k + 1] && m[k - SIZE] && m[k + SIZE]) out[k] = 1 }
  return out
}

/** `at`: points of the work, `y`: the height of the surface below it, all in metres. Each point is a small level lid over the surface; the share of the sky it hides is reckoned, and only what the stored light is too coarse to hold is kept. `lids`: what of the work the seam would be seen through (lidsOf); there it is left out. In small steps, for it is reckoned while somebody walks: in one piece it held a picture up. */
export function* footSteps(at: ArrayLike<number>, y: number, lids: ArrayLike<number> = []): Generator<void, Foot | null> {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (let i = 0; i < at.length; i += 3) { if (i && i % 60000 === 0) yield; if (at[i + 1] - y > STORED * 1.5) continue; x0 = Math.min(x0, at[i]); x1 = Math.max(x1, at[i]); z0 = Math.min(z0, at[i + 2]); z1 = Math.max(z1, at[i + 2]) }
  if (!(x1 >= x0)) return null
  const wide = Math.max(x1 - x0, z1 - z0, 0.004), pad = Math.min(STORED, Math.max(0.004, wide * 0.25)), cell = (wide + 2 * pad) / SIZE, left = (x0 + x1 - wide) / 2 - pad, back = (z0 + z1 - wide) / 2 - pad, low = new Float32Array(SIZE * SIZE).fill(Infinity)
  for (let i = 0; i < at.length; i += 3) { if (i && i % 60000 === 0) yield; const h = Math.max(0, at[i + 1] - y); if (h > STORED * 1.5) continue; const x = Math.floor((at[i] - left) / cell), z = Math.floor((at[i + 2] - back) / cell); if (x >= 0 && z >= 0 && x < SIZE && z < SIZE) low[z * SIZE + x] = Math.min(low[z * SIZE + x], h) }
  const hid = new Float32Array(SIZE * SIZE), share = (cell * cell) / Math.PI, least = cell * 0.6; let work = 0; yield
  for (let k = 0; k < low.length; k++) {
    if (low[k] === Infinity) continue; const h = Math.max(low[k], least), h2 = h * h, far = Math.min(SIZE, Math.ceil((h * 4) / cell)), X = k % SIZE, Z = (k / SIZE) | 0
    if ((work += Math.min(SIZE, 2 * far + 1) ** 2) > WORK) { work = 0; yield }
    for (let z = Math.max(0, Z - far); z <= Math.min(SIZE - 1, Z + far); z++) for (let x = Math.max(0, X - far); x <= Math.min(SIZE - 1, X + far); x++) { const q = h2 + ((x - X) ** 2 + (z - Z) ** 2) * cell * cell; hid[z * SIZE + x] += (share * h2) / (q * q) }
  }
  yield; for (let k = 0; k < hid.length; k++) hid[k] = Math.min(1, hid[k])
  const r = Math.max(1, Math.round(STORED / cell / 2)), once = (from: Float32Array, step: number, line: number) => { const b = new Float32Array(from.length); for (let l = 0; l < SIZE; l++) for (let i = 0; i < SIZE; i++) { let s = 0; for (let j = Math.max(0, i - r); j <= Math.min(SIZE - 1, i + r); j++) s += from[l * line + j * step]; b[l * line + i * step] = s / (2 * r + 1) } return b }
  const coarse = once(once(hid, 1, SIZE), SIZE, 1), data = new Uint8Array(SIZE * SIZE)
  for (let k = 0; k < data.length; k++) { const x = k % SIZE, z = (k / SIZE) | 0, rim = Math.min(1, Math.min(x, z, SIZE - 1 - x, SIZE - 1 - z) / 3), kept = (1 - Math.min(0.97, hid[k])) / (1 - Math.min(0.9, coarse[k])); data[k] = Math.round(255 * rim * Math.min(0.9, Math.max(0, 1 - kept))) }
  if (lids.length) { yield; const hides = yield* under(lids, left, back, cell); for (let k = 0; k < data.length; k++) if (hides[k]) data[k] = 0 }
  return { data, size: SIZE, min: [left, back], max: [left + cell * SIZE, back + cell * SIZE] }
}
export function footOf(at: ArrayLike<number>, y: number, lids: ArrayLike<number> = []): Foot | null { for (const s = footSteps(at, y, lids); ;) { const r = s.next(); if (r.done) return r.value } }
/** The same for a thing as it stands now, from its own shapes: where it stands is read before the first step, so that it may be lifted meanwhile. */
export function footUnder(thing: THREE.Object3D, y: number): Generator<void, Foot | null> {
  const parts: { g: THREE.BufferGeometry; to: THREE.Matrix4 }[] = []; thing.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) parts.push({ g: m.geometry, to: m.matrixWorld.clone() }) })
  return (function* () {
    const at: number[] = [], lids: number[] = [], v = new THREE.Vector3()
    for (const { g, to } of parts) {
      const p = g.attributes.position, all = new Float32Array(p.count * 3), ix = g.index?.array ?? null, n = ix ? ix.length : p.count
      for (let i = 0; i < p.count; i++) { if (i && i % 5000 === 0) yield; v.fromBufferAttribute(p, i).applyMatrix4(to).toArray(all, i * 3); if (v.y < y + 0.035) at.push(v.x, v.y, v.z) }
      for (let i = 0; i < n; i += 60000) { yield; lidsOf(ix ? all : all.subarray(i * 3, (i + 60000) * 3), ix && ix.subarray(i, i + 60000), y, lids) }
    }
    return yield* footSteps(at, y, lids)
  })()
}

/** The level triangles of a surface at one height, inside a rectangle or touching it. Corners of triangles in, the same out. */
export function levelAt(at: ArrayLike<number>, y: number, min: readonly [number, number], max: readonly [number, number], off = 0.0015): number[] {
  const out: number[] = []
  for (let i = 0; i + 8 < at.length; i += 9) {
    if (Math.abs(at[i + 1] - y) > off || Math.abs(at[i + 4] - y) > off || Math.abs(at[i + 7] - y) > off) continue
    if (Math.max(at[i], at[i + 3], at[i + 6]) < min[0] || Math.min(at[i], at[i + 3], at[i + 6]) > max[0] || Math.max(at[i + 2], at[i + 5], at[i + 8]) < min[1] || Math.min(at[i + 2], at[i + 5], at[i + 8]) > max[1]) continue
    for (let k = 0; k < 9; k++) out.push(at[i + k])
  }
  return out
}

/** The dark seam under a work, laid on the very triangles of its stand, so that it never hangs over an edge. */
export function footMesh(f: Foot, level: readonly number[]): THREE.Mesh {
  const g = new THREE.BufferGeometry(), uv = new Float32Array((level.length / 3) * 2), t = new THREE.DataTexture(f.data as Uint8Array<ArrayBuffer>, f.size, f.size, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true
  for (let i = 0; i < level.length / 3; i++) { uv[i * 2] = (level[i * 3] - f.min[0]) / (f.max[0] - f.min[0]); uv[i * 2 + 1] = (level[i * 3 + 2] - f.min[1]) / (f.max[1] - f.min[1]) }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(level), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); const m = new THREE.Mesh(g, shadeMaterial(t)); m.name = 'foot'; m.renderOrder = -1; m.matrixAutoUpdate = false; return m
}
