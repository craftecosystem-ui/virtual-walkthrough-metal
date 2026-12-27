/** The coin and the tools of the mint as shapes, in metres. All measures are ours. */
import * as THREE from 'three'
import { block, join, rod, sheet, turned } from '../strike/shapes'
import { HALF, type Field } from './design'
import { melt, ROUND, smooth, split, THICK, type Coin } from './rules'

const MM = 0.001, TAU = Math.PI * 2
type V = [number, number, number]
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const at = (f: Field | null, x: number, y: number) => { if (!f) return 0; const i = Math.round((x / (2 * HALF) + 0.5) * f.n - 0.5), j = Math.round((y / (2 * HALF) + 0.5) * f.n - 0.5); return i < 0 || j < 0 || i >= f.n || j >= f.n ? 0 : f.h[j * f.n + i] }
/** How high the picture stands, in mm. */
export const RISE = 0.42
/** How far the edge is at an angle, with its splits, and spread by the blows. */
export function edgeAt(q: Coin, a: number, wide = 1) { const x = ((a / TAU) * ROUND + ROUND * 4) % ROUND, i = Math.floor(x), t = x - i, r = q.edge[i] * (1 - t) + q.edge[(i + 1) % ROUND] * t, s = split(q); let cut = 0; if (s > 0.05) for (const [c, d] of [[0.7, 3.4], [2.9, 2.3], [4.35, 4.1], [5.6, 1.6]]) { const k = Math.abs(((a - c + Math.PI * 5) % TAU) - Math.PI); cut = Math.max(cut, d * s * clamp(1 - k / 0.045)) } return r * wide - cut - melt(q, a).cut }
export const spread = (q: Coin) => 1 + 0.03 * clamp(q.blows.reduce((s, b) => s + b.force * b.soft, 0))
/** The disc of copper, both its faces and its edge. */
export class Disc {
  readonly geometry: THREE.BufferGeometry; private C: number; private H: number; private rows: number
  constructor(low = false) { this.C = low ? 160 : 288; this.H = low ? 30 : 56; this.rows = this.H * 2 + 5; const g = (this.geometry = sheet(Array.from({ length: this.rows }, () => Array.from({ length: this.C }, () => [0, 0, 0] as V)), true)); g.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(this.rows * this.C), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.016) }
  /** `edge`: another outline than the coin's own, while the shears stand in it. */
  shape(q: Coin, top: Field | null, under: Field | null) {
    const { C, H } = this, p = this.geometry.attributes.position as THREE.BufferAttribute, n = this.geometry.attributes.normal as THREE.BufferAttribute, s = this.geometry.attributes.aSide as THREE.BufferAttribute, wide = spread(q), full = (THICK / 2) * (2 - wide)
    for (let i = 0; i < C; i++) { const a = (i / C) * TAU, c = Math.cos(a), z = Math.sin(a), e = edgeAt(q, a, wide), th = melt(q, a).thick, h = full * th, R = Math.min(0.36, h * 0.8), run = q.burnt > 0 ? clamp((melt(q, a + 0.02).cut - melt(q, a - 0.02).cut) / 0.04 / e, -1.6, 1.6) : 0, rim = (r: number) => full * (1 + (th - 1) * smooth(0.7, 1, r / e))
      const put = (row: number, r: number, y: number, nr: number, ny: number, side: number) => { const o = row * C + i; p.setXYZ(o, c * r * MM, y * MM, z * r * MM); n.setXYZ(o, (c - z * run) * nr, ny, (z + c * run) * nr); s.setX(o, side) }
      for (let j = 0; j < H; j++) { const r = (e - R) * Math.sin((j / (H - 1)) * Math.PI * 0.5), x = c * r, y = z * r; const f = rim(r), l = th === 1 ? 0 : (rim(r - 0.1) - rim(r + 0.1)) / 0.2; put(j, r, f + RISE * at(top, x, -y), l, 1, 1); put(this.rows - 1 - j, r, -f - RISE * at(under, -x, -y), l, -1, -1) }
      const lift = RISE * at(top, c * (e - R), -z * (e - R)), drop = RISE * at(under, -c * (e - R), -z * (e - R)); put(H, e - R * 0.3, h - R * 0.3 + lift * 0.7, 0.7, 0.7, 0.7); put(H + 1, e, h - R, 1, 0, 0.4); put(H + 2, e, 0, 1, 0, 0); put(H + 3, e, -h + R, 1, 0, -0.4); put(H + 4, e - R * 0.3, -h + R * 0.3 - drop * 0.7, 0.7, -0.7, -0.7) }
    p.needsUpdate = n.needsUpdate = s.needsUpdate = true
  }
}
/** What the shears take off: the piece between the old edge and the new one. Its middle is given too, so that it can fall. */
export function sliver(old: readonly number[], now: readonly number[]): { g: THREE.BufferGeometry; c: V } | null {
  const l: number[] = []; for (let i = 0; i < ROUND; i++) if (old[i] - now[i] > 0.004) l.push(i); if (l.length < 2) return null; let s = 0; for (let k = 0; k < l.length; k++) if (l[k] - l[(k - 1 + l.length) % l.length] !== 1) s = k; const o = [...l.slice(s), ...l.slice(0, s)], P = (r: number, i: number) => { const a = (i / ROUND) * TAU; return new THREE.Vector2(Math.cos(a) * r * MM, Math.sin(a) * r * MM) }
  const out = [P(now[(o[0] - 1 + ROUND) % ROUND], o[0] - 1), ...o.map((i) => P(old[i], i)), P(now[(o[o.length - 1] + 1) % ROUND], o[o.length - 1] + 1)], c = out.reduce((a, v) => a.add(v), new THREE.Vector2()).divideScalar(out.length), g = new THREE.ExtrudeGeometry(new THREE.Shape(out.map((v) => v.clone().sub(c))), { depth: THICK * MM, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, (THICK / 2) * MM, 0); g.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return { g, c: [c.x, 0, c.y] }
}

/* ---- dies */
export const DIE_TOP = 0.034, DIE_R = 0.0148, PUNCH = 0.088
/** The lower die: a steel plug that stands in the block. Its face is at height 0. */
export const lower = () => turned([[0.0205, -DIE_TOP - 0.01], [0.0208, -0.012], [0.0202, -0.0105], [DIE_R + 0.0016, -0.0055], [DIE_R + 0.0004, -0.0011], [DIE_R - 0.0007, -0.0001], [DIE_R - 0.001, 0], [0.0075, 0], [0.0001, 0]], 96)
/** The upper die: its face is at height 0 and looks down; its head is beaten broad by the hammer. */
export const upper = () => turned([[0.0001, 0], [0.0075, 0], [DIE_R - 0.001, 0], [DIE_R - 0.0007, 0.0001], [DIE_R + 0.0002, 0.0011], [DIE_R + 0.0005, 0.02], [0.0136, 0.05], [0.0134, 0.076], [0.0152, 0.082], [0.0163, 0.0848], [0.0158, 0.0868], [0.0135, PUNCH - 0.0002], [0.0001, PUNCH]], 96)
/** A frame of iron that holds the lower die in the wood. */
export const collar = () => turned([[0.0335, -DIE_TOP], [0.033, -DIE_TOP + 0.004], [0.0305, -DIE_TOP + 0.0072], [0.0222, -DIE_TOP + 0.0082], [0.0212, -DIE_TOP + 0.007], [0.0212, -DIE_TOP]], 64)
/** The top of the block, where everything stands. */
export const board = (top: number) => { const C = 96, at = (r: number, y: number) => Array.from({ length: C }, (_, i) => { const a = -(i / C) * TAU, k = r * (1 + 0.014 * Math.sin(a * 3 + 1) + 0.008 * Math.sin(a * 7)); return [Math.cos(a) * k, y, Math.sin(a) * k] as V }); return sheet([at(0.311, top - 0.012), at(0.311, top - 0.0035), at(0.3075, top), at(0.2, top), at(0.0001, top)], true) }

/* ---- shears: the lower blade stands in the block, the upper one turns on a rivet at its far end */
export const RIVET: V = [0, 0, -0.052]
const blade = (up: number) => { const s = new THREE.Shape(); s.moveTo(-0.01, 0); s.lineTo(0.072, 0); s.quadraticCurveTo(0.07, up * 0.006, 0.05, up * 0.0105); s.lineTo(0.012, up * 0.0165); s.quadraticCurveTo(-0.004, up * 0.019, -0.011, up * 0.011); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.0026, bevelEnabled: true, bevelSize: 0.0005, bevelThickness: 0.0004, bevelSegments: 2, curveSegments: 10 }); g.rotateY(-Math.PI / 2); return g }
export const shearLow = () => { const b = blade(-1); b.translate(0.0035, 0, 0); const foot = block(0.0085, 0.046, 0.02, 0.0018, [0.0022, -0.028, 0.004]); return join([b, foot]) }
export const shearUp = () => { const b = blade(1), arm = rod([[-0.0014, 0.009, -0.004], [-0.0014, 0.02, -0.02], [-0.0014, 0.038, -0.05], [-0.0014, 0.05, -0.095], [-0.0014, 0.052, -0.15]], (t) => 0.0042 + 0.0022 * t, 12, 1.2); return join([b, arm]) }
export const rivet = () => { const g = new THREE.CylinderGeometry(0.0042, 0.0042, 0.0105, 24); g.rotateZ(Math.PI / 2); return g }

