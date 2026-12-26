import { Body, REST } from '../../src/metal/world/body'
import type { Collider } from '../../src/metal/world/collide'
import type { Gong } from '../../src/metal/world/gong'
import { lay, type Ground, type Place } from '../../src/metal/world/layout'
import { layoutOf, gongOf, FLOORS, SHAFT, type Part, type ZoneId } from '../../src/metal/world/plan'
import { colliderOf, roughOf } from '../../src/metal/world/rough'
import { Stroll, Way } from '../../src/metal/world/way'

export interface Robot { g: Ground<ZoneId>; gong: Gong; c: Collider; way: Way; b: Body; tick(ask?: Partial<typeof REST>, dt?: number): void; go(to: Place, most?: number): string; high: number; low: number; metres: number }
export const say = (p: Place) => [p.x, p.y, p.z].map((v) => v.toFixed(2)).join(', ')
export function robot(part: Part): Robot {
  const gong = gongOf(part), g = lay(layoutOf(part, gong)), c = colliderOf(roughOf(g, { r: SHAFT.r, wall: SHAFT.wall, low: FLOORS.fire - 1, high: FLOORS.crown - 0.4, gong, stops: gong.stops.map((s) => ({ ...s })) })); c.movers = [gong]
  const way = new Way(c, g), b = new Body(c)
  const r: Robot = {
    g, gong, c, way, b, high: -Infinity, low: Infinity, metres: 0,
    tick(ask = {}, dt = 1 / 30) { gong.step(dt, { aboard: gong.aboard(b.p), between: gong.between(b.p) }); const x = b.p.x, z = b.p.z; b.step(dt, { ...REST, ...ask }); r.metres += Math.hypot(b.p.x - x, b.p.z - z); r.high = Math.max(r.high, b.p.y); r.low = Math.min(r.low, b.p.y) },
    go(to, most = 400) {
      const at = { x: b.p.x, y: b.p.y, z: b.p.z }, route = way.find(at, to); if (!route) return `no way from ${say(at)} to ${say(to)}`
      if (!route.whole) return `only as far as ${say(route.path[route.path.length - 1])} on the way to ${say(to)}`
      const s = new Stroll(route.path, b.p)
      for (let t = 0; t < most; t += 1 / 30) { const ask = { ...REST }, is = s.step(b, 1 / 30, ask); if (is === 'there') return Math.hypot(b.p.x - to.x, b.p.z - to.z) < 0.5 && Math.abs(b.p.y - to.y) < 0.8 ? '' : `arrived at ${say(b.p)} and not at ${say(to)}`; if (is === 'stuck') return `stuck at ${say(b.p)} on the way to ${say(to)}`; r.tick(ask); if (b.lost || b.fell) return `fell near ${say(b.lostAt)} on the way to ${say(to)}` }
      return `too long on the way to ${say(to)}`
    },
  }
  return r
}
