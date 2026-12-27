/** The bell and what is built round it, as shapes in metres. Own measures: the lip lies at height 0, the crown is up, the runner is at angle 0 (+x). */
import * as THREE from 'three'
import { rod, sheet, turned } from '../strike/shapes'
import { apart, BANDS, CORE, LONG, pieceAt, reach, ROUND, ROWS, type Bell } from './rules'

const MM = 0.001, TAU = Math.PI * 2
type V = [number, number, number]
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
/** A hand does not work like a lathe: how far the skin is off round there, in mm. */
const hand = (a: number, k: number) => 0.24 * Math.sin(a * 3 + k * 0.09 + 0.6) + 0.13 * Math.sin(a * 5 - k * 0.21) + 0.08 * Math.sin(a * 9 + k * 0.4)
export const PLINTH = 0.024, LOOP = 0.017, BASE = 0.063, CUP: V = [0.0515, -PLINTH, 0], CUPR = 0.0092
/** Where a rod stands: from the lip out and down to the foot of the mould. */
export const rodWay = (at: number): V[] => { const c = Math.cos((at / 180) * Math.PI), s = Math.sin((at / 180) * Math.PI); return [[0.0398, 0.0012], [0.0436, -0.003], [0.0485, -0.0085], [0.0512, -0.015], [0.0515, -PLINTH - 0.0015]].map(([r, y]) => [c * r, y, s * r] as V) }
export const runner = () => { const g = rod(rodWay(0), (t) => 0.0024 + 0.0066 * clamp((t - 0.55) / 0.45) ** 2, 16); return g }
export const ventRod = (at: number) => rod(rodWay(at), 0.0017, 10)
export const loop = () => rod([[-0.0085, 0.0735, 0], [-0.0098, 0.081, 0], [-0.0085, 0.0895, 0], [0, 0.0945, 0], [0.0085, 0.0895, 0], [0.0098, 0.081, 0], [0.0085, 0.0735, 0]], (t) => 0.0027 - 0.0004 * Math.sin(t * Math.PI), 14)
export const core = () => turned(CORE.map((c) => [c.r * MM, c.y * MM] as [number, number]).reverse(), 72)
export const plinth = () => turned([[0, -PLINTH - 0.0009], [0.0335, -PLINTH - 0.0008], [0.036, -PLINTH + 0.0011], [0.0364, -0.004], [0.0376, -0.0008], [0.0392, 0]], 72)
/** The hollow of the pouring cup, seen from inside. */
export const funnel = () => { const l: [number, number][] = []; for (let i = 0; i <= 10; i++) { const y = i / 10; l.push([lerp(0.0024, CUPR, y * y) + 0.0001, -0.011 - 0.013 * y]) } const g = turned(l, 28); g.translate(CUP[0], 0, 0); return g }

