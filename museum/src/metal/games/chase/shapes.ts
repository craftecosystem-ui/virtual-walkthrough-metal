/** The things on the bench, in metres. What Strike has as well (planks, turned things, bars) comes from there. */
import * as THREE from 'three'
import { lerp } from '../kit'
import { join, rod, turned } from '../strike/shapes'
import { HALF, type Tool } from './rules'

export const TALL = 0.07, SURF = 0.078
/** The heavy round bowl for the pitch, its foot at 0, and the ring of rope it rests in. */
export const bowl = () => turned([[0, 0.002], [0.03, 0.004], [0.058, 0.016], [0.078, 0.038], [0.0875, 0.066], [0.089, 0.079], [0.0885, 0.0815], [0.0865, 0.0825], [0.0845, 0.0815], [0.0835, 0.078], [0.082, 0.07]], 72)
export function ring() { const l: THREE.BufferGeometry[] = [], n = 44; for (let k = 0; k < 3; k++) { const p: [number, number, number][] = []; for (let i = 0; i <= n * 4; i++) { const a = (i / (n * 4)) * Math.PI * 2, t = a * 11 + (k / 3) * Math.PI * 2, r = 0.062 + Math.cos(t) * 0.0052; p.push([Math.cos(a) * r, 0.0105 + Math.sin(t) * 0.0052, Math.sin(a) * r]) } l.push(rod(p, 0.0058, 7)) } return join(l) }
/** The pitch: a disc that stands a little up round the sheet and lies deep under it. */
export function bed() {
  const g = new THREE.PlaneGeometry(2, 2, 120, 120), p = g.attributes.position, Q = 0.6, OUT = 83.7; g.rotateX(-Math.PI / 2)
  for (let i = 0; i < p.count; i++) { // squares under the sheet, and from its edge outwards ever rounder rings
    const u = p.getX(i), w = p.getZ(i), q = Math.max(Math.abs(u), Math.abs(w)) || 1e-6, r = Math.hypot(u, w) || 1e-6, wave = 0.5 + 0.5 * Math.sin(Math.atan2(w, u) * 7 + 1), near = 0.9 + 0.8 * wave; let x = (u / Q) * HALF, z = (w / Q) * HALF, y = -8
    if (q > Q - 1e-4) { const t = Math.max(0, (q - Q) / (1 - Q)) ** 1.5, sx = (u / q) * HALF, sz = (w / q) * HALF; x = lerp(sx, (u / r) * OUT, t); z = lerp(sz, (w / r) * OUT, t); const e = Math.hypot(x - sx, z - sz); y = near * Math.exp(-((e / 4.2) ** 2)) - 1.2 + 0.25 * Math.sin(x * 0.16 + z * 0.09) }
    p.setXYZ(i, x * 0.001, SURF + y * 0.001, z * 0.001) }
  g.computeVertexNormals(); return g
}
/** A steel tool: its working end at the origin, its shaft along +y. */
export function tool(k: Tool): THREE.BufferGeometry {
  const n = 28, rows: [number, number, number, number][] = k === 'tracer' ? [[0, 0.0021, 0.00022, 1], [0.0006, 0.0023, 0.0005, 1], [0.004, 0.0025, 0.0011, 1], [0.012, 0.0031, 0.0024, 1.4], [0.022, 0.0036, 0.0036, 2], [0.056, 0.0036, 0.0036, 2], [0.066, 0.0033, 0.0033, 2], [TALL - 0.0008, 0.0034, 0.0034, 2], [TALL, 0.0029, 0.0029, 2]]
    : k === 'flat' ? [[0, 0.0036, 0.0036, 0.6], [0.0005, 0.0041, 0.0041, 0.6], [0.006, 0.0041, 0.0041, 0.8], [0.018, 0.0038, 0.0038, 1.6], [0.06, 0.0038, 0.0038, 2], [TALL - 0.0008, 0.0036, 0.0036, 2], [TALL, 0.003, 0.003, 2]]
      : (() => { const r = k === 'broad' ? 0.0048 : 0.0026; return [[0, r * 0.08, r * 0.08, 2], [r * 0.06, r * 0.36, r * 0.36, 2], [r * 0.22, r * 0.66, r * 0.66, 2], [r * 0.5, r * 0.9, r * 0.9, 2], [r * 0.95, r, r, 2], [0.012, r * 0.95, r * 0.95, 2], [0.024, 0.0039, 0.0039, 2], [0.06, 0.0038, 0.0038, 2], [TALL - 0.0008, 0.0036, 0.0036, 2], [TALL, 0.003, 0.003, 2]] as [number, number, number, number][] })()
  const p: number[] = [], ix: number[] = []; for (const [y, a, b, e] of [[rows[0][0], 0, 0, 2] as const, ...rows, [TALL, 0, 0, 2] as const]) for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); p.push(Math.sign(c) * Math.abs(c) ** Math.min(1, e / 2) * a, y, Math.sign(s) * Math.abs(s) ** Math.min(1, e / 2) * b) }
  for (let j = 0; j <= rows.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n); ix.push(a, a + n, b, b, a + n, b + n) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g
}
/** The light hammer: a broad round face at the origin looking to -y, a slim handle with a full end towards +z. */
export function hammer() {
  const r = 0.0125, head = turned([[0, 0], [r * 0.86, 0.0002], [r * 0.97, 0.0009], [r, 0.0022], [r * 0.97, 0.0045], [r * 0.62, 0.0085], [r * 0.52, 0.012], [r * 0.62, 0.0155], [r * 0.64, 0.0215], [r * 0.54, 0.025], [r * 0.44, 0.029], [r * 0.5, 0.0335], [r * 0.42, 0.0375], [0, 0.039]], 40)
  return { head, haft: rod([[0, 0.0185, -0.011], [0, 0.0185, 0.03], [0, 0.0182, 0.08], [0, 0.0178, 0.13], [0, 0.0172, 0.17], [0, 0.0168, 0.2]], (t) => 0.0034 - 0.0008 * Math.sin(Math.min(1, t * 1.6) * Math.PI) + 0.0068 * Math.max(0, Math.sin(Math.max(0, t - 0.62) * 8.2)) * (t > 0.62 ? 1 : 0), 16) }
}
/** The burner: a brass nozzle on a bent pipe, its mouth at the origin, blowing to -y. */
export const burner = () => ({ mouth: turned([[0.0035, 0.002], [0.0062, 0], [0.0072, 0.001], [0.0074, 0.02], [0.006, 0.024], [0.0042, 0.03], [0, 0.03]], 28), pipe: rod([[0, 0.028, 0], [0, 0.05, 0], [0.004, 0.075, 0.002], [0.022, 0.105, 0.012], [0.055, 0.135, 0.03], [0.1, 0.165, 0.055]], 0.0036, 12) })
/** A wedge of wood that the finished plate leans on. */
export function stand() { const s = new THREE.Shape(); s.moveTo(-0.034, 0); s.lineTo(0.03, 0); s.lineTo(0.03, 0.006); s.lineTo(0.0245, 0.006); s.lineTo(-0.006, 0.058); s.lineTo(-0.014, 0.058); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 2 }); g.translate(0, 0, -0.025); g.rotateY(-Math.PI / 2); return join([g]) }
