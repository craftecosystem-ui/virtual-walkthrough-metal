/** What keeps the rain off, for the map of heights from straight above (top.ts): the great bell as it stands, the roof between its rim and the wall of the crown, the hoods over the two landings up there, a lid over every closed room of the plan, and the nine awnings of the Bazaar. The floors one walks on are not in here. */
import * as THREE from 'three'
import { FLOORS, LAYOUT, PLAN } from '../world/plan'
import { outline, polar, type Pt } from '../world/outline'
import { AWNINGS } from './wet'

/** Rooms with walls and yet under the open sky: the lotus of the crown. */
export const ROOFLESS: ReadonlySet<string> = new Set(['crown'])
/** The great bell ends here; its closed shoulder is not built (outbox/9/scenes/rooms/crown, RIM). */
export const RIM = 67.2
/** From the floor of the crown over its low wall to the rim of the bell, [radius, height]: over the lamps, the shaft and everything below. The wall is drawn a little lower than its 0.9 m, so that no water is seen to run off it. */
const DECK: readonly Pt[] = [[10.4, FLOORS.crown], [12.24, FLOORS.crown], [12.3, 65.4], [13.4, 65.72], [15, 66.32], [18, 66.84], [20.6, 67.12], [20.9, RIM]]
/** The hoods over the doors of the crown and over the landings behind them: half as wide, from and to which distance from the middle, how high. */
const HOODS = [[1, 12.66, 13.5, 67.46], [3.2, 13.2, 16.6, 68]] as const

export function roofs(): Float32Array {
  const out: number[] = [], quad = (...q: (readonly number[])[]) => { for (const i of [0, 1, 2, 0, 2, 3]) out.push(...q[i]) }
  const lathe = (l: readonly Pt[], n = 160) => { for (let k = 0; k < n; k++) for (let i = 0; i + 1 < l.length; i++) { const p = (r: number, y: number, j: number) => { const [x, z] = polar([0, 0], r, (j * 360) / n); return [x, y, z] }; quad(p(...l[i], k), p(...l[i], k + 1), p(...l[i + 1], k + 1), p(...l[i + 1], k)) } }
  lathe([...PLAN.profile.filter(([y]) => y < RIM - 0.01), [RIM, 20.8] as Pt].map(([y, r]): Pt => [r, y])); lathe(DECK)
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
