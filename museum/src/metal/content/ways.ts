import { flood, type Disc, type Ground, type Place } from '../world/layout'
import { groundY, MUSEUM, SLOTS, ZONES, type Slot } from '../world/plan'
import { placesOf } from '../world/twins'
import { bundledPieces } from './seed'
import { obstacles } from './fit'
import type { StonePiece } from './types'

/** Places that nobody can come near on foot in the building as it is made. A test reckons the whole building anew and compares. */
export const FAR: ReadonlySet<string> = new Set(['lip-12', 'lip-16', 'lip-20'])

type Placed = Pick<StonePiece, 'id' | 'slot' | 'model' | 'height' | 'turn' | 'own' | 'dims'>
export interface Shut { rooms: string[]; pieces: string[] }
type Floor = Pick<Ground, 'walkable' | 'groundY' | 'stairs'>
const STEP = 0.5, BODY = 0.3, REACH = 3, AT_STAIR = STEP * 1.5
const discsOf = (p: Placed, all: readonly Placed[]) => placesOf(p, all).flatMap((s) => obstacles(p, s))
const keyOf = (o: Disc) => [o.x, o.z, o.r, o.y0 ?? 0, o.y1 ?? 0].map((v) => Math.round(v * 1000)).join()
let made: Set<string> | undefined
const asMade = () => { if (!made) { const all = bundledPieces(); made = new Set(all.flatMap((p) => discsOf(p, all).map(keyOf))) } return made }

/** The floors of the museum, each place reckoned once: a step looks at the same place from four sides. */
function remembered(): Floor {
  const free = new Map<string, boolean>(), high = new Map<string, number>()
  return {
    stairs: MUSEUM.stairs,
    groundY: (x, z, y) => { const k = `${x},${z},${y}`; let v = high.get(k); if (v === undefined) high.set(k, (v = MUSEUM.groundY(x, z, y))); return v },
    walkable: (x, z, y, by = []) => {
      const k = `${x},${z},${y}`; let v = free.get(k); if (v === undefined) free.set(k, (v = MUSEUM.walkable(x, z, y)))
      const close = v ? by.filter((o) => Math.hypot(o.x - x, o.z - z) < o.r + BODY + 0.01) : []; return v && (!close.length || MUSEUM.walkable(x, z, y, close))
    },
  }
}
const nearTo = (l: readonly Place[], x: number, z: number, r: number, y: number) => l.some((p) => Math.abs(p.y - y) < 1.5 && Math.hypot(p.x - x, p.z - z) <= r)
const from = (): Place => { const { arrive: [x, z], floor } = ZONES[0]; return { x, y: groundY(x, z, floor), z } }

/** Every way in the whole building, from the first arrival. Slow: some seconds. */
export function everywhere(pieces: readonly Placed[], g: Floor = remembered()) {
  const { near } = flood(g, [from()], STEP, pieces.flatMap((p) => discsOf(p, pieces)))
  const seen = (p: Placed) => { const at = placesOf(p, pieces); return !at.length || at.some((s) => obstacles(p, s).some((o) => near(o.x, o.z, o.r + REACH, groundY(s.x, s.z, s.y)))) }
  return {
    shut: { rooms: ZONES.filter((z) => !near(z.arrive[0], z.arrive[1], 1, z.floor)).map((z) => z.name), pieces: pieces.filter((p) => !seen(p)).map((p) => p.id) },
    far: SLOTS.filter((s) => !near(s.x, s.z, s.r + REACH, groundY(s.x, s.z, s.y))).map((s) => s.id),
  }
}

