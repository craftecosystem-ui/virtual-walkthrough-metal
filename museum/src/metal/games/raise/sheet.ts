/** The sheet on the screen: both its sides and its edge, made anew after every blow from rules.ts, and the marks of the hammer as slopes that the light reads. In metres; the axis stands upright, the mouth looks up. */
import * as THREE from 'three'
import { buckle, FINE, form, read, readCell, readRound, heightAt, R0, RINGS, shape, TEXEL, THICK, type Bowl } from './rules'

const ROWS = 58, COLS = 168, SIDE = (ROWS + 1) * COLS, ALL = SIDE * 2 + COLS * 3, MM = 0.001, TAU = Math.PI * 2
export interface Spot { p: THREE.Vector3; /** outwards */ n: THREE.Vector3; /** towards the edge */ t: THREE.Vector3 }
export class Sheet {
  readonly geometry = new THREE.BufferGeometry(); readonly marks: THREE.DataTexture; readonly form = form()
  private p = new Float32Array(ALL * 3); private n = new Float32Array(ALL * 3); private t = new Float32Array(ALL * 3); private s = new Float32Array(ALL * 4); private h = new Float32Array(ALL * 2); private px = new Uint16Array(FINE * FINE * 4)
  constructor() {
    const g = this.geometry, ix: number[] = []; for (const [k, v, w] of [['position', this.p, 3], ['normal', this.n, 3], ['aT', this.t, 3], ['aS', this.s, 4], ['aH', this.h, 2]] as const) { const a = new THREE.BufferAttribute(v, w); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a) }
    const strip = (from: number, rows: number, flip: boolean) => { for (let i = 0; i < rows; i++) for (let j = 0; j < COLS; j++) { const a = from + i * COLS + j, b = from + i * COLS + ((j + 1) % COLS), c = a + COLS, d = b + COLS; if (flip) ix.push(a, b, c, b, d, c); else ix.push(a, c, b, b, c, d) } }
    strip(0, ROWS, false); strip(SIDE, ROWS, true); strip(SIDE * 2, 2, false); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.03, 0), 0.12)
    for (let o = 0; o < ALL; o++) this.h[o * 2 + 1] = o < SIDE ? 1 : o < SIDE * 2 ? -1 : 0
    const m = (this.marks = new THREE.DataTexture(this.px, FINE, FINE, THREE.RGBAFormat, THREE.HalfFloatType)); m.minFilter = m.magFilter = THREE.LinearFilter; m.generateMipmaps = false
  }
  /** After a blow: the shape, and the slopes where the hammer fell. */
  shape(b: Bowl) {
    shape(b, this.form); const { p, n, t, s: S } = this, f = this.form, mid = new Float32Array(SIDE * 3)
    for (let j = 0; j < COLS; j++) { const a = (j / COLS) * TAU, ca = Math.cos(a), sa = Math.sin(a), end = readRound(b.cut, a)
      for (let i = 0; i <= ROWS; i++) { const s = (end * i) / ROWS, o = i * COLS + j, r = read(f.r, s, a), z = read(f.z, s, a), w = s > 38 ? buckle(b, s, a) : 0; let x = r, y = z
        if (w) { const q = Math.max(0, s - 2), dr = r - read(f.r, q, a), dz = z - read(f.z, q, a), l = Math.hypot(dr, dz) || 1; x += (dz / l) * w; y -= (dr / l) * w }
        mid[o * 3] = x * ca; mid[o * 3 + 1] = y; mid[o * 3 + 2] = x * sa; const k = o * 4; S[k] = s * ca; S[k + 1] = s * sa; S[k + 2] = s > 1 ? Math.max(0.35, r / s) : 1 } }
    for (let i = 0; i <= ROWS; i++) for (let j = 0; j < COLS; j++) {
      const o = (i * COLS + j) * 3, up = (Math.min(ROWS, i + 1) * COLS + j) * 3, dn = (Math.max(0, i - 1) * COLS + j) * 3, e = (i * COLS + ((j + 1) % COLS)) * 3, w = (i * COLS + ((j + COLS - 1) % COLS)) * 3; let tx = mid[up] - mid[dn], ty = mid[up + 1] - mid[dn + 1], tz = mid[up + 2] - mid[dn + 2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l
      let ax = mid[e] - mid[w], ay = mid[e + 1] - mid[w + 1], az = mid[e + 2] - mid[w + 2]; if (i === 0) { const a = (j / COLS) * TAU; ax = -Math.sin(a); ay = 0; az = Math.cos(a) }
      let nx = ty * az - tz * ay, ny = tz * ax - tx * az, nz = tx * ay - ty * ax; const q = Math.hypot(nx, ny, nz) || 1; nx /= q; ny /= q; nz /= q
      const k = o / 3, dent = heightAt(b.skin, S[k * 4], S[k * 4 + 1]), half = THICK / 2, inn = o + SIDE * 3
      p[o] = (mid[o] + nx * (half + dent)) * MM; p[o + 1] = (mid[o + 1] + ny * (half + dent) + half) * MM; p[o + 2] = (mid[o + 2] + nz * (half + dent)) * MM; p[inn] = (mid[o] + nx * (dent * 0.6 - half)) * MM; p[inn + 1] = (mid[o + 1] + ny * (dent * 0.6 - half) + half) * MM; p[inn + 2] = (mid[o + 2] + nz * (dent * 0.6 - half)) * MM
      n[o] = nx; n[o + 1] = ny; n[o + 2] = nz; n[inn] = -nx; n[inn + 1] = -ny; n[inn + 2] = -nz; t[o] = t[inn] = tx; t[o + 1] = t[inn + 1] = ty; t[o + 2] = t[inn + 2] = tz
      const c = (k + SIDE) * 4; S[c] = S[k * 4]; S[c + 1] = S[k * 4 + 1]; S[c + 2] = S[k * 4 + 2]
      if (i === ROWS) for (let m = 0; m < 3; m++) { const L = SIDE * 2 + m * COLS + j, y = L * 3, from = m === 2 ? inn : o, lean = 1 - m, far = m === 1 ? THICK * 0.4 * MM : 0
        for (let d = 0; d < 3; d++) { const N = [nx, ny, nz][d], T = [tx, ty, tz][d]; p[y + d] = (m === 1 ? (p[o + d] + p[inn + d]) / 2 : p[from + d]) + T * far; n[y + d] = m === 1 ? T : T * 0.8 + N * lean * 0.6; t[y + d] = T } S[L * 4] = S[k * 4]; S[L * 4 + 1] = S[k * 4 + 1]; S[L * 4 + 2] = S[k * 4 + 2] }
    }
    for (const k of ['position', 'normal', 'aT']) this.geometry.attributes[k].needsUpdate = true; this.slopes(b); this.stain(b)
  }
  private slopes(b: Bowl) { const [a, c, d, e] = b.skin.box, h = b.skin.h, x0 = Math.max(0, a - 1), y0 = Math.max(0, c - 1), x1 = Math.min(FINE, d + 1), y1 = Math.min(FINE, e + 1), half = THREE.DataUtils.toHalfFloat
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const o = y * FINE + x, l = h[y * FINE + Math.max(0, x - 1)], r = h[y * FINE + Math.min(FINE - 1, x + 1)], u = h[Math.max(0, y - 1) * FINE + x], v = h[Math.min(FINE - 1, y + 1) * FINE + x]; this.px[o * 4] = half((r - l) / (2 * TEXEL)); this.px[o * 4 + 1] = half((v - u) / (2 * TEXEL)); this.px[o * 4 + 2] = half(h[o]); this.px[o * 4 + 3] = 0x3c00 } this.marks.needsUpdate = true }
  /** Only heat and black skin, when nothing was struck. */
  stain(b: Bowl) {
    const { s: S, h: H } = this
    for (let i = 0; i <= ROWS; i++) for (let j = 0; j < COLS; j++) { const o = i * COLS + j, a = (j / COLS) * TAU, s = Math.hypot(S[o * 4], S[o * 4 + 1]), k = readCell(b.black, s, a), u = Math.min(RINGS - 1, (s / R0) * RINGS) | 0, t = b.heat[u]; S[o * 4 + 3] = S[(o + SIDE) * 4 + 3] = k; H[o * 2] = H[(o + SIDE) * 2] = t; if (i === ROWS) for (let m = 0; m < 3; m++) { const L = SIDE * 2 + m * COLS + j; S[L * 4 + 3] = k * 0.8; H[L * 2] = t } }
    this.geometry.attributes.aS.needsUpdate = true; this.geometry.attributes.aH.needsUpdate = true
  }
  /** A place on the outer side. */
  at(b: Bowl, s: number, a: number): Spot {
    const f = this.form, e = Math.min(s, readRound(b.cut, a)), P = (q: number, w: number) => { const r = read(f.r, q, w); return new THREE.Vector3(r * Math.cos(w), read(f.z, q, w), r * Math.sin(w)) }, p = P(e, a), t = P(Math.min(R0, e + 2.5), a).sub(P(Math.max(0, e - 2.5), a)).normalize(), u = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), n = t.clone().cross(u).normalize()
    p.addScaledVector(n, THICK / 2); p.y += THICK / 2; return { p: p.multiplyScalar(MM), n, t }
  }
  /** Its cut through the middle up to the edge, in millimetres, for the small drawing. */
  outline(b: Bowl, a: number): string { let d = ''; const f = this.form, ends = [readRound(b.cut, a + Math.PI), readRound(b.cut, a)], pt = (s: number, w: number, m: number) => `${(m * read(f.r, s, w)).toFixed(1)} ${(-read(f.z, s, w)).toFixed(1)}`; for (let s = ends[0]; s > 0; s -= 5) d += `${d ? 'L' : 'M'}${pt(s, a + Math.PI, -1)}`; for (let s = 0; s < ends[1]; s += 5) d += `L${pt(s, a, 1)}`; d += `L${pt(ends[1], a, 1)}`; return d }
  dispose() { this.geometry.dispose(); this.marks.dispose() }
}
