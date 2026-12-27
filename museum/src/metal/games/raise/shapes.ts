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
  const head = turned([...face, [r * 0.99, 0.0105], [r * 0.93, 0.015], [r * 0.82, 0.0215], [r * 0.79, 0.027], [r * 0.86, 0.0315], [r * 0.9, 0.0345], [r * 0.9, 0.0425], [r * 0.86, 0.0455], [r * 0.74, 0.0535], [r * 0.62, 0.064], [r * 0.55, 0.0745], [r * 0.49, 0.0785], [r * 0.34, 0.081], [0, 0.082]], 36)
  const haft = rod([[0, 0.038, -0.018], [0, 0.038, 0.03], [0, 0.0375, 0.1], [0, 0.0365, 0.18], [0, 0.036, 0.25], [0, 0.036, 0.27]], (t) => 0.0054 + 0.0028 * Math.sin(t * Math.PI * 0.95) + 0.0026 * Math.max(0, t - 0.8) * 5, 14, 1.3); return { head, haft }
}
/** A low hearth of clay in the ground. */
export const hearth = () => { const g = turned([[0.34, -0.01], [0.33, 0.001], [0.285, 0.014], [0.25, 0.044], [0.226, 0.064], [0.204, 0.066], [0.186, 0.05], [0.176, 0.02], [0.17, -0.14]], 72), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 6, u.getY(i) * 1.6); return g }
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
/** The hand's wad of coconut fibre, for sand and tamarind: a torn-off pad whose coarse fibres lie mostly one way, matted in the middle and loose at both ends. */
export function wad() {
  const g = new THREE.SphereGeometry(1, 36, 24), p = g.attributes.position, A = 0.0205, B = 0.0105, C = 0.0155, big = (x: number, y: number, z: number) => 1 + 0.08 * Math.sin(x * 2.3 + z * 1.7 + 1) + 0.06 * Math.sin(z * 3.1 - y * 2.2) + 0.04 * Math.sin(x * 5.3 + y * 4.1)
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = big(x, y, z) * 0.97; p.setXYZ(i, x * k * A * 0.94, y * k * B, z * k * C) } g.computeVertexNormals()
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, dark: THREE.BufferGeometry[] = [], light: THREE.BufferGeometry[] = []
  for (let i = 0; i < 760; i++) { // each runs along the pad, hugs it, and stands off where it passes the end
    const free = rnd() < 0.3, from = free ? (rnd() < 0.5 ? -1 : 1) * (0.55 + 0.3 * rnd()) : -0.95 + 1.3 * rnd(), way = free ? Math.sign(from) : 1, long = free ? 0.35 + 0.4 * rnd() : 0.5 + 0.7 * rnd(), f = rnd() * Math.PI * 2, drift = (rnd() - 0.5) * (rnd() < 0.15 ? 2.6 : 0.9), off = 0.97 + 0.07 * rnd(), curl = (rnd() - 0.5) * 0.3, l: THREE.Vector3[] = []
    for (let k = 0; k < 4; k++) { const t = k / 3, u = from + way * long * t, a = f + drift * t + 0.08 * Math.sin(u * 7 + i), r = Math.max(0.62, Math.sqrt(Math.max(0, 1 - u * u))), y = Math.cos(a) * r, z = Math.sin(a) * r, e = big(u, y, z) * (off + (free ? 0.12 * t * t : 0)); l.push(new THREE.Vector3(u * A * 0.94, y * e * B + (free ? curl * t * t * B : 0), z * e * C)) }
    ;(rnd() < 0.55 ? dark : light).push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l), 4, 0.00013 + 0.00015 * rnd() ** 2, 3)) }
  return { core: g, dark: join(dark), light: join(light) }
}
