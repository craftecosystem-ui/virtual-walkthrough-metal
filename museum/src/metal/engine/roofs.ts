/** What keeps the rain off, for the map of heights from straight above (top.ts): the great bell as it stands, with its four openings towards the Lip, the roof between its rim and the wall of the crown, the hoods over the two landings up there, a lid over every closed room of the plan, and the nine awnings of the Bazaar. The floors one walks on are not in here. */
import * as THREE from 'three'
import { FLOORS, LAYOUT, PLAN } from '../world/plan'
import { azimuth, outline, polar, type Pt } from '../world/outline'
import { AWNINGS } from './wet'

/** Rooms with walls and yet under the open sky: the lotus of the crown. */
export const ROOFLESS: ReadonlySet<string> = new Set(['crown'])
/** The great bell ends here; its closed shoulder is not built (outbox/9/scenes/rooms/crown, RIM). */
export const RIM = 67.2
/** From the floor of the crown over its low wall to the rim of the bell, [radius, height]: over the lamps, the shaft and everything below. The wall is drawn a little lower than its 0.9 m, so that no water is seen to run off it. */
const DECK: readonly Pt[] = [[10.4, FLOORS.crown], [12.24, FLOORS.crown], [12.3, 65.4], [13.4, 65.72], [15, 66.32], [18, 66.84], [20.6, 67.12], [20.9, RIM]]
/** The hoods over the doors of the crown and over the landings behind them: half as wide, from and to which distance from the middle, how high. */
const HOODS = [[1, 12.66, 13.5, 67.46], [3.2, 13.2, 16.6, 68]] as const

/** The bridges and landings of the Lip end at a door through the wall of the bell, which is cut away there from so far on, metres from the middle: from there one stands under the sky (OVER in wet.ts says the same of the wet floor). */
export const CUT = 57.3
const WAYS = ['span-north', 'span-south', 'landing-west', 'landing-east'], HALF = 1.1

/** What of the wall is open at a distance from the middle, round the circle: from and to which azimuth, over the way itself and over the floor of its door, which leads off aslant from the two bridges. Beside them the bell still keeps the rain off. */
const DOORS = WAYS.map((id) => {
  const deg = 180 / Math.PI, b = outline(LAYOUT.rooms.find((r) => r.id === id)!.shape).box, a = azimuth([0, 0], [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]), d = LAYOUT.doors.find((q) => (q.a === id && q.b.startsWith('lip-')) || (q.b === id && q.a.startsWith('lip-')))!
  const [[px, pz], [qx, qz]] = d.a === id ? [d.p, d.q] : [d.q, d.p], l = Math.hypot(qx - px, qz - pz), ux = (qx - px) / l, uz = (qz - pz) / l, m = px * ux + pz * uz, pp = px * px + pz * pz
  return { a, open: (r: number): Pt => { const way = Math.asin(HALF / r) * deg; if (r * r < pp) return [a - way, a + way]; const t = Math.sqrt(m * m - pp + r * r) - m, x = px + ux * t, z = pz + uz * t, off = ((azimuth([0, 0], [x, z]) - a + 540) % 360) - 180, half = Math.asin(d.w / 2 / ((ux * x + uz * z) / r) / r) * deg; return [a + Math.min(-way, off - half), a + Math.max(way, off + half)] } }
}).sort((p, q) => p.a - q.a)

