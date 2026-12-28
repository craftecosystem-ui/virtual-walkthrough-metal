import { MUSEUM } from './plan'

export type Foot = [x: number, z: number, along: number, across: number]
type Place = { x: number; z: number; yaw: number; r: number }

const RIM = 0.1
/** No stand is rounder than this, metres from its middle: a long machine is not kept clear of as wide as it is long. What of it reaches further, its room tells piece by piece. */
export const WIDEST = 3

export function standOf(s: Place, radius: number, foot: Foot | null): { along: number; across: number } {
  const side = Math.max(s.r, Math.min(Math.min(WIDEST, radius) * 1.12, s.r * 1.9)) / 1.09, long = foot ? Math.abs(foot[0]) + foot[2] + RIM : 0
  if (long <= side) return { along: side, across: side }
  return { along: long, across: Math.max(s.r / 1.09, Math.min(side, Math.abs(foot![1]) + foot![3] + RIM * 2)) }
}

const GAP = 0.7
export function wallBehind(s: Place): number {
  const room = MUSEUM.spaces.filter((q) => q.kind === 'room' && !q.raised && q.out.holds(s.x, s.z)).sort((a, b) => a.h - b.h)[0], a = (s.yaw * Math.PI) / 180; if (!room) return Infinity
  for (let d = 0; d < 4; d += 0.02) if (!room.out.holds(s.x - Math.sin(a) * d, s.z + Math.cos(a) * d)) return d
  return Infinity
}
export function rounds(s: Place, { along, across }: { along: number; across: number }, wall = along > across + 0.01 ? wallBehind(s) : Infinity): { x: number; z: number; r: number }[] {
  const r = across * 1.09 * 1.15, reach = along - across; if (reach <= 0.01) return [{ x: s.x, z: s.z, r }]
  const n = Math.ceil(reach / (across * 0.6)), th = Math.PI - (s.yaw * Math.PI) / 180, c = Math.cos(th), sn = Math.sin(th)
  const row = (z: number) => Array.from({ length: 2 * n + 1 }, (_, i) => { const x = ((i - n) / n) * reach; return { x: s.x + x * c + z * sn, z: s.z - x * sn + z * c, r } }), slit = wall - r
  return slit > 0.02 && slit < GAP ? [...row(0), ...row(-slit)] : row(0)
}
