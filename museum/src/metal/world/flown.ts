import * as THREE from 'three'
import { cutAfter, filmAt, gongAt, ridesOf } from '../content/course'
import { dimsOf } from '../content/fit'
import type { FilmStop } from '../content/types'
import { bundledContent } from '../content/seed'
import { seat } from '../engine/seat'
import { gongForm, storeyDoors, type Blocked, type Moves } from './flownPlan'
import type { Post } from './collide'
import { outOf } from './plot'
import * as P from './plan'
import { colliderOf, roughOf } from './rough'
import { rounds, standOf } from './stand'
import { placesOf } from './twins'

/** A place of a film's way that comes too near to something, once for each thing it passes: the second, the eye, how far it is, in metres (0: it goes through), and what it is. */
export interface Near { t: number; p: [number, number, number]; distance: number; what: string }
/** So near the eye may come to walls, leaves, rails and works. */
export const LEAST = 0.3
/** So long the leaves of a door take to open, seconds (house.ts, `hinges`). */
const TAKES = 1.3
const V = THREE.Vector3

export function around(index: { rooms: Record<string, { covers?: string[]; stands?: Record<string, { top: number; at?: number[]; turn?: number; tilt?: P.Tilt }>; blocked?: Blocked[]; moves?: Moves; hull?: { axis: number[]; profile: number[][] } }> }) {
  for (const r of Object.values(index.rooms)) for (const [slot, s] of Object.entries(r.stands ?? {})) (P.raise as (...a: unknown[]) => void)(slot, s.top, s.at, s.turn, s.tilt, s)
  const rough = roughOf(P.MUSEUM, { r: P.SHAFT.r, wall: P.SHAFT.wall, low: P.FLOORS.fire - 1, high: P.FLOORS.crown - 0.4, gong: P.THE_GONG, stops: P.THE_GONG.stops.map((s) => ({ ...s })) }), walls = colliderOf(rough), own = walls.bvh.geometry.index!
  const partOf = (face: number) => { const k = Math.floor(own.getX(face * 3) / 3); let i = rough.from.findIndex((f) => f > k); if (i < 0) i = rough.from.length; return rough.of[i - 1] }
  const pieces = bundledContent().pieces, works = pieces.flatMap((p) => { const d = dimsOf(p); return !d ? [] : placesOf(p, pieces).map((s) => (s.id === p.slot ? P.slotOf(p) ?? s : s)).map((slot) => { const o = new THREE.Object3D(), k = p.height / d.h; seat(o, slot, p.turn); o.scale.setScalar(k); o.updateMatrixWorld(true); return { id: p.id, title: p.title, slot, k, back: o.matrixWorld.clone().invert(), box: new THREE.Box3(new V(-d.w / 2, 0, -d.d / 2), new V(d.w / 2, d.h, d.d / 2)), r: Math.hypot(d.w, d.h, d.d) * k + 1 } }) })
  const posts: (Post & { what: string })[] = [
    ...works.flatMap((w) => rounds(w.slot, standOf(w.slot, w.slot.r, null)).map((o) => ({ ...o, y0: P.groundY(w.slot.x, w.slot.z, w.slot.y) - 0.2, y1: w.slot.y, what: `the stand of ${w.title} (${w.slot.id})` }))),
    ...P.bedsOf(P.PART).map((b) => ({ x: b.x, z: b.z, r: b.r, y0: b.y0, y1: b.y1, what: `what stands in ${b.room}` })),
    ...Object.entries(index.rooms).flatMap(([id, r]) => (r.blocked ?? []).map((b) => ({ ...b, what: `what stands in ${id}` }))),
  ]
  /* the shells of the small bells, as they are packed: over the rim the eye is either in one or beside it */
  const shells = Object.entries(index.rooms).flatMap(([id, r]) => (r.hull && P.PLAN.bells.some((b) => b.id === id) ? [{ id, axis: r.hull.axis, line: r.hull.profile }] : []))
  /* the wall of the great Bell: where a way of the plan leads through it, the walls of that way count instead */
  const great = P.PLAN.profile as unknown as readonly [number, number][]
  const point = new V()
  const things = (x: number, y: number, z: number, most: number): { distance: number; what: string }[] => {
    const out: { distance: number; what: string }[] = [], hit = walls.bvh.closestPointToPoint(point.set(x, y, z), undefined, 0, most); if (hit && hit.distance < most) out.push({ distance: hit.distance, what: `a wall or a floor of ${partOf(hit.faceIndex)}` })
    for (const w of works) { if (Math.hypot(x - w.slot.x, y - w.slot.y, z - w.slot.z) > w.r + most) continue; const d = w.box.distanceToPoint(point.set(x, y, z).applyMatrix4(w.back)) * w.k; if (d < most) out.push({ distance: d, what: `${w.title} (${w.id}, ${w.slot.id})` }) }
    for (const o of posts) { const up = Math.max(0, o.y0 - y, y - o.y1); if (up >= most) continue; const side = Math.max(0, o.poly ? outOf(o, x, z).gap : Math.hypot(x - o.x, z - o.z) - o.r), d = Math.hypot(up, side); if (d < most) out.push({ distance: d, what: o.what }) }
    for (const s of shells) { const r = Math.hypot(x - s.axis[0], z - s.axis[1]); if (r > 16) continue; for (let i = 0; i + 1 < s.line.length; i++) { const [r0, y0] = s.line[i], [r1, y1] = s.line[i + 1], k = Math.max(0, Math.min(1, ((r - r0) * (r1 - r0) + (y - y0) * (y1 - y0)) / ((r1 - r0) ** 2 + (y1 - y0) ** 2))), d = Math.hypot(r - r0 - k * (r1 - r0), y - y0 - k * (y1 - y0)); if (d < most && y > 2.6) out.push({ distance: d, what: `the shell of ${s.id}` }) } }
    if (!P.SIGHT.standing({ x, y, z }).length) { const r = Math.hypot(x, z); let best = most; for (let i = 0; i + 1 < great.length; i++) { const [r0, y0] = great[i], [r1, y1] = great[i + 1]; if (Math.min(r0, r1) > r + most || Math.max(r0, r1) < r - most) continue; const k = Math.max(0, Math.min(1, ((r - r0) * (r1 - r0) + (y - y0) * (y1 - y0)) / ((r1 - r0) ** 2 + (y1 - y0) ** 2))); best = Math.min(best, Math.hypot(r - r0 - k * (r1 - r0), y - y0 - k * (y1 - y0))) } if (best < most) out.push({ distance: best, what: 'the wall of the great Bell' }) }
    return out
  }
  const from = new V(), way = new V()
  const crosses = (a: readonly number[], b: readonly number[]) => { way.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = way.length(); if (l < 1e-6) return null; const h = walls.bvh.raycastFirst(new THREE.Ray(from.set(a[0], a[1], a[2]), way.divideScalar(l)), THREE.DoubleSide, 0, l); return h ? `a wall or a floor of ${partOf(h.faceIndex!)}` : null }

  /** Everything the eye comes too near to on its way through these stops. An empty list: the way is free. */
  return function nearOn(stops: readonly FilmStop[], least = LEAST, step = 1 / 20): Near[] {
    const out: Near[] = [], open = new Map<string, Near & { last: number }>(), end = stops[stops.length - 1].t, rides = ridesOf(stops), form = gongForm()
    const say = (t: number, p: readonly number[], distance: number, what: string) => { const was = open.get(what), now = { t: +t.toFixed(2), p: p.map((v) => +v.toFixed(2)) as Near['p'], distance: +distance.toFixed(2), what }; if (was && t - was.last < 1) { was.last = t; if (now.distance < was.distance) Object.assign(was, now); return } const n = { ...now, last: t }; open.set(what, n); out.push(n) }
    const doors = storeyDoors(index.rooms); let was: number[] | null = null, opened = 0
    for (let k = 0; k * step <= end + 1e-9; k++) {
      const t = Math.min(end, k * step), next = cutAfter(stops, t - step), rests = !!next && t > next.from && t < next.to; if (rests) { was = null; continue }
      if (stops.some((s) => s.cut && s.t > t - step && s.t <= t)) { was = null; opened = t }
      const { p } = filmAt(stops, t), [x, y, z] = p; for (const h of things(x, y, z, least)) say(t, p, h.distance, h.what); if (was) { const w = crosses(was, p); if (w) say(t, p, 0, w) }
      const g = gongAt(stops, t, rides), r = Math.hypot(x, z)
      if (g) {
        const on = r > form.hole && r < form.edge ? Math.abs(y - g.y) : Infinity, table = Math.hypot(Math.max(0, r - form.table), Math.max(0, g.y - y, y - g.y - form.tableHigh)), rail = Math.abs(x) < form.gate / 2 && g.gate > 0.8 ? Infinity : Math.hypot(Math.max(0, form.walkTo - r, r - form.edge), Math.max(0, g.y - y, y - g.y - form.rim))
        for (const [d, what] of [[on, 'the plate of the gong'], [table, 'the table of the gong'], [rail, 'the rail of the gong']] as const) if (d < least) say(t, p, d, what)
      }
      /* the gates of the shaft are open only where the gong stands */
      for (const s of P.THE_GONG.stops) if (Math.abs(x) < form.gate / 2 + 0.3 && y > s.y && y < s.y + 2.7 && !(g ? g.at === s.id && g.gate > 0.8 : false)) { const d = Math.abs(r - 10.8); if (d < least) say(t, p, d, `the closed gate of the shaft in the ${s.id}: the gong does not stand there`) }
      /* the film opens every leaf before the eye comes; only right after a cut there may be no time for it */
      if (t - opened < TAKES) for (const d of doors) { const u = (x - d.x) * d.out[0] + (z - d.z) * d.out[1], v = Math.abs((x - d.x) * d.out[1] - (z - d.z) * d.out[0]); if (Math.abs(y - 1.62 - d.y) < 3 && Math.abs(u) < least && v < d.w / 2 + 0.3) say(t, p, Math.abs(u), `the leaves between ${d.a} and ${d.b}: only ${(t - opened).toFixed(1)} s after the cut they are not open yet`) }
      was = p
    }
    return out.map(({ t, p, distance, what }) => ({ t, p, distance, what })).sort((a, b) => a.t - b.t)
  }
}
