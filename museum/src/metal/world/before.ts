import type { Disc, Ground } from './layout'
import { thingOf } from './machines'
import { groundY, MUSEUM, THE_GONG, ZONES, type Slot, type ZoneId } from './plan'

export type Pose = [x: number, z: number, yaw: number, pitch: number, y: number]
export const written = ([x, z, yaw, pitch, y]: Readonly<Pose>, plan: Ground = MUSEUM): number[] => [x, z, yaw, pitch, plan.groundY(x, z, y)]
/** The storey at which somebody stood on the gong, from the height in the address: the plan knows the gong only where it lies now, and on a page just opened that is the ground floor. A link made under way leads to the nearest stop. */
const storeyOn = (x: number, z: number, h: number | undefined) => (h !== undefined && THE_GONG.holds(x, z) && h > THE_GONG.stops[0].y - 1 ? THE_GONG.stops.reduce((b, s) => (Math.abs(s.y - h) < Math.abs(b.y - h) ? s : b)).y : null)
export function readPose([x, z, yaw, pitch = 0, h]: readonly number[], plan: Ground = MUSEUM): Pose | null {
  if (![x, z, yaw, pitch, h ?? 0].every(Number.isFinite)) return null
  const storey = plan === MUSEUM ? storeyOn(x, z, h) : null; if (storey !== null) return [x, z, yaw, pitch, storey]
  const y = h === undefined ? plan.meant.groundY(x, z) : plan.groundY(x, z, h); return plan.walkable(x, z, y) ? [x, z, yaw, pitch, y] : null
}
/** Rooms where one arrives better than the plan says: the Fire looks along the running metal to the pour, the Ironworks to the tapping hole, past the great rolls and not at the stem of a tree. */
const BETTER: Partial<Record<ZoneId, readonly [x: number, z: number, yaw: number]>> = { fire: [0.34, -19.6, 148], ironworks: [-8.49, -10.11, 335] }
export const arrival = (zone: ZoneId, pitch = 0): Pose => { const { arrive, floor } = ZONES.find((q) => q.id === zone)!, [x, z, yaw] = BETTER[zone] ?? arrive; return [x, z, yaw, pitch, groundY(x, z, floor)] }
export type Round = readonly Disc[]
export function before<Z extends string>(obs: Round, s: { x: number; z: number; yaw: number; zone: Z; y: number }, want: number, height: number, plan: Ground<Z>): Pose | null {
  const foot = plan.groundY(s.x, s.z, s.y)
  for (let r = 0; r < 14; r++) for (const turn of [0, 20, -20, 45, -45, 80, -80]) {
    const d = want + (r % 2 ? 1 : -1) * Math.ceil(r / 2) * 0.35, a = ((s.yaw + turn) * Math.PI) / 180, x = s.x + Math.sin(a) * d, z = s.z - Math.cos(a) * d
    if (d > 0.9 && plan.walkable(x, z, foot, obs) && plan.zoneAt(x, z, foot) === s.zone) return [x, z, s.yaw + turn + 180, Math.max(-30, Math.min(40, (Math.atan2(height - 1.66, d) * 180) / Math.PI)), plan.groundY(x, z, foot)]
  }
  return null
}
/** Before the front of a work: `front` in degrees from where its stand faces. */
export const beforeWork = (obs: Round, s: Slot, tall: number, front = 0) => before(obs, front ? { ...s, yaw: s.yaw + front } : s, tall < 0.15 ? 1.2 : Math.max(2, tall * 1.25 + 0.6), s.y - groundY(s.x, s.z, s.y) + tall * 0.5, MUSEUM)
export const beforeStation = (obs: Round, id: string) => { const s = thingOf(id), wide = s?.kind === 'making' || s?.kind === 'ours'; return s ? before<ZoneId>(obs, s, s.r + (wide ? 2.1 : 1.2), wide ? 1.2 : 1.1, MUSEUM) : null }
