import { ends, inAir } from '../../src/metal/engine/shut'
import { Barred } from '../../src/metal/world/barred'
import { STEP, TALL, WIDE } from '../../src/metal/world/body'
import { flood, type Place } from '../../src/metal/world/layout'
import { outline } from '../../src/metal/world/outline'
import { PLAN, WHOLE, gongOf, layoutOf, type Part } from '../../src/metal/world/plan'
import { robot, say } from './metal-robot'

export interface Fall { at: Place; how: string; degrees: number; from: string }
/** Everybody who runs, jumps, or jumps backwards against every edge of a plan, with its closed ways barred as in the museum. `net`: whether it caught someone, which tells of an edge that is open. */
export function rim(part: Part, { every = 1, first = 0, rails = true, about = null as Place | null, how = ['runs', 'jumps', 'jumps slantwise', 'hops'] as const as readonly string[] } = {}) {
  const r = robot(part), rooms = new Map(r.g.layout.rooms.map((q) => [q.id, { q, out: outline(q.shape), y: (x: number, z: number) => (typeof q.y === 'function' ? q.y(x, z) : q.y ?? 0) }])), own = new Set(rooms.keys()), bars = new Barred()
  const beyond = layoutOf(WHOLE, gongOf(WHOLE)).doors.filter((d) => d.a !== 'gong' && d.b !== 'gong' && part(d.a) !== part(d.b))
  bars.bars = ends([...r.g.layout.doors, ...beyond], own, (id) => own.has(id), (id, x, z) => !!rooms.get(id)?.out.holds(x, z)).filter((q) => rooms.has(q.from)).map((q) => ({ ...q, floor: rooms.get(q.from)!.y(...q.at), early: !rooms.has(q.to), pit: inAir(q.to) })); r.c.movers = [r.gong, bars]
  if (!rails) r.c.rails = null
  r.b.stands = (x, y, z) => r.g.floorsAt(x, z).some((f) => Math.abs(f - y) < 0.3)
  const start = [...rooms.values()].filter(({ q }) => q.id !== 'gong').map(({ q, out }) => { if (q.line) return q.line[q.line.length >> 1]; const { x0, x1, z0, z1 } = out.box; for (let k = 0; k < 400; k++) { const x = x0 + ((x1 - x0) * ((k * 0.618) % 1)), z = z0 + ((z1 - z0) * (k + 0.5)) / 400; if (out.holds(x, z, -0.6)) return { x, y: rooms.get(q.id)!.y(x, z), z } } return { x: q.shape.k === 'poly' ? q.shape.p[0][0] : 0, y: rooms.get(q.id)!.y(0, 0), z: q.shape.k === 'poly' ? q.shape.p[0][1] : 0 } })
  const places = flood(r.g, start, 0.5).places, key = (x: number, z: number) => Math.round(x * 2) * 4096 + Math.round(z * 2), at = new Map<number, number[]>(); for (const p of places) { const k = key(p.x, p.z); at.set(k, [...(at.get(k) ?? []), p.y]) }
  const has = (x: number, y: number, z: number) => at.get(key(x, z))?.some((f) => Math.abs(f - y) < 0.7) ?? false, falls: Fall[] = []; let tries = 0, edges = 0, tight = 0
  const try_ = (p: Place, way: string, degrees: number) => {
    const a = (degrees * Math.PI) / 180, x = Math.sin(a), z = -Math.cos(a); r.b.place(p.x, p.y, p.z); r.b.lost = 0; tries++; let low = p.y
    for (let t = 0; t < 1.5; t += 1 / 40) { const jump = way !== 'runs' && Math.floor(t * 7 + 0.5) % 2 === 1; r.tick({ x, z, run: way !== 'hops', jump }, 1 / 40); low = Math.min(low, r.b.p.y); if (r.b.lost) { falls.push({ at: { x: r.b.lostAt.x, y: r.b.lostAt.y, z: r.b.lostAt.z }, how: way, degrees, from: say(p) }); return } }
  }
  for (const p of places) {
    const out = [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].filter(([a, b]) => !has(p.x + a, p.y, p.z + b)); if (!out.length || (about && Math.hypot(p.x - about.x, p.y - about.y, p.z - about.z) > 4)) continue; if (edges++ % every !== first) continue
    const x = out.reduce((s, o) => s + o[0], 0), z = out.reduce((s, o) => s + o[1], 0), d = (Math.atan2(x || out[0][0], -(z || (x ? 0 : out[0][1]))) * 180) / Math.PI
    // in the side of a doorway nobody can stand: from half a metre further in
    const u = Math.sin((d * Math.PI) / 180), v = -Math.cos((d * Math.PI) / 180), from = [0, 0.3, 0.6].map((k) => ({ x: p.x - u * k, y: p.y, z: p.z - v * k })).find((q) => r.c.free(q.x, q.y, q.z, STEP, TALL, WIDE) && r.c.floor(q.x, q.y + 0.6, q.z, 1.2) > -Infinity); if (!from) { tight++; continue }
    for (const w of how) for (const e of w === 'jumps slantwise' ? [-55, 55] : [0]) try_(from, w, d + e)
  }
  return { falls, tries, edges, tight, r }
}
export const LOOKED: readonly string[] = ['fire', 'house', 'voice', 'body', 'lamp', 'market', 'sky', 'field']
export { PLAN }