/** The wall of the bell, in wax or in brass: outside, over the lip, and inside. */
export class Wall {
  readonly geometry = new THREE.BufferGeometry(); private p: Float32Array; private n: Float32Array; private w: Float32Array; private f: Float32Array; private rows: number
  constructor(private high = 100, private round = 80) {
    this.rows = high * 2 + 3; const n = this.rows * round, g = this.geometry, ix: number[] = []; this.p = new Float32Array(n * 3); this.n = new Float32Array(n * 3); this.w = new Float32Array(n * 4); this.f = new Float32Array(n)
    for (const [k, v, s] of [['position', this.p, 3], ['normal', this.n, 3], ['aWall', this.w, 4], ['aFill', this.f, 1]] as const) { const a = new THREE.BufferAttribute(v, s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a) }
    for (let j = 0; j < this.rows - 1; j++) for (let i = 0; i < round; i++) { const a = j * round + i, b = j * round + ((i + 1) % round), c = a + round, d = b + round; ix.push(a, b, c, b, d, c) } g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.04, 0), 0.12)
  }
  /** `metal`: only as far as the brass has run, with its heat, seams and pores. */
  shape(q: Bell, metal: boolean, chill = 1) {
    const { high: H, round: C } = this, F = q.fill, cols = F.level.length, ways = Array.from({ length: C }, (_, i) => { const at = (i / C) * 360, x = (i / C) * cols, a = Math.floor(x) % cols; return { c: Math.cos((i / C) * TAU), s: Math.sin((i / C) * TAU), at: (i / C) * TAU, end: reach(q, at), a, b: (a + 1) % cols, t: x - Math.floor(x) } }), all = ROWS - 1
    for (let j = 0; j < H; j++) {
      const x = (j / (H - 1)) * all, k = Math.min(all - 1, Math.floor(x)), t = x - k, A = CORE[k], B = CORE[k + 1], r = lerp(A.r, B.r, t), y = lerp(A.y, B.y, t), nr = lerp(A.nr, B.nr, t), ny = lerp(A.ny, B.ny, t), th = lerp(q.wax[k], q.wax[k + 1], t), lean = (q.wax[Math.min(all, k + 2)] - q.wax[Math.max(0, k - 1)]) / ((Math.min(all, k + 2) - Math.max(0, k - 1)) * (LONG / all)), mm = (j / (H - 1)) * LONG
      for (let i = 0; i < C; i++) {
        const W = ways[i], left = metal ? (W.end >= all - 0.02 ? 9 : W.end - x + 0.35 * Math.sin(W.at * 7 + 1) + 0.22 * Math.sin(W.at * 13)) : th * 3 - 0.6, edge = metal ? Math.sqrt(clamp(left / 2.4)) : clamp(th / 0.5), T = Math.max(0.02, th * edge + hand(W.at, x) * Math.min(1, th / 2) * clamp(x / 6) * edge), roll = metal && left < 2.4 ? (1 - edge) * 1.3 : 0
        const put = (row: number, d: number, vr: number, vy: number) => { const v = row * C + i, o = v * 3, R = (r + nr * d) * MM, l = 1 / Math.hypot(vr, vy); this.p[o] = W.c * R; this.p[o + 1] = (y + ny * d) * MM; this.p[o + 2] = W.s * R; this.n[o] = W.c * vr * l; this.n[o + 1] = vy * l; this.n[o + 2] = W.s * vr * l; const u = v * 4; this.w[u] = row < H ? mm : -1; if (metal) { const cell = k * cols, heat = F.front[W.a] * (1 - W.t) + F.front[W.b] * W.t, deep = clamp((W.end - x) / 14); this.w[u + 1] = ((heat + Math.max(0, q.metal.t - heat) * deep * 0.7) * chill) / 1500; this.w[u + 2] = Math.min(1, 1.5 * lerp(F.seam[cell + W.a], F.seam[cell + W.b], W.t)); this.w[u + 3] = lerp(F.air[cell + W.a], F.air[cell + W.b], W.t) } else this.w[u + 1] = this.w[u + 2] = this.w[u + 3] = 0; this.f[v] = left }
        // along the wall: downwards is (ny, -nr); a wall that grows thicker leans the skin back
        put(j, T, nr - ny * lean + ny * roll, ny + nr * lean - nr * roll); put(this.rows - 1 - j, 0.03, -nr, -ny)
        if (j === H - 1) for (let e = 1; e <= 3; e++) { const g = (e / 4) * Math.PI, d = T * (0.5 + 0.5 * Math.cos(g)), out = T * 0.5 * Math.sin(g), v = (H + e - 1) * C + i, o = v * 3; put(H + e - 1, d, nr * Math.cos(g) + ny * Math.sin(g), ny * Math.cos(g) - nr * Math.sin(g)); this.p[o] += W.c * ny * out * MM; this.p[o + 1] -= nr * out * MM; this.p[o + 2] += W.s * ny * out * MM }
      }
    }
    for (const k of ['position', 'normal', 'aWall', 'aFill']) this.geometry.attributes[k].needsUpdate = true
  }
}