/* ---- the balance */
export const BEAM = 0.074, POST = 0.152, HANG = 0.098
export const post = () => turned([[0.03, 0], [0.031, 0.003], [0.029, 0.006], [0.014, 0.0085], [0.007, 0.013], [0.0045, 0.021], [0.0062, 0.026], [0.0044, 0.031], [0.0036, 0.08], [0.0034, 0.135], [0.0056, 0.139], [0.0056, 0.143], [0.003, 0.147], [0.0026, POST + 0.004], [0.0001, POST + 0.0052]], 40)
export const beam = () => join([rod([[-BEAM, 0, 0], [-BEAM * 0.72, 0.004, 0], [-BEAM * 0.3, 0.0062, 0], [0, 0.0045, 0], [BEAM * 0.3, 0.0062, 0], [BEAM * 0.72, 0.004, 0], [BEAM, 0, 0]], (t) => 0.0013 + 0.0021 * Math.sin(t * Math.PI), 12), rod([[0, 0.004, 0.0035], [0, 0.016, 0.0035], [0, 0.03, 0.0035]], (t) => 0.0014 - 0.001 * t, 8), ...[-1, 1].map((m) => { const g = new THREE.TorusGeometry(0.0026, 0.0007, 8, 20); g.translate(m * BEAM, -0.0014, 0); return g })])
/** A pan with its three cords; the hook is the origin. */
export const pan = () => turned([[0.0001, -HANG], [0.012, -HANG + 0.0003], [0.021, -HANG + 0.002], [0.0265, -HANG + 0.0056], [0.0282, -HANG + 0.0066], [0.0284, -HANG + 0.0072], [0.0276, -HANG + 0.0074], [0.0206, -HANG + 0.003], [0.012, -HANG + 0.0013], [0.0001, -HANG + 0.001]], 56)
export const cords = () => join([0, 1, 2].map((i) => { const a = (i / 3) * TAU + 0.5, c = Math.cos(a) * 0.0274, s = Math.sin(a) * 0.0274; return rod([[0, -0.003, 0], [c * 0.34, -HANG * 0.36, s * 0.34], [c * 0.7, -HANG * 0.68, s * 0.7], [c, -HANG + 0.007, s]], 0.00048, 6) }))
export const weightPiece = () => turned([[0.0001, 0], [0.0083, 0], [0.0088, 0.0006], [0.0088, 0.0082], [0.0082, 0.0088], [0.0034, 0.0091], [0.0022, 0.0104], [0.0026, 0.0122], [0.0039, 0.0136], [0.0037, 0.0156], [0.002, 0.0168], [0.0001, 0.017]], 40)