export function roofs(): Float32Array {
  const out: number[] = [], quad = (...q: (readonly number[])[]) => { for (const i of [0, 1, 2, 0, 2, 3]) out.push(...q[i]) }
  const N = 160, e = 360 / N, on = ([r, y]: Pt, a: number) => { const k = Math.floor(a / e), t = a / e - k, at = (n: number) => polar([0, 0], r, (((n % N) + N) % N) * e), [x, z] = at(k), [u, v] = at(k + 1); return [x + (u - x) * t, y, z + (v - z) * t] } /* on the straight piece between two points of the circle, so that no gap is left beside an opening */
  const lathe = (l: readonly Pt[]) => { for (let k = 0; k < N; k++) for (let i = 0; i + 1 < l.length; i++) quad(on(l[i], k * e), on(l[i], (k + 1) * e), on(l[i + 1], (k + 1) * e), on(l[i + 1], k * e)) }
  /* the wall of the bell in three pieces: below the floor of the Lip, along the openings, and above them */ const wall = [...PLAN.profile.filter(([y]) => y < RIM - 0.01), [RIM, 20.8] as Pt].map(([y, r]): Pt => [r, y]), low = FLOORS.market /* the Lip lies at the height of the Market */
  const i = wall.findIndex(([, y]) => y > low), j = wall.findIndex(([r, y]) => y > low && r < CUT), mix = ([r, y]: Pt, [u, v]: Pt, t: number): Pt => [r + (u - r) * t, y + (v - y) * t], foot = mix(wall[i - 1], wall[i], (low - wall[i - 1][1]) / (wall[i][1] - wall[i - 1][1])), lid = mix(wall[j - 1], wall[j], (CUT - wall[j - 1][0]) / (wall[j][0] - wall[j - 1][0]))
  const band = [foot, ...wall.slice(i, j), lid].flatMap((p, k, l) => (k ? [0.2, 0.4, 0.6, 0.8, 1].map((t) => mix(l[k - 1], p, t)) : [p])) /* so fine that the edges of an opening follow its door */
  lathe([...wall.slice(0, i), foot]); lathe([lid, ...wall.slice(j)]); lathe(DECK)
  for (let k = 0; k + 1 < band.length; k++) DOORS.forEach((d, n) => {
    const p = band[k], q = band[k + 1], next = DOORS[(n + 1) % DOORS.length], turn = n + 1 < DOORS.length ? 0 : 360, [pu, pv] = d.open(p[0]), [qu, qv] = d.open(q[0]), pe = next.open(p[0])[0] + turn, qe = next.open(q[0])[0] + turn, from = Math.max(pv, qv), to = Math.min(pe, qe), c: number[] = []; for (let g = Math.ceil(from / e + 1e-6); g * e < to - 1e-6; g++) c.push(g * e)
    const P = [pv, ...c, pe], Q = [qv, ...c, qe]; for (let g = 0; g + 1 < P.length; g++) quad(on(p, P[g]), on(p, P[g + 1]), on(q, Q[g + 1]), on(q, Q[g]))
    /* the sill of the opening: a corner of it lies beside the floor of the plan, and no drop falls through there into the storeys below */ const sill = (r: number, a: number) => { const [x, z] = polar([0, 0], r, a); return [x, low, z] }; quad(sill(p[0], pu), sill(p[0], pv), sill(q[0], qv), sill(q[0], qu))
  })
  for (const s of [-1, 1]) for (const [w, a, b, y] of HOODS) quad([-w, y, a * s], [w, y, a * s], [w, y, b * s], [-w, y, b * s])
  for (let k = 0; k < AWNINGS.many; k++) { const a = AWNINGS, az = a.first + k * a.every, at = (r: number, t: number, y: number) => { const [x, z] = polar([0, 0], r, az), [u, v] = polar([0, 0], t, az + 90); return [x + u, y, z + v] }; quad(at(a.from, -a.half, a.high), at(a.from, a.half, a.high), at(a.to, a.half, a.low), at(a.to, -a.half, a.low)) }
  for (const r of LAYOUT.rooms) {
    if (r.h === undefined || r.id === 'gong' || ROOFLESS.has(r.id)) continue; const o = outline(r.shape), h = r.h
    if (r.line) {
      const l = r.line, half = Math.max(...l.map((p) => o.depth(p.x, p.z))) + 0.3, side = (k: number, s: number) => { const a = l[Math.max(0, k - 1)], b = l[Math.min(l.length - 1, k + 1)], L = Math.hypot(b.x - a.x, b.z - a.z), p = l[k]; return [p.x + ((b.z - a.z) / L) * half * s, p.y + h, p.z - ((b.x - a.x) / L) * half * s] }
      for (let k = 0; k + 1 < l.length; k++) quad(side(k, 1), side(k, -1), side(k + 1, -1), side(k + 1, 1))
    } else if (typeof r.y !== 'function') {
      const y = (r.y ?? 0) + h, v = o.rings().map((q) => q.map(([x, z]) => new THREE.Vector2(x, z))); if (THREE.ShapeUtils.isClockWise(v[0])) v[0].reverse(); for (const q of v.slice(1)) if (!THREE.ShapeUtils.isClockWise(q)) q.reverse()
      const all = v.flat(); for (const f of THREE.ShapeUtils.triangulateShape(v[0], v.slice(1))) for (const i of f) out.push(all[i].x, y, all[i].y)
    }
  }
  return new Float32Array(out)
}