const STEPS = 7
/** The clay round it: the coat over the wax and the thick foot that holds the rods. */
export class Mould {
  readonly geometry: THREE.BufferGeometry; readonly faces: THREE.BufferGeometry[] = []; private C = 84; private rows = ROWS + STEPS
  constructor() { const n = this.rows * this.C, g = (this.geometry = sheet(Array.from({ length: this.rows }, () => Array.from({ length: this.C }, () => [0, 0, 0] as V)), true)); g.setAttribute('aWall', new THREE.BufferAttribute(new Float32Array(n * 4).fill(-1), 4)); g.setAttribute('aFill', new THREE.BufferAttribute(new Float32Array(n), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.04, 0), 0.14)
    for (let i = 0; i < 2; i++) this.faces.push(sheet(Array.from({ length: this.rows }, () => [[0, 0, 0], [0, 0, 0]] as V[]))) }
  /** The outline of the clay, from the crown to the foot: `d` is how much of its thickness is there. */
  private line(q: Bell, j: number, d: number): [number, number] {
    const lip = clamp(q.clay[ROWS - 1] / 8) * d; if (j < ROWS) { const c = CORE[j], T = q.wax[j] + q.clay[j] * d, up = 25 * Math.exp(-((c.r / 15) ** 2)) * clamp(q.clay[0] / 7) * d, foot = Math.max(0, (j - ROWS + 9) / 9) ** 2 * 11 * lip; return [c.r + c.nr * T + foot, c.y + c.ny * T + up] }
    const t = (j - ROWS + 1) / STEPS, last = CORE[ROWS - 1], R = lerp(last.r + 1, BASE * 1000, lip); return t < 0.99 ? [R - 1.2 * Math.max(0, t - 0.7) * 6, lerp(-2, -PLINTH * 1000, Math.min(1, t / 0.82))] : [20, -PLINTH * 1000]
  }
  shape(q: Bell, burst = false) {
    const p = this.geometry.attributes.position as THREE.BufferAttribute, f = this.geometry.attributes.aFill as THREE.BufferAttribute, { C } = this, at = (i: number) => (i / C) * 360, on = (j: number, i: number) => !burst || q.shell[pieceAt(Math.min(ROWS - 1, Math.max(0, j)), at((i + C) % C))]
    for (let j = 0; j < this.rows; j++) { const full = this.line(q, j, 1), thin = burst ? this.line(q, j, 0.12) : full
      for (let i = 0; i < C; i++) { const a = (i / C) * TAU, here = on(j, i), edge = burst && here && !(on(j - 1, i) && on(j + 1, i) && on(j, i - 1) && on(j, i + 1)), [r, y] = edge ? thin : full, bump = r > 2 ? (1.1 * Math.sin(a * 4 + j * 0.13) + 0.7 * Math.sin(a * 7 - j * 0.23 + 1) + 0.5 * Math.sin(a * 13 + j * 0.5)) * (edge ? 0.2 : 1) * (j >= this.rows - 2 ? 0.2 : 1) * clamp(q.clay[Math.min(j, ROWS - 1)] / 6) : 0; p.setXYZ(j * C + i, Math.cos(a) * (r + bump) * MM, y * MM, Math.sin(a) * (r + bump) * MM); f.setX(j * C + i, here ? q.clay[Math.min(j, ROWS - 1)] * 2 - 0.7 : -1) } }
    p.needsUpdate = f.needsUpdate = true; this.geometry.computeVertexNormals()
  }
  /** The two faces of the cut that lets one look in, at these angles (radians). */
  open(q: Bell, angles: [number, number]) {
    angles.forEach((a, n) => { const g = this.faces[n], p = g.attributes.position as THREE.BufferAttribute, c = Math.cos(a), s = Math.sin(a); for (let j = 0; j < this.rows; j++) { const o = this.line(q, j, 1), k = Math.min(j, ROWS - 1), i = j < ROWS ? [CORE[k].r + CORE[k].nr * q.wax[k], CORE[k].y + CORE[k].ny * q.wax[k]] : [36.4, Math.min(-0.5, o[1])], out = j === this.rows - 1 ? [BASE * 1000 - 3, -PLINTH * 1000] : o; p.setXYZ(j * 2, c * i[0] * MM, i[1] * MM, s * i[0] * MM); p.setXYZ(j * 2 + 1, c * out[0] * MM, out[1] * MM, s * out[0] * MM) } p.needsUpdate = true; g.computeVertexNormals() })
  }
}
/** The middle of a piece of the clay. */
export function pieceMiddle(q: Bell, i: number): { p: THREE.Vector3; n: THREE.Vector3 } { const b = Math.floor(i / ROUND), a = (((i % ROUND) + 0.5) / ROUND) * TAU, k = Math.min(ROWS - 1, Math.round(((b + 0.5) / BANDS) * ROWS)), c = CORE[k], r = c.r + c.nr * (q.wax[k] + q.clay[k]), n = new THREE.Vector3(Math.cos(a) * c.nr, c.ny, Math.sin(a) * c.nr); return { p: new THREE.Vector3(Math.cos(a) * r * MM, (c.y + c.ny * (q.wax[k] + q.clay[k])) * MM, Math.sin(a) * r * MM), n } }

