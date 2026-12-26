/** The iron on the screen: a skin over the slices of rules.ts, made anew after every blow. Its own measures: the plate's end at 0, the bar along +x, the curve towards -y. */
import * as THREE from 'three'
import { MOST, placeOf, SIDE, type Iron } from './rules'

const MM = 0.001, AROUND = 20
/** Where a slice lies: its middle, the way of the bar there, and how thick it is. */
export interface Spot { x: number; y: number; z: number; turn: number; a: number; b: number }
/** The iron flows: what one blow leaves as a step is seen a little rounded. */
const soft = (l: readonly number[], k: number) => { let s = 0, w = 0; for (let j = -3; j <= 3; j++) { const v = l[k + j]; if (v !== undefined) { const g = 4 - Math.abs(j); s += v * g; w += g } } return s / w }
export interface Outline { above: string; beside: string; hole: [x: number, depth: number] | null }
export class Bar {
  readonly geometry = new THREE.BufferGeometry()
  private p = new Float32Array((MOST + 3) * AROUND * 3); private n = new Float32Array((MOST + 3) * AROUND * 3); private h = new Float32Array((MOST + 3) * AROUND * 3)
  spots: Spot[] = []; long = 0
  constructor() {
    const g = this.geometry, ix: number[] = []; for (const [k, v] of [['position', this.p], ['normal', this.n], ['aHeat', this.h]] as const) { const a = new THREE.BufferAttribute(v, 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a) }
    for (let j = 0; j < MOST + 2; j++) for (let i = 0; i < AROUND; i++) { const a = j * AROUND + i, b = j * AROUND + ((i + 1) % AROUND), c = a + AROUND, d = b + AROUND; ix.push(a, b, c, b, d, c) } g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.12, 0, 0), 0.4)
  }
  /** Rows run from the point (0) to the plate. */
  shape(q: Iron) {
    const n = q.l.length, S: Spot[] = new Array(n); let x = 0, y = 0, turn = 0
    for (let k = n - 1; k >= 0; k--) { const l = q.l[k] * MM, mid = turn + (q.bend[k] * Math.PI) / 360, dx = Math.cos(mid), dy = -Math.sin(mid), side = k > n * 0.6 ? -1 : 1; S[k] = { x: x + (dx * l) / 2, y: y + (dy * l) / 2, z: Math.min(0, soft(q.b, k) - SIDE) * 0.5 * MM, turn: mid, a: soft(q.a, k) * MM, b: soft(q.b, k) * MM }; const o = side * Math.min(0, soft(q.a, k) - SIDE) * 0.5 * MM; S[k].x += Math.sin(mid) * o; S[k].y += Math.cos(mid) * o; x += dx * l; y += dy * l; turn += (q.bend[k] * Math.PI) / 180 }
    this.spots = S; let long = 0; for (const v of q.l) long += v; this.long = long * MM
    let row = 0; const ring = (k: number, f: number, end: number) => {
      const s = S[k], L = q.l[k] * MM, cx = Math.cos(s.turn), cy = -Math.sin(s.turn), ux = Math.sin(s.turn), uy = Math.cos(s.turn), X = s.x + cx * L * f, Y = s.y + cy * L * f, a = s.a / 2, b = s.b / 2, c = Math.min(a, b) * 0.3 + 0.0003, up = S[Math.max(0, k - 1)], dn = S[Math.min(n - 1, k + 1)], run = Math.max(1e-6, Math.hypot(up.x - dn.x, up.y - dn.y)), ga = (dn.a - up.a) / 2 / run, gb = (dn.b - up.b) / 2 / run
      for (let i = 0; i < AROUND; i++) {
        const side = Math.floor(i / 5), t = ((side + (i % 5) / 4) * Math.PI) / 2, ca = Math.cos(t), sa = Math.sin(t), sx = side === 0 || side === 3 ? 1 : -1, sy = side < 2 ? 1 : -1, v = end > 1 ? 0 : 1, w = (sx * (b - c) + ca * c) * v, h = (sy * (a - c) + sa * c) * v, o = (row * AROUND + i) * 3
        this.p[o] = X + ux * h; this.p[o + 1] = Y + uy * h; this.p[o + 2] = s.z + w
        // the slope along the bar leans the skin towards the thinner end
        const lean = end ? (k === 0 ? 3 : -3) * (end > 1 ? 9 : 0.4) : Math.abs(sa) * ga + Math.abs(ca) * gb, nx = lean * cx + sa * ux, ny = lean * cy + sa * uy, q0 = 1 / Math.hypot(nx, ny, ca); this.n[o] = nx * q0; this.n[o + 1] = ny * q0; this.n[o + 2] = ca * q0
        this.h[o] = q.t[k] / 1500; this.h[o + 1] = q.scale[k]; this.h[o + 2] = q.burnt[k]
      }
      row++
    }
    ring(0, 0.5, 2); ring(0, 0.5, 1); for (let k = 0; k < n; k++) ring(k, 0, 0); ring(n - 1, -0.5, 1); if (row < MOST + 3) ring(n - 1, -0.5, 2)
    const g = this.geometry; for (const k of ['position', 'normal', 'aHeat']) g.attributes[k].needsUpdate = true; g.setDrawRange(0, (row - 1) * AROUND * 6)
  }
  /** Only the heat and the scale, when nothing was struck. */
  warm(q: Iron) { const n = q.l.length; for (let r = 0; r < n + 4; r++) { const k = Math.max(0, Math.min(n - 1, r - 2)), t = q.t[k] / 1500; for (let i = 0; i < AROUND; i++) { const o = (r * AROUND + i) * 3; if (o + 2 < this.h.length) { this.h[o] = t; this.h[o + 1] = q.scale[k]; this.h[o + 2] = q.burnt[k] } } } this.geometry.attributes.aHeat.needsUpdate = true }
  /** The iron as two small drawings in millimetres, from above and from the side: the plate at the left, the point at the right. */
  outline(q: Iron): Outline {
    const S = this.spots, h = q.hole
    /* piece by piece, each turned the same way round, so that a bar that comes back over itself stays filled */
    const run = (f: (s: Spot, side: number) => [number, number]) => { let d = ''; for (let i = 1; i < S.length; i++) { const p = [f(S[i - 1], 1), f(S[i], 1), f(S[i], -1), f(S[i - 1], -1)], area = p.reduce((sum, a, k) => { const b = p[(k + 1) % 4]; return sum + a[0] * b[1] - b[0] * a[1] }, 0); if (area < 0) p.reverse(); d += `M${p.map(([x, y]) => `${(x / MM).toFixed(1)} ${(y / MM).toFixed(1)}`).join('L')}Z` } return d }
    return { above: run((s, m) => [s.x, s.z + (m * s.b) / 2]), beside: run((s, m) => [s.x + (Math.sin(s.turn) * m * s.a) / 2, -s.y - (Math.cos(s.turn) * m * s.a) / 2]), hole: h ? [this.hole(q) / MM, h.depth] : null }
  }
  at(k: number): Spot { return this.spots[Math.max(0, Math.min(this.spots.length - 1, k))] }
  /** Where the hole goes, in the bar's own measures. */
  hole(q: Iron) { return q.hole ? this.long && placeOf(q, q.hole.slice, true) * MM : 0 }
  dispose() { this.geometry.dispose() }
}
