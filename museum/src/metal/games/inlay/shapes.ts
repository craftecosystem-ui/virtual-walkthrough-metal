/** The tools of the bench, in metres: a chisel made from a rod of steel, a small hammer, a file, a pad of rag, the jaws of the vise, a bowl of earth. */
import * as THREE from 'three'
import { block, join, rod, turned } from '../strike/shapes'

/** Its edge at the origin, running to +y, the end mushroomed by many blows. */
export const chisel = () => { const g = turned([[0, 0.012], [0.0021, 0.013], [0.0029, 0.02], [0.003, 0.05], [0.0028, 0.062], [0.0034, 0.0635], [0.0035, 0.0648], [0.0025, 0.0658], [0, 0.066]], 14), tip = new THREE.CylinderGeometry(0.0021, 0.0009, 0.0132, 14, 6), p = tip.attributes.position; for (let i = 0; i < p.count; i++) { const k = (p.getY(i) + 0.0066) / 0.0132; p.setX(i, p.getX(i) * (0.28 + 0.72 * k)) } tip.computeVertexNormals(); tip.translate(0, 0.0066, 0); return join([g, tip]) }
/** It strikes to -y at the origin, its handle runs to +z. */
export const hammer = () => ({ iron: turned([[0, 0], [0.0052, 0], [0.0062, 0.0009], [0.0064, 0.009], [0.0052, 0.0125], [0.0052, 0.022], [0.0062, 0.025], [0.006, 0.031], [0, 0.0315]], 20), wood: rod([[0, 0.017, -0.008], [0, 0.017, 0.03], [0, 0.0166, 0.08], [0, 0.0162, 0.14]], (t) => 0.0034 + 0.0011 * Math.sin(t * 3), 10, 1.3) })
/** Lying along x, its working side at y 0. */
export const file = () => ({ iron: block(0.135, 0.0045, 0.019, 0.0009, [0, 0.0023, 0]), wood: rod([[0.066, 0.003, 0], [0.085, 0.004, 0], [0.12, 0.005, 0], [0.155, 0.005, 0]], (t) => 0.0042 + 0.0052 * Math.sin(0.35 + t * 2.4), 14) })
/** A folded rag, flat below. */
export function pad(x = 0.015, y = 0.0075, z = 0.012, folds = false): THREE.BufferGeometry { const g = new THREE.SphereGeometry(1, 72, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = 1 + 0.1 * Math.sin(a * 3.3 + c * 2.1) + 0.06 * Math.sin(c * 7 + a * 4) + 0.03 * Math.sin(a * 13 - c * 9) + (folds ? 0.15 * Math.sin(a * 5.5 + Math.sin(c * 3.1 + b) * 1.7 + b * 2) ** 2 * Math.max(0, b + 0.35) - 0.1 * Math.abs(Math.sin(c * 6.3 - a * 2.6 + b * 3)) : 0); p.setXYZ(i, a * k * x, Math.max(-0.42, b * k) * y + 0.42 * y, c * k * z) } g.computeVertexNormals(); return g }
/** One jaw at the right of the lid; the other is its mirror image. */
export const jaw = () => ({ iron: join([block(0.016, 0.024, 0.074, 0.002, [0.0125, 0.012, 0]), block(0.028, 0.014, 0.03, 0.003, [0.034, 0.008, 0])]), wood: block(0.0046, 0.024, 0.068, 0.001, [0.0024, 0.0125, 0]) })
export const bowl = () => ({ out: turned([[0, 0], [0.018, 0], [0.028, 0.006], [0.0335, 0.017], [0.034, 0.0196], [0.032, 0.0198], [0.0265, 0.009], [0.017, 0.0035], [0, 0.003]], 44), in: (() => { const g = new THREE.SphereGeometry(0.0305, 40, 12, 0, Math.PI * 2, 0, 0.5); g.scale(2.05, 1.6, 2.05); g.translate(0, 0.0165 - 0.0305 * 1.6 * Math.cos(0.5), 0); return g })() })
/** Silver wire, ready in a coil. */
export const coil = (r = 0.017) => { const l: [number, number, number][] = []; for (let i = 0; i <= 150; i++) { const a = (i / 15) * Math.PI * 2, k = r + 0.0011 * Math.sin(i * 0.37) + 0.0007 * Math.sin(i * 1.3); l.push([Math.cos(a) * k, 0.0006 + 0.00045 * Math.floor(i / 22) + 0.0003 * Math.sin(i), Math.sin(a) * k]) } return rod(l, 0.00045, 6) }
/** A sheet of silver with a leaf cut out of it. */
export const leaf = () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.03, 0.002); s.lineTo(0.029, 0.021); s.lineTo(0.002, 0.02); s.closePath(); const h = new THREE.Path(); h.moveTo(0.006, 0.006); h.quadraticCurveTo(0.013, 0.004, 0.018, 0.01); h.quadraticCurveTo(0.01, 0.013, 0.006, 0.006); s.holes.push(h); const g = new THREE.ExtrudeGeometry(s, { depth: 0.0003, bevelEnabled: false, curveSegments: 14 }); g.rotateX(-Math.PI / 2); return g }