/** The crucible: its lip is the origin, its body lies towards -x. Clay and graphite, thick, with a spout pulled out at the rim. */
export const POT = { r: 0.031, in: 0.0262, h: 0.078 }
export function crucible() {
  const line: [number, number][] = [[0, -0.078], [0.021, -0.078], [0.0245, -0.075], [0.0285, -0.05], [0.0305, -0.02], [0.031, -0.002], [0.0302, 0.0004], [0.0285, 0.001], [0.0268, 0.0002], [0.0262, -0.003], [0.026, -0.02], [0.0245, -0.05], [0.021, -0.069], [0, -0.071]], C = 48; line.reverse() // from the inside up over the rim and down
  const g = sheet(line.map(([r, y]) => Array.from({ length: C }, (_, i) => { const a = (i / C) * TAU, d = apart((a / TAU) * 360, 0), out = Math.exp(-((d / 17) ** 2)) * clamp((y + 0.018) / 0.018), R = r * (1 + 0.006 * Math.sin(a * 3)) + out * 0.0042; return [Math.cos(a) * R, y - out * 0.0022, Math.sin(a) * R] as V })), true); g.translate(-0.0335, 0.0012, 0); return g
}
/** Its hollow alone, a skin that glows with the heat of the metal. */
export const hollow = () => { const g = turned([[0.0207, -0.0689], [0.0242, -0.05], [0.0257, -0.02], [0.0259, -0.006], [0.0261, -0.0035]], 40); g.translate(-0.0335, 0.0012, 0); return g }
/** The clay hearth in the yard, a low round wall. */
export const hearth = () => { const l: [number, number][] = [[0.172, 0.14], [0.182, 0.262], [0.19, 0.288], [0.21, 0.3], [0.236, 0.298], [0.256, 0.282], [0.27, 0.24], [0.29, 0.1], [0.31, 0]], C = 80; return sheet(l.map(([r, y], j) => Array.from({ length: C }, (_, i) => { const a = (i / C) * TAU, R = r + 0.006 * Math.sin(a * 3 + 1) + 0.004 * Math.sin(a * 8 + j) + 0.002 * Math.sin(a * 19 - j * 2); return [Math.cos(a) * R, y + 0.004 * Math.sin(a * 5 + 2) * (y / 0.3), Math.sin(a) * R] as V })), true) }
/** Sand heaped up to hold the bell with its mouth up. */
export const heap = () => { const C = 72, l: [number, number][] = [[0.004, 0.008], [0.02, 0.009], [0.036, 0.014], [0.05, 0.019], [0.062, 0.02], [0.08, 0.014], [0.105, 0.004], [0.125, -0.002]]; return sheet(l.map(([r, y], j) => Array.from({ length: C }, (_, i) => { const a = (i / C) * TAU, R = r * (1 + 0.03 * Math.sin(a * 3 + j) + 0.018 * Math.sin(a * 7 + 2)); return [Math.cos(a) * R, y + 0.0016 * Math.sin(a * 4 + j) + 0.001 * Math.sin(a * 11), Math.sin(a) * R] as V })), true) }

/* ---- the bell cut through, as a small drawing: its wall three times as thick as it is */
export interface Section { core: string; good: string; wall: string; dots: [number, number][]; seams: string }
const BIG = 3
export function section(q: Bell, metal: boolean): Section {
  const at = (k: number, d: number, m: number): string => `${(m * (CORE[k].r + CORE[k].nr * d)).toFixed(1)} ${(-(CORE[k].y + CORE[k].ny * d)).toFixed(1)}`, side = (from: number, to: number, f: (k: number) => number, m: number) => { if (to <= from) return ''; const a: string[] = [], b: string[] = []; for (let k = from; k <= to; k++) { a.push(at(k, f(k), m)); b.unshift(at(k, 0, m)) } return `M${a.join('L')}L${b.join('L')}Z` }
  const F = q.fill, cols = F.level.length, dots: [number, number][] = []; let seams = '', wall = ''
  for (const [m, c] of [[1, 0], [-1, cols / 2]] as const) { wall += side(0, metal ? Math.floor(F.level[c]) : ROWS - 1, (k) => q.wax[k] * BIG, m); if (metal) for (let k = 1; k < ROWS - 1; k++) { const e = k * cols + c, d = q.wax[k] * BIG; if (F.air[e] > 0.05 && (k * 7) % 3 < F.air[e] * 6) { const u = d * (0.25 + 0.5 * ((k * 0.37) % 1)); dots.push([m * (CORE[k].r + CORE[k].nr * u), -(CORE[k].y + CORE[k].ny * u)]) } if (F.seam[e] > 0.12 && F.seam[e] >= F.seam[e - cols] && F.seam[e] > F.seam[e + cols]) seams += `M${at(k, 0, m)}L${at(k, d, m)}` } }
  return { core: `M${CORE.map((_, k) => at(k, 0, 1)).join('L')}L${CORE.map((_, k) => at(k, 0, -1)).reverse().join('L')}Z`, good: side(0, ROWS - 1, () => 3 * BIG, 1) + side(0, ROWS - 1, () => 3 * BIG, -1), wall, dots, seams }
}
