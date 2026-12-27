/** The copper sheet on the screen: both sides and the edge follow rules.ts, and every small furrow is a slope that the light reads. In metres, lying in x and y, its front towards +z. */
import * as THREE from 'three'
import { CELL, FINE, HALF, read, type Sheet as Work } from './rules'

const G = 168, ROW = G + 1, SIDE = ROW * ROW, MM = 0.001, THICK = 0.7, RIM = G * 4
export class Sheet {
  readonly geometry = new THREE.BufferGeometry(); readonly slopes: THREE.DataTexture; private p = new Float32Array((SIDE * 2 + RIM * 2) * 3); private px = new Uint16Array(FINE * FINE * 4)
  /** The places of the edge, once round. */
  private rim = Array.from({ length: RIM }, (_, k) => { const i = k % G; return k < G ? i : k < G * 2 ? G + i * ROW : k < G * 3 ? SIDE - 1 - i : (G - i) * ROW })
  constructor() {
    const g = this.geometry, all = this.p.length / 3, n = new Float32Array(all * 3), m = new Float32Array(all * 3), ix: number[] = []
    for (let j = 0; j < ROW; j++) for (let i = 0; i < ROW; i++) { const o = j * ROW + i, x = (i / G) * 2 * HALF - HALF, y = (j / G) * 2 * HALF - HALF; for (const [q, s] of [[o, 1], [o + SIDE, -1]]) { m.set([x, y, s], q * 3); n[q * 3 + 2] = s; this.p[q * 3] = x * MM; this.p[q * 3 + 1] = y * MM } if (i < G && j < G) { const a = o, b = o + 1, c = o + ROW, d = c + 1; ix.push(a, b, d, a, d, c, a + SIDE, d + SIDE, b + SIDE, a + SIDE, c + SIDE, d + SIDE) } }
    this.rim.forEach((o, k) => { const at = SIDE * 2 + k * 2, side = [[0, -1], [1, 0], [0, 1], [-1, 0]][Math.floor(k / G)], next = SIDE * 2 + ((k + 1) % RIM) * 2; for (const q of [at, at + 1]) { n.set([side[0], side[1], 0], q * 3); m.set([m[o * 3], m[o * 3 + 1], 0], q * 3); this.p[q * 3] = this.p[o * 3]; this.p[q * 3 + 1] = this.p[o * 3 + 1] } ix.push(at, at + 1, next, next, at + 1, next + 1) })
    const pos = new THREE.BufferAttribute(this.p, 3); pos.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pos); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('aMM', new THREE.BufferAttribute(m, 3)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.075)
    const t = (this.slopes = new THREE.DataTexture(this.px, FINE, FINE, THREE.RGBAFormat, THREE.HalfFloatType)); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false
  }
  /** After a tap: only what it changed. */
  shape(w: Work) {
    const [a, b, c, d] = w.box, { p, px } = this; if (c <= a || d <= b) return; w.box = [FINE, FINE, 0, 0]
    const lo = (v: number) => Math.max(0, Math.floor((v / FINE) * G) - 1), hi = (v: number) => Math.min(G, Math.ceil((v / FINE) * G) + 1), j0 = lo(b), j1 = hi(d), at = this.geometry.attributes.position as THREE.BufferAttribute
    for (let j = j0; j <= j1; j++) for (let i = lo(a); i <= hi(c); i++) { const o = j * ROW + i, x = (i / G) * 2 * HALF - HALF, y = (j / G) * 2 * HALF - HALF, z = read(w.h, x, y) + read(w.g, x, y) * 0.85; p[o * 3 + 2] = (z + THICK / 2) * MM; p[(o + SIDE) * 3 + 2] = (z - THICK / 2) * MM }
    this.rim.forEach((o, k) => { const q = SIDE * 2 + k * 2; p[q * 3 + 2] = p[o * 3 + 2]; p[(q + 1) * 3 + 2] = p[(o + SIDE) * 3 + 2] })
    const from = j0 * ROW * 3, many = (j1 - j0 + 1) * ROW * 3; at.addUpdateRange(from, many); at.addUpdateRange(from + SIDE * 3, many); at.addUpdateRange(SIDE * 6, RIM * 6); at.needsUpdate = true
    const half = THREE.DataUtils.toHalfFloat, z = (i: number, j: number) => { const o = (j < 0 ? 0 : j >= FINE ? FINE - 1 : j) * FINE + (i < 0 ? 0 : i >= FINE ? FINE - 1 : i); return w.h[o] + w.g[o] }
    for (let j = Math.max(0, b - 5); j < Math.min(FINE, d + 5); j++) for (let i = Math.max(0, a - 5); i < Math.min(FINE, c + 5); i++) { const o = (j * FINE + i) * 4, m = z(i, j); px[o] = half((z(i + 1, j) - z(i - 1, j)) / (2 * CELL)); px[o + 1] = half((z(i, j + 1) - z(i, j - 1)) / (2 * CELL)); px[o + 2] = half((z(i + 4, j) + z(i - 4, j) + z(i, j + 4) + z(i, j - 4)) / 4 - m); px[o + 3] = half(m) } this.slopes.needsUpdate = true
  }
  dispose() { this.geometry.dispose(); this.slopes.dispose() }
}
/** The front as it would look in a low light, for the small picture beside the tools. */
export function sketch(w: Work, c: CanvasRenderingContext2D) {
  const n = c.canvas.width, img = c.createImageData(n, n), k = (HALF * 2) / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * k - HALF, y = HALF - (j + 0.5) * k, e = 0.45, z = (u: number, v: number) => read(w.h, u, v) + read(w.g, u, v), sx = (z(x + e, y) - z(x - e, y)) / (2 * e), sy = (z(x, y + e) - z(x, y - e)) / (2 * e), l = 1 / Math.hypot(sx, sy, 1), lit = Math.max(0, (sx * 0.55 - sy * 0.6 + 0.62) * l), s = 0.22 + 0.95 * lit, o = (j * n + i) * 4; img.data[o] = Math.min(255, 205 * s); img.data[o + 1] = Math.min(255, 128 * s); img.data[o + 2] = Math.min(255, 92 * s); img.data[o + 3] = 255 } c.putImageData(img, 0, 0)
}
