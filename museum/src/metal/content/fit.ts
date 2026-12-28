import { flood, type Disc } from '../world/layout'
import { outline, roomLeft } from '../world/outline'
import { groundY, LAYOUT, MUSEUM, PLANNED, SLOTS, SLOT_BY_ID, ZONES, type Slot } from '../world/plan'
import { rounds, standOf, WIDEST, type Foot } from '../world/stand'
import { placesOf } from '../world/twins'
import { faultsIn, MOST, roomOver, type Held, type Size3 } from '../world/cases'
import { besideAt } from '../world/beside'
import casesJson from './cases.json'
import dimsJson from './dims.json'
import type { Dims, Problem, StonePiece } from './types'

const BUNDLED = dimsJson as Record<string, Dims>
type Sized = Pick<StonePiece, 'model' | 'height' | 'turn'> & { dims?: Dims }

export const dimsOf = (p: Pick<StonePiece, 'model'> & { dims?: Dims }): Dims | null =>
  p.model.startsWith('/pieces/') ? (BUNDLED[p.model.slice(8).replace(/\.glb$/, '')] ?? null) : (p.dims ?? null)

export interface Footprint { ex: number; ez: number; r: number; w: number; d: number; a: number }
export function footprint(p: Sized, s: Slot): Footprint | null {
  const d = dimsOf(p)
  if (!d) return null
  const k = p.height / d.h, a = ((s.yaw + (p.turn ?? 0)) * Math.PI) / 180, c = Math.abs(Math.cos(a)), n = Math.abs(Math.sin(a)), w = (d.w * k) / 2, z = (d.d * k) / 2
  return { ex: c * w + n * z, ez: n * w + c * z, r: Math.min(WIDEST, Math.max(w, z)), w, d: z, a }
}
export function footOf(p: Sized): Foot | null {
  const l = dimsOf(p)?.foot; if (!l?.length || p.model.endsWith('.glb')) return null
  const a = ((p.turn ?? 0) * Math.PI) / 180, c = Math.cos(a) * p.height, n = Math.sin(a) * p.height, X = l.map(([x, z]) => x * c - z * n), Z = l.map(([x, z]) => x * n + z * c), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z)
  return [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2]
}
export const standUnder = (p: Sized, s: Slot) => standOf(s, footprint(p, s)?.r ?? s.r, footOf(p))
export const obstacles = (p: Sized, s: Slot): Disc[] => rounds(s, standUnder(p, s)).map((o) => ({ ...o, y0: s.y - 1.2, y1: s.y + p.height }))

export function standing(pieces: readonly (Sized & { id: string; slot: string })[]): (Disc & { y0: number; y1: number })[] {
  const used = pieces.flatMap((p) => placesOf(p, pieces).map((s) => ({ s, on: obstacles(p, s), top: s.y + p.height }))), taken = new Set(used.map((u) => u.s.id)), foot = (s: Slot) => groundY(s.x, s.z, s.y) - 0.2
  return [...used.flatMap((u) => u.on.map(({ x, z, r }) => ({ x, z, r, y0: foot(u.s), y1: u.top }))), ...SLOTS.filter((s) => !taken.has(s.id)).map((s) => ({ x: s.x, z: s.z, r: s.r * 1.15, y0: foot(s), y1: s.y + 2 }))]
}

const ROOMS = LAYOUT.rooms.map((room) => ({ ...room, out: outline(room.shape) }))
const roomOf = (s: Slot) => ROOMS.find((r) => r.zone === s.zone && r.out.holds(s.x, s.z)) ?? ROOMS.find((r) => r.zone === s.zone)!
export function ceilingAt(s: Slot): number { const r = roomOf(s); return (typeof r.y === 'number' ? r.y : 0) + (r.clear?.(s.x, s.z) ?? r.h ?? Infinity) }

export function wallRoom(s: Slot, f: Footprint): number {
  const { out } = roomOf(s); if (Math.abs(Math.sin(2 * f.a)) < 0.01) return roomLeft(out, s.x, s.z, f.ex, f.ez)
  const c = Math.cos(f.a), n = Math.sin(f.a); let left = Infinity
  for (let i = -4; i <= 4; i++) for (const k of [-1, 1]) for (const [u, v] of [[(i / 4) * f.w, k * f.d], [k * f.w, (i / 4) * f.d]]) left = Math.min(left, out.depth(s.x + c * u - n * v, s.z + n * u + c * v))
  return left
}
const boxGap = (a: Slot, f: Footprint, x: number, z: number, hx: number, hz: number) => Math.max(Math.abs(a.x - x) - f.ex - hx, Math.abs(a.z - z) - f.ez - hz)

const m = (v: number) => `${v.toFixed(2)} m`
type Placed = Pick<StonePiece, 'id' | 'title' | 'slot' | 'model' | 'height' | 'turn' | 'own' | 'dims'>

