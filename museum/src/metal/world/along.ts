import type { Pose, Round } from './before'
import type { Ground, Place } from './layout'

const FOLLOW = 1.8, NEAR_ENOUGH = 2.8
export function alongside(me: Place, to: Place, obs: Round, plan: Ground): Place | 'here' | null {
  const d = Math.hypot(to.x - me.x, to.z - me.z), together = !plan.parted(me, to); if (d < NEAR_ENOUGH && together) return 'here'
  const n = Math.ceil(d / 0.4), on = (k: number) => [me.x + (to.x - me.x) * k, me.z + (to.z - me.z) * k] as const; let clear = d < 16 && d > FOLLOW, y = plan.groundY(me.x, me.z, me.y)
  for (let i = 1; i < n && clear; i++) { const [x, z] = on(i / n), f = plan.groundY(x, z, y); if (plan.walkable(x, z, f, obs)) y = f; else clear = i * 0.4 > d - 1 }
  if (clear && !plan.parted({ x: to.x, y, z: to.z }, to)) { const [x, z] = on((d - FOLLOW) / d), f = plan.groundY(x, z, y); if (plan.walkable(x, z, f, obs)) return { x, y: f, z } }
  return d < 7 && together && plan.zoneAt(to.x, to.z, to.y) === plan.zoneAt(me.x, me.z, me.y) ? 'here' : null
}
export function beside(to: Place, obs: Round, plan: Ground): Pose | null {
  const zone = plan.zoneAt(to.x, to.z, to.y)
  for (const r of [FOLLOW, 2.6, 1.2]) for (let a = 0; a < 8; a++) {
    const x = to.x + Math.sin(a * 0.785) * r, z = to.z + Math.cos(a * 0.785) * r, y = plan.groundY(x, z, to.y)
    if (!plan.parted({ x, y, z }, to) && plan.zoneAt(x, z, y) === zone && plan.walkable(x, z, y, obs)) return [x, z, (Math.atan2(to.x - x, -(to.z - z)) * 180) / Math.PI, 0, y]
  }
  return null
}
