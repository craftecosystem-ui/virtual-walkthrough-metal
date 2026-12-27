import type { Vec3 } from './base'
import { FLOORS } from './plan'

/** What is struck and blown in the Voice: two gongs before the wall of the east half, two great horns before that of the west. As the room was built (SWELL, GONG_Y and great in its voice.py). */
export interface Sounder { half: 'struck' | 'blown'; at: Vec3; /** Into the room. */ face: Vec3; r: number; /** Metres along the outer wall, from the north, as the leaves have it in their second coordinates. */ way: number }
const NORTH = 20.2, SOUTH = 47
const one = (half: Sounder['half'], out: number, x: number, z: number, y: number, r: number, way: number): Sounder => ({ half, at: [out * x, FLOORS.voice + y, z], face: [-out * 0.86, 0, z < 0 ? 0.51 : -0.51], r, way })
export const SOUNDERS: readonly Sounder[] = [
  one('struck', 1, 21.234, -12.578, 3.24, 2.4, NORTH), one('struck', 1, 21.234, 12.578, 3.24, 2.4, SOUTH),
  one('blown', -1, 20.34, -12.048, 3.3, 1.86, NORTH), one('blown', -1, 20.34, 12.048, 3.3, 1.86, SOUTH),
]
export const otherOf = (i: number) => i ^ 1
/** East or west: the sign of x. */
export const sideOf = (i: number) => (SOUNDERS[i].half === 'struck' ? 1 : -1)
/** The wave: metres a second along the wall, and the two ends of the wall. */
export const WAVE = { speed: 7, from: 0.47, to: 66.74 }
export const arrives = (i: number, way: number) => Math.abs(way - SOUNDERS[i].way) / WAVE.speed
/** The other gong, or the other horn, answers last: when the wave has reached the farther end of the wall. */
export const answersAfter = (i: number) => Math.max(arrives(i, WAVE.from), arrives(i, WAVE.to)) + 0.4
/** The five sheaves of horns of one half: where they sound from, and their place along the wall. */
export const SHEAVES: readonly { at: Vec3; way: number }[] = [[8.6, 1.5, -12.3, 8.7], [20.5, 1.6, -8.3, 24], [14.6, 1.5, -0.3, 32.5], [20.5, 1.6, 8.3, 43.2], [8.6, 1.5, 12.3, 58]].map(([x, y, z, way]) => ({ at: [x, FLOORS.voice + y, z] as Vec3, way }))

/** Both halves lie on one floor, on either side of the shaft. */
export const halfAt = (p: { x: number; y: number }): Sounder['half'] | null => (Math.abs(p.y - FLOORS.voice) > 2 ? null : p.x > 0 ? 'struck' : 'blown')
const NEAR = 11
/** The two of the half one stands in, the nearer first; none for whoever stands far from both. */
export function besideSounders(p: { x: number; y: number; z: number }): readonly [number, number] | null {
  const half = halfAt(p); if (!half) return null
  const l = SOUNDERS.flatMap((s, i) => (s.half === half ? [{ i, d: Math.hypot(s.at[0] - p.x, s.at[2] - p.z) }] : [])).sort((a, b) => a.d - b.d); return l[0].d < NEAR ? [l[0].i, l[1].i] : null
}
const FAR = 26
/** Which of them a line of sight meets on its face, and how far off. */
export function sounderOn(o: Vec3, d: Vec3): { i: number; t: number } | null {
  if (o[1] < FLOORS.voice || o[1] > FLOORS.voice + 7) return null
  let best: { i: number; t: number } | null = null; const l = Math.hypot(...d)
  SOUNDERS.forEach(({ at, face, r }, i) => {
    if (o[0] * at[0] <= 0) return
    const down = (d[0] * face[0] + d[1] * face[1] + d[2] * face[2]) / l; if (down > -0.05) return
    const t = ((at[0] - o[0]) * face[0] + (at[1] - o[1]) * face[1] + (at[2] - o[2]) * face[2]) / down; if (t <= 0 || t > FAR || (best && best.t < t)) return
    if (Math.hypot(...[0, 1, 2].map((k) => o[k] + (d[k] / l) * t - at[k])) <= r) best = { i, t }
  })
  return best
}