/** What new obstacles take from the ways round them. null: from here it cannot be told, for they part two sides that may meet elsewhere. */
function around(g: Floor, add: readonly Disc[], others: readonly Disc[], y: number, half: number): { lost: Place[]; kept: Place[] } | null {
  const box = [Math.min(...add.map((o) => o.x - o.r)) - half, Math.max(...add.map((o) => o.x + o.r)) + half, Math.min(...add.map((o) => o.z - o.r)) - half, Math.max(...add.map((o) => o.z + o.r)) + half]
  const inside = (x: number, z: number, by = 0) => x >= box[0] + by && x <= box[1] - by && z >= box[2] + by && z <= box[3] - by
  const here: Floor = { stairs: [], groundY: g.groundY, walkable: (x, z, h, by) => inside(x, z) && g.walkable(x, z, h, by) }, old = others.filter((o) => inside(o.x, o.z, -o.r - 1)), all = [...old, ...add]
  const lost: Place[] = [], kept: Place[] = [], known: ReturnType<typeof flood>[] = []
  for (const o of add) for (let n = Math.ceil((o.r + 1.5) / STEP), i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const x = Math.round(o.x / STEP + i) * STEP, z = Math.round(o.z / STEP + j) * STEP; if (known.some((k) => k.near(x, z, 0, y))) continue
    const h = g.groundY(x, z, y); if (Math.abs(h - y) > 0.55 || !here.walkable(x, z, h, old)) continue
    const before = flood(here, [{ x, y: h, z }], STEP, old); if (!before.places.length) continue
    known.push(before)
    const parts: { near: ReturnType<typeof flood>['near']; places: Place[] }[] = []
    for (const p of before.places) { if (!g.walkable(p.x, p.z, p.y, add)) lost.push(p); else if (!parts.some((q) => q.near(p.x, p.z, 0, p.y))) parts.push(flood(here, [p], STEP, all)) }
    // a part that ends before the edge of what we look at is a corner that nobody comes to any more
    const open = parts.filter((q) => q.places.some((p) => !inside(p.x, p.z, STEP * 2)))
    if (open.length > 1 || (!open.length && parts.length > 1)) return null
    for (const q of parts) (q === (open[0] ?? parts[0]) ? kept : lost).push(...q.places)
  }
  for (const s of MUSEUM.stairs) for (const e of [s.path[0], s.path[s.path.length - 1]]) if (nearTo(lost, e.x, e.z, AT_STAIR, e.y) && !nearTo(kept, e.x, e.z, AT_STAIR, e.y)) return null
  return { lost, kept }
}

/** Rooms and works that visitors cannot come to because of what is no longer as the building was made. What stands as it was made is not reckoned. */
export function shutOff(pieces: readonly Placed[]): Shut {
  const built = asMade(), g = remembered(), all = pieces.map((p) => ({ p, at: placesOf(p, pieces).map((s) => ({ s, y: groundY(s.x, s.z, s.y), on: obstacles(p, s) })) })), isNew = (o: Disc) => !built.has(keyOf(o))
  const fresh = all.flatMap(({ p, at }) => at.filter((a) => a.on.some(isNew)).map((a) => ({ id: p.id, ...a }))), out: Shut = { rooms: [], pieces: [] }
  const there = all.flatMap(({ at }) => at.flatMap((a) => a.on)).filter((o) => !isNew(o)), whole = () => { const { rooms, pieces: l } = everywhere(pieces, g).shut; return { rooms, pieces: l.filter((id) => fresh.some((f) => f.id === id) || all.some(({ p, at }) => p.id === id && at.some((a) => !FAR.has(a.s.id)))) } }, known = (s: Slot) => !FAR.has(s.id)
  for (const f of fresh) {
    if (!known(f.s)) { out.pieces.push(f.id); there.push(...f.on); continue }
    const r = around(g, f.on, there, f.y, 8) ?? around(g, f.on, there, f.y, 20); there.push(...f.on)
    if (!r) return whole()
    for (const z of ZONES) if (nearTo(r.lost, z.arrive[0], z.arrive[1], 1, z.floor) && !nearTo(r.kept, z.arrive[0], z.arrive[1], 1, z.floor)) return whole()
    const can = (a: { y: number; on: Disc[] }) => a.on.some((o) => nearTo(r.kept, o.x, o.z, o.r + REACH, a.y)), could = (a: { y: number; on: Disc[] }) => a.on.some((o) => nearTo(r.lost, o.x, o.z, o.r + REACH, a.y))
    if (!can(f) || all.some(({ at }) => at.some((a) => known(a.s) && could(a) && !can(a)))) return whole()
  }
  return { rooms: out.rooms, pieces: [...new Set(out.pieces)] }
}
