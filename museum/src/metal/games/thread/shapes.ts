/** The things of the caster's yard, in metres: the press that makes the threads, a dish of fine clay with its brush, the mould with its cup, and the pit it is fired in. */
import * as THREE from 'three'
import { join, rod, sheet, turned } from '../strike/shapes'

type V = [number, number, number]
const TAU = Math.PI * 2
/** A ground with a dip in it. */
export function ground(size: number, dip: (x: number, z: number) => number, n = 90): THREE.BufferGeometry { const g = new THREE.PlaneGeometry(size, size, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, dip(p.getX(i), p.getZ(i))); g.computeVertexNormals(); return g }
/** Two pieces of wood that push a metal barrel: the wax comes out of the holes at its end. */
export function press() { const barrel = turned([[0, 0], [0.0125, 0], [0.0135, 0.001], [0.0135, 0.052], [0.0148, 0.053], [0.0148, 0.056], [0.0095, 0.056], [0.0095, 0.05], [0, 0.05]], 28), body = turned([[0, 0.054], [0.0092, 0.054], [0.0092, 0.075], [0.011, 0.078], [0.0125, 0.1], [0.011, 0.118], [0.006, 0.124], [0, 0.125]], 24); return { iron: barrel, wood: body } }
/** Thread laid ready in loops. */
export function hank(r = 0.024, turns = 7, thick = 0.0015) { const l: V[] = []; for (let i = 0; i <= turns * 14; i++) { const a = (i / 14) * TAU, k = r + 0.0042 * Math.sin(i * 0.61) + 0.0016 * Math.sin(i * 1.7); l.push([Math.cos(a) * k, thick + Math.floor(i / 28) * thick * 1.3 + 0.0006 * Math.sin(i * 1.1), Math.sin(a) * k * 0.82]) } return rod(l, thick, 7) }
export const dish = () => ({ clay: turned([[0, 0], [0.024, 0], [0.036, 0.008], [0.042, 0.02], [0.0425, 0.023], [0.0405, 0.0232], [0.034, 0.01], [0.022, 0.004], [0, 0.0035]], 40), slip: (() => { const g = new THREE.CircleGeometry(0.0375, 36); g.rotateX(-Math.PI / 2); g.translate(0, 0.0165, 0); return g })() })
/** A stick with a rag end, tip at the origin, running to +y. */
export const brush = () => ({ wood: rod([[0, 0.022, 0], [0.001, 0.07, 0], [0, 0.13, 0], [0.002, 0.18, 0]], (t) => 0.0034 - 0.0008 * t, 9), rag: turned([[0, 0], [0.0042, 0.001], [0.0068, 0.007], [0.006, 0.017], [0.0042, 0.024], [0.003, 0.027], [0, 0.0275]], 14) })
/** A small hammer with a face of iron: it strikes to -y at the origin, its handle runs to +z. */
export const mallet = () => ({ iron: turned([[0, 0], [0.007, 0], [0.0082, 0.0012], [0.0084, 0.018], [0.0074, 0.022], [0.0074, 0.034], [0.0084, 0.037], [0.0078, 0.046], [0, 0.0465]], 20), wood: rod([[0, 0.028, -0.011], [0, 0.028, 0.04], [0, 0.0275, 0.1], [0, 0.027, 0.17]], (t) => 0.0046 + 0.0012 * Math.sin(t * 3), 10, 1.3) })
/** The closed mould as it goes into the fire: the round of the bowl above, the cup with the metal below. */
export function gourd(): THREE.BufferGeometry {
  const line: [number, number][] = [[0.002, -0.062], [0.018, -0.061], [0.027, -0.054], [0.031, -0.042], [0.0295, -0.028], [0.0275, -0.018], [0.034, -0.009], [0.047, 0.001], [0.0565, 0.014], [0.059, 0.029], [0.056, 0.044], [0.047, 0.058], [0.032, 0.0675], [0.016, 0.071], [0.0005, 0.072]], c = new THREE.CatmullRomCurve3(line.map(([r, y]) => new THREE.Vector3(r, y, 0))), rows: V[][] = []
  for (let j = 0; j <= 44; j++) { const p = c.getPoint(j / 44); rows.push(Array.from({ length: 56 }, (_, i) => { const a = (i / 56) * TAU, k = 1 + 0.028 * Math.sin(a * 3 + p.y * 70) + 0.022 * Math.sin(a * 5 - p.y * 110 + 2) + 0.012 * Math.sin(a * 11 + p.y * 190); return [Math.cos(a) * p.x * k, p.y, -Math.sin(a) * p.x * k] as V })) } return sheet(rows, true)
}
/** Split wood for the pit, laid like the spokes of a wheel, one end in the embers. */
export function sticks(n: number, r: number): THREE.BufferGeometry { const l: THREE.BufferGeometry[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.35 * Math.sin(i * 2.7), b = a + 0.5 * Math.sin(i * 1.9), R = r * (1 + 0.12 * Math.sin(i * 4.1)), k = 0.0075 + 0.003 * Math.abs(Math.sin(i * 3.3)), p: V = [Math.cos(a) * R, 0.058 + 0.01 * Math.sin(i * 5), Math.sin(a) * R], q: V = [Math.cos(b) * r * 0.36, 0.006 + 0.004 * (i % 3), Math.sin(b) * r * 0.36], m = (t: number, d: number): V => [p[0] + (q[0] - p[0]) * t + d * Math.sin(i), p[1] + (q[1] - p[1]) * t + d, p[2] + (q[2] - p[2]) * t + d * Math.cos(i)]; l.push(rod([p, m(0.3, 0.0016), m(0.65, -0.0012), q], (t) => k * (1 - 0.22 * t) * (t < 0.02 ? 0.93 : 1), 11, 0.82)) } return join(l) }
/** A stone, or a lump of wax: round, and out of shape. */
export function pebble(x: number, y: number, z: number, seed = 0): THREE.BufferGeometry { const g = new THREE.SphereGeometry(1, 40, 26), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = 1 + 0.12 * Math.sin(a * 2.3 + b * 1.7 + seed) + 0.09 * Math.sin(c * 3.1 - b * 2.2 + seed * 2) + 0.04 * Math.sin(a * 6 + c * 5 + seed); p.setXYZ(i, a * k * x, b * k * y, c * k * z) } g.computeVertexNormals(); return g }
/** A rag bunched in the fingers. */
export function rag(x: number, y: number, z: number): THREE.BufferGeometry { const g = new THREE.SphereGeometry(1, 72, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), f = Math.sin(a * 5.5 + Math.sin(c * 3.1 + b) * 1.7 + b * 2), k = 1 + 0.1 * Math.sin(a * 3.3 + c * 2.1) + 0.13 * f * f * Math.max(0, b + 0.35) - 0.09 * Math.abs(Math.sin(c * 6.3 - a * 2.6 + b * 3)); p.setXYZ(i, a * k * x, Math.max(-0.5, b * k) * y, c * k * z) } g.computeVertexNormals(); return g }
/** One grain of rice, lying along x. */
export const grain = () => { const g = new THREE.SphereGeometry(1, 7, 5); g.scale(0.0033, 0.00105, 0.00115); return g }
/** A cloth twisted into a ring, for a round bowl to sit in. `r` to the middle of the roll, `k` how thick the roll is; pressed flat where it lies. */
export function ring(r: number, k: number): THREE.BufferGeometry {
  const n = 300, m = 40, rows = Array.from({ length: m }, (_, j) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, b = (j / m) * Math.PI * 2 - Math.PI / 2, w = b * 3 + a * 17 + 0.5 * Math.sin(a * 5), fold = 1 + 0.17 * Math.abs(Math.cos(w / 2 + 0.3 * Math.sin(a * 3 + 1))) - 0.1 + 0.035 * Math.sin(w * 2 + a * 9), q = k * fold * (1 + 0.05 * Math.sin(a * 2 + 0.8) + 0.03 * Math.sin(a * 7)), R = r + 0.02 * r * Math.sin(a * 2 + 2)
    return [Math.cos(a) * (R + q * 1.12 * Math.cos(b)), Math.max(0, k * 0.84 + q * 0.92 * Math.sin(b)), Math.sin(a) * (R + q * 1.12 * Math.cos(b))] as V
  })); return sheet([rows[0], ...rows.reverse()], true)
}