/* ---- the last look */
export const stand = () => { const l = [block(0.0135, 0.003, 0.0028, 0.0007, [0, 0, 0.0031]), block(0.0135, 0.003, 0.0028, 0.0007, [0, 0, -0.0031]), block(0.0165, 0.0026, 0.0125, 0.0008, [0, -0.0026, 0])]; return join(l) }
/** A cloth that hangs down behind and lies on the table, with soft folds. */
export const cloth = () => { const rows: V[][] = [], C = 90, line: [number, number][] = []; for (let i = 0; i <= 12; i++) line.push([0.62 - i * 0.045, -0.24 + 0.002 * Math.sin(i)]); for (let i = 1; i <= 8; i++) { const a = (i / 8) * Math.PI * 0.5; line.push([0.08 - Math.sin(a) * 0.08, -0.24 + (1 - Math.cos(a)) * 0.08]) } for (let i = 1; i <= 14; i++) line.push([0, -0.16 + i * 0.06])
  for (const [y, z] of line) rows.push(Array.from({ length: C }, (_, k) => { const x = (k / (C - 1) - 0.5) * 1.5, up = clamp((y - 0.05) / 0.3), f = 0.011 * Math.sin(x * 21 + 0.8 * Math.sin(x * 7)) * up + 0.004 * Math.sin(x * 47 + y * 9) * up; return [x, y + (1 - up) * 0.0009 * Math.sin(x * 33 + z * 21), z + f] as V })); return sheet(rows) }
export const hearth = () => { const l: V[] = [[0.172, 0.14, 0], [0.182, 0.262, 0], [0.19, 0.288, 0], [0.21, 0.3, 0], [0.236, 0.298, 0], [0.256, 0.282, 0], [0.27, 0.24, 0], [0.29, 0.1, 0], [0.31, 0, 0]], C = 80; return sheet(l.map(([r, y], j) => Array.from({ length: C }, (_, i) => { const a = (i / C) * TAU, R = r + 0.006 * Math.sin(a * 3 + 1) + 0.004 * Math.sin(a * 8 + j) + 0.002 * Math.sin(a * 19 - j * 2); return [Math.cos(a) * R, y + 0.004 * Math.sin(a * 5 + 2) * (y / 0.3), Math.sin(a) * R] as V })), true) }
