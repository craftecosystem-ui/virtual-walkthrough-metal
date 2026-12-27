/** The things of the workshop, in metres. What a smith has as well (block, tub, coals, tongs) comes from Strike. */
import * as THREE from 'three'
import { join, rod, turned } from '../strike/shapes'

type V = [number, number, number]
export const BALL = 0.021
/** The stake: a bent iron arm out of the block, with a polished round head. The head's top is the origin; the arm comes up from behind, so that a deep bowl has room over it. */
export function stake(down: number) {
  const head = new THREE.SphereGeometry(BALL, 40, 26); head.translate(0, -BALL, 0)
  const arm = rod([[0, -down - 0.04, -0.118], [0, -down + 0.03, -0.119], [0, -down * 0.6, -0.116], [0, -0.098, -0.082], [0, -0.056, -0.042], [0, -BALL - 0.008, -0.008]], (t) => 0.0155 - 0.0035 * Math.sin(t * Math.PI) + (t < 0.12 ? 0.004 : 0), 16)
  const collar = turned([[0, 0], [0.03, 0], [0.032, 0.003], [0.031, 0.009], [0.02, 0.012], [0, 0.012]], 28); collar.translate(0, -down, -0.118); return { head, arm: join([arm, collar]) }
}
/** Two hammers with the struck face at the origin, looking to -y, and the handle towards +z: one with a rounded face, one broad and flat. */
export function hammer(flat: boolean) {
  const r = flat ? 0.0165 : 0.0135, face: [number, number][] = flat ? [[0, 0], [r * 0.8, 0.0002], [r * 0.95, 0.0009], [r, 0.0026]] : [[0, 0], [r * 0.5, 0.0007], [r * 0.82, 0.0025], [r, 0.0062]]
  const head = turned([...face, [r, 0.012], [r * 0.72, 0.02], [r * 0.7, 0.026], [r * 0.84, 0.029], [r * 0.84, 0.047], [r * 0.7, 0.05], [r * 0.62, 0.062], [r * 0.7, 0.074], [r * 0.62, 0.079], [r * 0.3, 0.0815], [0, 0.082]], 36)
  const haft = rod([[0, 0.038, -0.018], [0, 0.038, 0.03], [0, 0.0375, 0.1], [0, 0.0365, 0.18], [0, 0.036, 0.25], [0, 0.036, 0.27]], (t) => 0.0062 + 0.0032 * Math.sin(t * Math.PI * 0.95) + 0.003 * Math.max(0, t - 0.8) * 5, 14, 1.3); return { head, haft }
}
/** A low hearth of clay in the ground. */
export const hearth = () => turned([[0.34, -0.01], [0.33, 0.001], [0.285, 0.014], [0.25, 0.044], [0.226, 0.064], [0.204, 0.066], [0.186, 0.05], [0.176, 0.02], [0.17, -0.14]], 72)
/** The scribing block: a heavy foot, a post, and an arm that is set to a height. */
export const gauge = () => ({ foot: join([turned([[0, 0], [0.026, 0], [0.0275, 0.0015], [0.0275, 0.011], [0.025, 0.013], [0.007, 0.015], [0, 0.015]], 32), rod([[0, 0.01, 0], [0, 0.06, 0], [0, 0.115, 0]], 0.0032, 12)]), arm: join([rod([[0.012, 0, 0], [-0.02, 0, 0], [-0.052, 0, 0], [-0.066, -0.0006, 0]], (t) => (t > 0.8 ? 0.0016 * (1 - t) * 5 + 0.0002 : 0.0016), 8), turned([[0, -0.006], [0.0075, -0.006], [0.008, -0.004], [0.008, 0.004], [0.0075, 0.006], [0, 0.006]], 20)]) })
/** Finished ware along the wall: a water pot, a cup, a deep pan, a tray that leans. Half profiles, base at 0. */
const WARE: V[][] = [
  [[0, 0, 0], [0.05, 0, 0], [0.056, 0.003, 0], [0.085, 0.03, 0], [0.1, 0.066, 0], [0.094, 0.1, 0], [0.066, 0.128, 0], [0.047, 0.143, 0], [0.046, 0.158, 0], [0.062, 0.174, 0], [0.066, 0.177, 0], [0.063, 0.178, 0], [0.044, 0.16, 0], [0.045, 0.143, 0]],
  [[0, 0, 0], [0.028, 0, 0], [0.031, 0.002, 0], [0.036, 0.05, 0], [0.043, 0.096, 0], [0.0455, 0.099, 0], [0.043, 0.1, 0], [0.034, 0.05, 0], [0.028, 0.004, 0], [0, 0.003, 0]],
  [[0, 0, 0], [0.07, 0, 0], [0.1, 0.014, 0], [0.118, 0.05, 0], [0.122, 0.09, 0], [0.135, 0.094, 0], [0.135, 0.096, 0], [0.12, 0.094, 0], [0.115, 0.05, 0], [0.097, 0.017, 0], [0, 0.004, 0]],
  [[0, 0, 0], [0.125, 0, 0], [0.14, 0.006, 0], [0.15, 0.024, 0], [0.153, 0.025, 0], [0.15, 0.027, 0], [0.138, 0.009, 0], [0.124, 0.003, 0], [0, 0.003, 0]],
]
export const ware = () => WARE.map((l) => turned(l.map(([r, y]) => [r, y]), 64))
/** The hand's wad of fibre, for sand and tamarind. */
export function wad() { const g = new THREE.SphereGeometry(1, 40, 26), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.07 * Math.sin(x * 13 + y * 7) + 0.06 * Math.sin(z * 17 - x * 9) + 0.04 * Math.sin(y * 29 + z * 23); p.setXYZ(i, x * k * 0.021, y * k * 0.0125, z * k * 0.018) } g.computeVertexNormals(); return g }
