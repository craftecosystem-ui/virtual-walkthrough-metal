import type { Vec3 } from './base'
import { RATIO, type BellId } from '../sound/tuning'

/** The eight bells on the arm of the Lip, the deepest first: where each hangs from, and how wide it is, as the room was baked (its room.json, "bells"). */
export const CARILLON: readonly { at: Vec3; across: number }[] = [
  { at: [63.694, 18.412, -1.448], across: 0.66 }, { at: [63.409, 19.158, -0.657], across: 0.587 }, { at: [63.079, 19.715, 0.148], across: 0.528 }, { at: [62.702, 20.088, 0.959], across: 0.495 },
  { at: [62.297, 20.279, 1.748], across: 0.44 }, { at: [61.896, 20.306, 2.484], across: 0.396 }, { at: [61.52, 20.183, 3.152], across: 0.352 }, { at: [61.187, 19.915, 3.742], across: 0.33 },
]
/** Sa to the upper Sa: each bell has the voice of one of the eight great bells, an octave above it. */
export const VOICES = (Object.keys(RATIO) as BellId[]).sort((a, b) => RATIO[a] - RATIO[b])
export const OCTAVE = 2
export const middleOf = (i: number): Vec3 => { const { at: [x, y, z], across } = CARILLON[i]; return [x, y - across * 0.45, z] }
const FAR = 24
/** Which bell a line of sight meets, counted from 0, and how far off. A bell is a little easier to hit than it is wide. */
export function bellOn(o: Vec3, d: Vec3): { i: number; t: number } | null {
  let best: { i: number; t: number } | null = null, least = 1
  CARILLON.forEach(({ across }, i) => {
    const m = middleOf(i), v = [m[0] - o[0], m[1] - o[1], m[2] - o[2]], l = Math.hypot(...d), t = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l; if (t <= 0 || t > FAR) return
    const off = Math.sqrt(Math.max(0, v[0] ** 2 + v[1] ** 2 + v[2] ** 2 - t * t)) / (across * 0.55 + 0.07); if (off < least) { least = off; best = { i, t } }
  })
  return best
}