type Case = Held & { case: Size3; /** Two works lie here in the open, each at a place that the room tells: no panes to keep inside. */ open?: boolean }
const CASES: Record<string, Case> = Object.assign({}, ...Object.values(casesJson as unknown as Record<string, Record<string, Case>>))
const open = (slot: string) => !!(SLOT_BY_ID[slot]?.open ?? CASES[slot]?.open)
const caseOf = (slot: string) => { const s = SLOT_BY_ID[slot]; return s?.case ? { case: s.case, pose: s.pose, shift: s.shift } : CASES[slot] && !open(slot) ? CASES[slot] : null }
const frameOf = (slot: string) => { const c = caseOf(slot), s = SLOT_BY_ID[slot], free = c || !s ? null : roomOver({}, besideAt(slot).enlarged); return c ?? (free && { case: free, pose: s.pose, shift: s.shift }) }
/** Whether one more work may stand here: one to a stand, two on an open stand for two, and up to five where the stand has a case. */
export const hasPlace = (slot: string, others: readonly { slot: string }[]) => others.filter((o) => o.slot === slot).length < (caseOf(slot) ? MOST : open(slot) ? 2 : 1)
function inCase(p: Placed, others: readonly Placed[]): string[] {
  const c = frameOf(p.slot); if (!c) return []
  const here = (others.some((o) => o.id === p.id) ? others.map((o) => (o.id === p.id ? p : o)) : [...others, p]).filter((o) => o.slot === p.slot)
  const all = here.flatMap((o) => { const d = dimsOf(o), k = d ? o.height / d.h : 0; return d ? [{ id: o.id, title: o.title, turn: o.turn, own: o.own, size: [d.w * k, d.h * k, d.d * k] as Size3, points: d.points?.map((q) => q.map((v) => v * k)) }] : [] })
  return [...new Set(faultsIn(c, all, besideAt(p.slot)).filter((f) => f.id === p.id).map((f) => f.text))]
}

export function checkFit(p: Placed, others: readonly Placed[]): Problem[] {
  const out: Problem[] = [], add = (level: Problem['level'], field: string, message: string) => out.push({ level, on: p.id, field, message }), s = SLOT_BY_ID[p.slot]
  if (!s) { if (!PLANNED.has(p.slot)) add('block', 'slot', p.slot ? `“${p.slot}” is not a place in this building.` : 'Choose where it stands.'); return out }
  if (!caseOf(p.slot) && !(open(p.slot) && others.filter((o) => o.id !== p.id && o.slot === p.slot).length < 2)) for (const o of others) if (o.id !== p.id && o.slot === p.slot) add('block', 'slot', `“${o.title}” already stands here.`)
  for (const text of inCase(p, others)) add('block', 'slot', `In the case: ${text}.`)
  const top = ceilingAt(s) - s.y - p.height
  if (top < 0.05) add('block', 'height', `Too tall here: the ceiling leaves ${m(Math.max(0, ceilingAt(s) - s.y - 0.05))}.`)
  else if (top < 0.35) add('warn', 'height', `Only ${m(top)} left above it.`)
  const f = footprint(p, s)
  if (!f) { add('block', 'model', 'The size of this model is unknown. Upload it again.'); return out }
  const wall = wallRoom(s, f)
  if (wall < -0.12) add('block', 'height', `It goes ${m(-wall)} into the wall. Make it smaller, turn it, or choose another place.`)
  const foot = footOf(p), st = standUnder(p, s), over = foot ? Math.max(Math.abs(foot[0]) + foot[2] - st.along, Math.abs(foot[1]) + foot[3] - st.across) : f.r > s.r * 1.9 ? f.r - st.along : 0
  if (over > 0.02) add('warn', 'height', `Wider than its stand can be, so its edges hang ${m(over)} in the air.`)
  for (const o of others) {
    const t = SLOT_BY_ID[o.slot], g = t && o.id !== p.id && o.slot !== p.slot && t.zone === s.zone ? footprint(o, t) : null
    if (g && boxGap(s, f, t.x, t.z, g.ex, g.ez) < 0.05) add('block', 'height', `It touches “${o.title}”.`)
  }
  return out
}

export const freeSlots = (pieces: readonly Pick<StonePiece, 'slot'>[]) => { const used = new Set(pieces.map((p) => p.slot)); return [...SLOTS.filter((s) => !used.has(s.id)), ...SLOTS.filter((s) => used.has(s.id) && hasPlace(s.id, pieces))] }

export function unreachable(pieces: readonly Placed[], also: Disc[] = []): { rooms: string[]; pieces: string[] } {
  const near = walkFrom([...also, ...pieces.flatMap((p) => (SLOT_BY_ID[p.slot] ? obstacles(p, SLOT_BY_ID[p.slot]) : []))])
  empty ??= walkFrom([])
  const shut = (x: number, z: number, y: number) => empty!(x, z, 1, y) && !near(x, z, 1, y)
  return {
    rooms: ZONES.filter((z) => shut(z.arrive[0], z.arrive[1], z.floor)).map((z) => z.name),
    pieces: pieces.filter((p) => { const s = SLOT_BY_ID[p.slot]; return s && !obstacles(p, s).some((o) => near(o.x, o.z, o.r + 3, groundY(s.x, s.z, s.y))) }).map((p) => p.id),
  }
}

type Near = (x: number, z: number, r: number, y: number) => boolean
let empty: Near | undefined
const walkFrom = (obs: Disc[]): Near => { const { arrive: [x, z], floor } = ZONES[0]; return flood(MUSEUM, [{ x, y: groundY(x, z, floor), z }], 0.5, obs).near }
