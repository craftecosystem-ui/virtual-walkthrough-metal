// How far does one see along each gallery? "Never the end at once" as a number, with one broken case that must be red.
import { FLAT } from '../../design/plan.mjs'

const rad = Math.PI / 180
const cross = (p, d, a, b) => { const ex = b[0] - a[0], ez = b[1] - a[1], q = d[0] * ez - d[1] * ex; if (Math.abs(q) < 1e-12) return Infinity; const t = ((a[0] - p[0]) * ez - (a[1] - p[1]) * ex) / q, u = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / q; return t > 1e-6 && u >= 0 && u <= 1 ? t : Infinity }
const holds = (q, [x, z]) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [a, b] = q[i], [d, e] = q[j]; if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c } return c }
const az = ([x, z]) => Math.atan2(Math.abs(x), -z) / rad
export function furthest(poly, eye) {
  let far = 0
  for (let k = 0; k < 1440; k++) {
    const d = [Math.sin(k * rad / 4), -Math.cos(k * rad / 4)]; let t = Infinity
    for (let i = 0; i < poly.length; i++) t = Math.min(t, cross(eye, d, poly[i], poly[(i + 1) % poly.length]))
    if (Number.isFinite(t)) far = Math.max(far, az([eye[0] + d[0] * t, eye[1] + d[1] * t]))
  }
  return far
}
const door = (id, side) => { const d = FLAT.doors.find((q) => q.a === `${id}-hall-north` && q.b === `${id}-${side}`), l = Math.hypot(d.q[0] - d.p[0], d.q[1] - d.p[1]), u = [(d.q[0] - d.p[0]) / l, (d.q[1] - d.p[1]) / l]; return [0.4, 1.2, 2].map((s) => [d.q[0] + u[0] * s, d.q[1] + u[1] * s]) }
const END = 150
let red = 0
for (const id of ['voice', 'body', 'sky']) for (const side of ['east', 'west']) {
  const poly = FLAT.voids.find((v) => v.id === `${id}-${side}`).poly, at = door(id, side).filter((p) => holds(poly, p)), far = Math.max(...at.map((p) => furthest(poly, p))), ok = at.length > 0 && far < END
  if (!ok) red++
  console.log(`${id}-${side}`.padEnd(12), `from the north door one sees to ${far.toFixed(0)} of 166 degrees (${at.length} places)`, ok ? 'holds' : 'RED: the end is seen at once')
}
const straight = [[-4, 0], [4, 0], [4, 40], [-4, 40]].map(([x, z]) => [x + 15, z - 20]), broken = furthest(straight, [15, -19])
console.log('broken case'.padEnd(12), `a straight hall: ${broken.toFixed(0)} degrees`, broken >= END ? 'red, as it must be' : 'THE TEST IS BLIND')
process.exit(red || broken < END ? 1 : 0)
