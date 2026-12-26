import { doorIds, flood, type Disc, type Ground, type Place } from './layout'
import { outline, type Outline, type Pt, type Shape } from './outline'

export interface Stood { id: string; x: number; z: number; r: number; zone: string; y?: number; rounds?: readonly Disc[] }
export interface Asked { from: Place; wall?: number; slab?: number; stands?: readonly Stood[]; except?: readonly string[] }

const edges = (o: Outline, step: number): Pt[] => o.rings().flatMap((q) => q.flatMap((a, i) => { const b = q[(i + 1) % q.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return [...Array(n)].map((_, k): Pt => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]) }))

export function faults(g: Ground, { from, wall = 1.2, slab = 0.5, stands = [], except = [] }: Asked): string[] {
  const bad: string[] = [], { layout } = g, rooms = layout.rooms.map((r) => { const s = g.spaces.find((q) => q.id === r.id)!, m = s.out.rings()[0][0], y = s.floors(...m)[0]; return { ...r, out: s.out, y0: y, y1: y + s.h, edge: edges(s.out, 0.8) } }), by = new Map(rooms.map((r) => [r.id, r]))
  const free = new Set([...except, ...(layout.meets ?? []).map(([a, b]) => `${a} ${b}`), ...rooms.flatMap((r) => (r.within ? [`${r.id} ${r.within}`] : []))]), may = (a: string, b: string) => free.has(`${a} ${b}`) || free.has(`${b} ${a}`)
  const over = (a: { y0: number; y1: number }, b: { y0: number; y1: number }) => a.y0 < b.y1 + slab && b.y0 < a.y1 + slab, far = (a: { box: Outline['box'] }, b: { box: Outline['box'] }, d: number) => a.box.x0 > b.box.x1 + d || b.box.x0 > a.box.x1 + d || a.box.z0 > b.box.z1 + d || b.box.z0 > a.box.z1 + d

  rooms.forEach((a, i) => { for (const b of rooms.slice(i + 1)) {
    if (may(a.id, b.id) || (a.within && a.within === b.within) || !over(a, b) || far(a.out, b.out, wall)) continue
    let most = -Infinity; for (const [p, q] of [[a, b], [b, a]]) for (const e of p.edge) most = Math.max(most, q.out.depth(...e))
    if (most > 0) bad.push(`${a.id} and ${b.id} overlap`); else if (most > 0.01 - wall) bad.push(`${a.id} and ${b.id}: ${(-most).toFixed(2)} m of rock`)
  } })
  const names = doorIds(layout.doors); for (const [i, d] of layout.doors.entries()) {
    const id = names[i], A = by.get(d.a)!, B = by.get(d.b)!, s = g.spaces.find((q) => q.id === id)!, y = [d.p, d.q].map((p) => s.floors(...p)[0]), lies = { y0: Math.min(...y), y1: Math.max(...y) + (d.h ?? 2.4) }
    if (d.w < 1.2) bad.push(`door ${id} is ${d.w} m wide`)
    const strip = outline({ k: 'strip', p: d.p, q: d.q, w: d.w }), rim = edges(strip, 0.4)
    const ends = s.out.shape as Extract<Shape, { k: 'strip' }>; for (const [r, p] of [[A, ends.p], [B, ends.q]] as const) if (!r.out.holds(...p, r.pad ?? 0.45)) bad.push(`door ${id} does not reach ${r.id}`)
    for (const r of rooms) if (r !== A && r !== B && r.within !== d.a && r.within !== d.b && A.within !== r.id && B.within !== r.id && !may(id, r.id) && !(r.y1 === Infinity && lies.y0 > r.y0 + 2.4) && over(lies, r) && !far(strip, r.out, 0.8) && rim.some((p) => r.out.depth(...p) > -0.8)) bad.push(`door ${id} runs into ${r.id}`)
  }

  const walk = flood(g, [from], 0.4), found = new Set<string>()
  for (const p of walk.places) for (const s of g.spaces) if (s.kind === 'room' && !found.has(s.id) && s.out.holds(p.x, p.z) && s.floors(p.x, p.z).some((f) => Math.abs(f - p.y) < 0.5)) found.add(s.id)
  for (const r of rooms) if (!found.has(r.id)) bad.push(`${r.id} cannot be reached`)
  for (const s of layout.stairs ?? []) { const c = g.stairs.find((q) => q.id === s.id)!.path; for (const e of [c[0], c[c.length - 1]]) if (!walk.near(e.x, e.z, 1, e.y)) bad.push(`one end of stair ${s.id} cannot be reached`) }

  const under = (s: Stood) => s.rounds?.map((o) => ({ x: o.x, z: o.z, r: o.r / 1.15 })) ?? [{ x: s.x, z: s.z, r: s.r }]
  const round: Disc[] = stands.flatMap((s) => under(s).map((o) => ({ x: o.x, z: o.z, r: o.r * 1.15, ...(s.y === undefined ? {} : { y0: s.y - 0.2, y1: s.y + 2 }) }))), crowd = flood(g, [from], 0.4, round)
  for (const s of stands) {
    const home = rooms.filter((r) => r.zone === s.zone && r.out.holds(s.x, s.z) && (s.y === undefined || Math.abs((typeof r.y === 'function' ? r.y(s.x, s.z) : (r.y ?? 0)) - s.y) < 1)), y = s.y ?? home[0]?.y0
    if (!home.length) { bad.push(`${s.id} is not in ${s.zone}`); continue }
    const spare = s.rounds ? -0.02 : 0.1
    if (under(s).some((o) => Math.max(...home.map((r) => r.out.depth(o.x, o.z))) < o.r + spare)) bad.push(`${s.id} touches the wall`)
    if (g.zoneAt(s.x, s.z, y + 1) !== s.zone) bad.push(`${s.id} is taken for ${g.zoneAt(s.x, s.z, y + 1)}`)
    if (!under(s).some((o) => crowd.near(o.x, o.z, o.r + 1.6, y))) bad.push(`nobody gets near ${s.id}`)
  }
  stands.forEach((a, i) => { for (const b of stands.slice(i + 1)) if (Math.abs((a.y ?? 0) - (b.y ?? 0)) < 2 && under(a).some((p) => under(b).some((q) => Math.hypot(p.x - q.x, p.z - q.z) < p.r + q.r + 0.7))) bad.push(`${a.id} and ${b.id} stand too close`) })
  return bad
}
