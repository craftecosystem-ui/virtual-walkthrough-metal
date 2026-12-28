import drawn from './drawn.json'
import { zoneNamed, NAMES, type ZoneId } from './base'
import { Gong, GATE_WIDE, SILL, type Side } from './gong'
import { lay, NEAR, type Door, type Ground, type Layout, type Place, type Room, type Solid } from './layout'
import { azimuth, outline, polar, type Pt, type Shape } from './outline'
import { isTurn } from '../engine/keys/pose'
import { isCase, type Size3 } from './cases'
import { sightOf, type Wall } from './sight'

export { NAMES, zoneNamed, type Vec3, type ZoneId } from './base'
export { GATE_WIDE, type Side } from './gong'

interface DrawnRoom { id: string; name: string; level: string; y: number; h?: number; way?: boolean; ramp?: { from: string; to: string; side: string }; p: Pt[]; hole?: Pt[] }
interface DrawnStand { level: string; room: string; id: string; x: number; z: number; r: number; floor: number; sacred?: boolean; image?: boolean; herald?: boolean }
interface Drawn {
  eye: number; floors: Record<string, number>; order: string[]; post: { r: number; from: number; head: number }; shaft: { r: number; wall: number }; gong: { hole: number; table: number; walkFrom: number; walkTo: number; edge: number; tableHigh: number; rim: number; dock: number; gate: number }
  gate: { z: number; r: number }; chain: { from: number; to: number; wide: number }; start: { z: number; r: number }
  rooms: DrawnRoom[]; doors: { level: string; a: string; b: string; p: Pt; q: Pt; w: number }[]; links: [string, string][]
  legs: { from: string; to: string; side: string; wide: number; line: [number, number, number][] }[]; stairs: { side: string; wide: number; line: [number, number, number][] }[]; stands: DrawnStand[]; solids: { level: string; p: Pt[] }[]; profile: [number, number][]; roof: [number, number][]
  bells: { id: string; name: string; craft: string; az: number; centre: Pt; lip: number; high: number }[]
  orbits: { id: string; r: number; axis: 'north-south' | 'east-west'; low: number; high: number }[]; sphere: { y: number; wide: number; deep: number }; finished?: string[]
}
export const PLAN = drawn as unknown as Drawn
export const EYE = PLAN.eye
export const FLOORS = PLAN.floors, GONG = PLAN.gong, POST = PLAN.post, SHAFT = PLAN.shaft
/** Whether visitors may go out into the open air about the Bell. */
export const airDone = (plan: Pick<Drawn, 'finished'> = PLAN) => !!plan.finished?.includes('outside')
export const ringDone = (storey: string, plan: Pick<Drawn, 'rooms' | 'finished'> = PLAN) => !!plan.finished?.includes(storey) && plan.rooms.some((r) => r.id === `${storey}-hall-north` && r.level === storey)
const O: Pt = [0, 0], GROUND_LEVEL = 'mouth'

const legOf = (r: DrawnRoom) => (r.ramp ? PLAN.legs.find((l) => l.from === r.ramp!.from && l.side === r.ramp!.side) : PLAN.stairs.find((l) => r.id === `stair-${l.side}`))
const slope = (line: readonly [number, number, number][]) => {
  const a0 = line[0][0], turn = Math.sign(line[line.length - 1][0] - a0), span = Math.abs(line[line.length - 1][0] - a0), n = line.length - 1
  return (x: number, z: number) => { let a = ((((azimuth(O, [x, z]) - a0) * turn) % 360) + 360) % 360; if (a > span + (360 - span) / 2) a = 0; const u = (Math.min(a, span) / span) * n, i = Math.min(n - 1, Math.floor(u)); return line[i][1] + (line[i + 1][1] - line[i][1]) * (u - i) }
}
const along = (line: readonly [number, number, number][], t: number): Place => { const u = t * (line.length - 1), i = Math.min(line.length - 2, Math.floor(u)), f = u - i, m = (k: 0 | 1 | 2) => line[i][k] + (line[i + 1][k] - line[i][k]) * f, [x, z] = polar(O, m(2), m(0)); return { x, y: m(1), z } }

const between = (l: readonly [number, number][], v: number) => { if (v <= l[0][0]) return l[0][1]; const i = l.findIndex((q) => q[0] >= v); if (i < 0) return l[l.length - 1][1]; const [a, b] = [l[i - 1], l[i]]; return a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0]) }
export const lampRoof = (r: number) => between(PLAN.roof, r)
export const outsideOf = (y: number) => between(PLAN.profile, y)

export type Part = (id: string) => boolean
export const WHOLE: Part = () => true
/** The hull under the Lip, its two decks and its three bridges: they open together, when the plan names `hold` among what is finished. */
const inHold = (id: string) => id.startsWith('hold-')
const FIRST_LEVELS = new Set(['mouth', 'lamp', 'crown'])
/** What the museum opens. A ring comes with its name in the plan, `finished: ["fire"]`; the lowest one brings its two stairs with it, and the Lip comes with its own name. */
export const openOf = (plan: Pick<Drawn, 'rooms' | 'finished'>): Part => (id) => {
  const r = plan.rooms.find((q) => q.id === id); if (!r) return false
  if (inHold(id)) return !!plan.finished?.includes('hold')
  if (r.level === 'fire' || r.ramp?.from === 'fire') return ringDone('fire', plan)
  if (r.ramp) return true
  if (r.level === 'lip') return !!plan.finished?.includes('lip')
  if (ringDone(r.level, plan)) return true
  return FIRST_LEVELS.has(r.level) || /^[a-z]+-(north|south)$/.test(r.id)
}
export const FIRST: Part = openOf(PLAN)

const shapeOf = (r: DrawnRoom): Shape => ({ k: 'poly', p: r.p, ...(r.hole ? { holes: [r.hole] } : {}) })
export const stopsOf = (part: Part) => PLAN.order.filter((l) => l !== 'crown' && PLAN.links.some(([a, b]) => b === 'gong' && part(a) && PLAN.rooms.find((r) => r.id === a)!.level === l)).map((id) => ({ id, y: FLOORS[id] }))
export const gongOf = (part: Part) => { const stops = stopsOf(part); return new Gong(stops, GONG, Math.max(0, stops.findIndex((s) => s.id === GROUND_LEVEL)), GONG.dock) }

function joint(A: DrawnRoom, B: DrawnRoom): [Pt, Pt] {
  const a = outline(shapeOf(A)), b = outline(shapeOf(B)); let best: [Pt, Pt] | null = null, near = Infinity
  A.p.forEach((u, i) => { const v = A.p[(i + 1) % A.p.length], m: Pt = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], l = Math.hypot(v[0] - u[0], v[1] - u[1]), n: Pt = [(v[1] - u[1]) / l, (u[0] - v[0]) / l], s = a.holds(m[0] + n[0] * 0.3, m[1] + n[1] * 0.3) ? -1 : 1
    for (let d = -1.2; d <= 1.6; d += 0.2) { const q: Pt = [m[0] + n[0] * s * d, m[1] + n[1] * s * d]; if (Math.abs(d) < near && b.holds(...q, 0.5)) { near = Math.abs(d); best = [[q[0] - n[0] * s * 0.8, q[1] - n[1] * s * 0.8], q] } } })
  if (!best) throw new Error(`${A.id} and ${B.id} do not meet`)
  return best
}

/** The middle of a flight inside its own outline, from its very first point to its very last: its floor and its sides are built along it, and where it stopped short there was no side to walk against. */
function lineIn(at: (t: number) => Place, holds: (p: Place) => boolean, n = 60): Place[] {
  const own = [...Array(n + 1).keys()].filter((i) => holds(at(i / n))); if (!own.length) return []
  const end = (i: number, way: number) => { if (i + way < 0 || i + way > n) return []; let is = i / n, not = (i + way) / n; for (let k = 0; k < 12; k++) { const m = (is + not) / 2; if (holds(at(m))) is = m; else not = m } return Math.abs(is - i / n) > 1e-3 ? [at(is)] : [] }
  return [...end(own[0], -1), ...own.map((i) => at(i / n)), ...end(own[own.length - 1], 1)]
}

export function layoutOf(part: Part, gong: Gong): Layout<ZoneId> {
  const on = (id: string) => part(id), kept = PLAN.rooms.filter((r) => on(r.id)), level = (l: string) => (l === GROUND_LEVEL ? undefined : l)
  const rooms: Room<ZoneId>[] = kept.map((r) => {
    const base = { id: r.id, zone: zoneNamed(r.name), shape: shapeOf(r), level: level(r.level), h: r.h }
    const leg = legOf(r); if (!leg) return { ...base, y: r.y, ...(r.level === 'lamp' && !r.way ? { clear: (x: number, z: number) => lampRoof(Math.hypot(x, z)) } : {}) }
    const { line } = leg, out = outline(shapeOf(r)); return { ...base, y: slope(line), line: lineIn((t) => along(line, t), (p) => out.holds(p.x, p.z)) }
  })
  rooms.push({ id: 'gong', zone: 'gong', shape: { k: 'ring', c: O, r0: GONG.walkFrom, r1: GONG.walkTo }, y: () => gong.y, h: 4, level: 'gong', pad: 0.32 })
  const doors: Door[] = PLAN.doors.filter((d) => on(d.a) && on(d.b)).map((d) => ({ a: d.a, b: d.b, p: d.p, q: d.q, w: d.w, level: level(d.level) }))
  for (const [a, b] of PLAN.links) {
    if (!on(a)) continue; const A = PLAN.rooms.find((r) => r.id === a)!
    if (b === 'gong') {
      const sides: Side[] = A.id === 'round' ? ['north', 'south'] : [A.id.endsWith('north') ? 'north' : 'south']
      for (const s of sides) { const z = s === 'north' ? -1 : 1; doors.push({ a, b, p: [0, z * SILL.to], q: [0, z * SILL.from], w: GATE_WIDE - 0.5, y: [A.y, A.y], level: level(A.level), over: [0.5, 0.4], open: () => gong.isOpen(A.level), seen: false }) }
      continue
    }
    if (!on(b)) continue
    const leg = legOf(A), B = PLAN.rooms.find((r) => r.id === b)!
    if (!leg) { const [p, q] = joint(A, B); doors.push({ a, b, p, q, w: 2.2, y: [A.y, B.y], level: level(A.level), seen: false }); continue }
    const { line, wide } = leg, [t0, t1] = B.ramp ? [0.415, 0.445] : A.ramp ? [0.95, 0.98] : [0.975, 1], p = along(line, t0), q = along(line, t1), on1: Pt = A.ramp ? [q.x, q.z] : [q.x + (q.x - p.x) * 0.9, q.z + (q.z - p.z) * 0.9]
    doors.push({ a, b, p: [p.x, p.z], q: on1, w: wide - 0.2, y: [p.y, q.y], level: level(A.level), seen: false })
  }
  const solids: Solid[] = PLAN.solids.filter((s) => s.level === GROUND_LEVEL).map((s) => ({ shape: { k: 'poly', p: s.p }, gap: 0.25 }))
  return { rooms, doors, solids, state: () => gong.at + (gong.still ? 0 : 0.5) }
}

export const PART: Part = FIRST
export const THE_GONG = gongOf(PART)
export const LAYOUT = layoutOf(PART, THE_GONG)
/** The ways that lead out of the opened part of the plan: they have no door in it, and would end in the air. */
export const BEYOND: readonly Door[] = layoutOf(WHOLE, gongOf(WHOLE)).doors.filter((d) => d.a !== 'gong' && d.b !== 'gong' && PART(d.a) !== PART(d.b))
export const zoneOfRoom = (id: string): ZoneId | null => { const r = PLAN.rooms.find((q) => q.id === id); return r ? zoneNamed(r.name) : null }
export const MUSEUM: Ground<ZoneId> = lay(LAYOUT)
export const MEANT = MUSEUM.meant
export const { walkable, groundY, zoneAt, zoneUnder, parted } = MUSEUM
export const zoneIn = (x: number, y: number, z: number): ZoneId => zoneUnder(x, z, y)
/** The room one is in. Who walks is where the feet are, however low the eyes go: bent over a work in the Crown one is not yet in the hall below. A camera that flies, in the film or from a rig, is over the floor under it. */
const HALLS = PLAN.rooms.filter((r) => inHold(r.id) && !r.id.startsWith('hold-bridge')).map((r) => ({ id: r.id.slice(5), out: outline(shapeOf(r)) }))
/** The Hold is one place with one name; what stands in the part of it one has entered is told under the name. */
export const hallAt = (zone: ZoneId, x: number, z: number): string | null => (zone === 'hold' ? (HALLS.find((h) => h.out.holds(x, z))?.id ?? null) : null)
export const zoneOf = (eye: { x: number; y: number; z: number }, feet: { x: number; y: number; z: number } | null): ZoneId => (feet ? zoneIn(feet.x, feet.y + 0.2, feet.z) : zoneIn(eye.x, eye.y, eye.z))
const crowned = (x: number, y: number, z: number) => ['dancer', 'steps'].includes(zoneIn(x, y + 0.2, z))
/** Who is set down in the Crown or on the last steps finds the gong up there, as who walks up does: its place in that floor would be an open hole. */
export const raiseFor = (x: number, y: number, z: number, gong = THE_GONG) => { if (crowned(x, y, z) && !(gong.aloft && gong.still)) gong.lift() }
/** Who comes by a jump, under the dark cover, finds the gong with its gate open at the storey of that place, and no open shaft anywhere. Who stands on it already keeps it where it is. */
export const dockFor = (x: number, y: number, z: number, gong = THE_GONG) => {
  if (crowned(x, y, z)) return raiseFor(x, y, z, gong); const stop = gong.stops.reduce((b, s) => (s.y <= y + 0.9 && s.y > b.y ? s : b), gong.stops[0])
  if (!(gong.still && gong.isOpen(stop.id)) && !(gong.aboard({ x, y, z }) && (gong.still || Math.abs(stop.y - y) > 0.6))) gong.set(stop.id)
}
export const FLIGHTS: Place[][] = []

export interface Zone { id: ZoneId; name: string; line: string; arrive: [x: number, z: number, yaw: number]; floor: number }
const LINES: Partial<Record<ZoneId, string>> = {
  link: 'Where one arrives', chain: 'A bridge that hangs from its own links', cymbals: 'The gate, two discs apart', round: 'The floor about the gong', gong: 'It rises with those who stand on it', treasury: 'The way up through the west wall', drawers: 'The way up through the east wall', lamps: 'Lamps that hang and lamps that stand', images: 'Images, each in a niche', steps: 'The way draws in towards the crown', dancer: 'The hall under the crown of the bell', fire: 'Where metal is melted', ironworks: 'The great machines', hold: 'Great machines under a copper hull',
}
const bell = (id: string) => PLAN.bells.find((b) => b.id === id)
export const ARRIVE: Partial<Record<ZoneId, [string, [number, number, number]]>> = {
  link: ['start', [0, 150, 0]], chain: ['chain', [0, 136, 0]], cymbals: ['gate', [0, 63, 0]], round: ['round', [0, 19.6, 0]], gong: ['gong', [0, 7.4, 0]], treasury: ['mouth-south', [-0.6, 24.3, 270]], drawers: ['mouth-north', [0.6, -24.3, 90]],
  // into a round room one looks along it, with works before one and no wall close beside: measured on the plan, held by tests/unit/metal-arrive.test.ts
  table: ['house-east', [4.8, 15.6, 85]], house: ['house-west', [-4.8, 15.6, 275]], counter: ['market-east', [7.2, -10.8, 25]], scales: ['market-west', [-7.2, -10.8, 305]], blade: ['field-east', [18, 3.6, 345]], shield: ['field-west', [-18, 3.6, 150]],
  struck: ['voice-east', [18, -12.6, 165]], blown: ['voice-west', [-17.4, -12.6, 200]], necklace: ['body-east', [6.3, -15.3, 110]], mirror: ['body-west', [-16.2, -9, 40]], heavens: ['sky-east', [12.6, -8.1, 155]], hours: ['sky-west', [-13.5, 7.2, 145]],
  lamps: ['lamp-hall-south', [0, 20.4, 0]], images: ['lamp-west', [-14.4, -8.1, 55]], steps: ['lamp-south', [-0.6, 25.6, 270]], dancer: ['crown', [0, 8.6, 0]], fire: ['fire-hall-north', [0, -19.4, 180]], ironworks: ['fire-west', [-13.4, 0, 270]], hold: ['hold-engine', [0, -52, 0]],
  // on the ring of the Lip, which has no middle to stand in: before the eight bells, and before the counter of the Bazaar
  carillon: ['lip-east', [60.46, -12.3, 171]], bazaar: ['lip-west', [-61.3, 8, 345]],
}
const here = new Set(LAYOUT.rooms.map((r) => r.zone))
export const ZONES: Zone[] = (Object.keys(NAMES) as ZoneId[]).filter((z) => here.has(z)).map((id) => {
  const b = bell(id), meant = ARRIVE[id], fixed = meant && LAYOUT.rooms.some((r) => r.id === meant[0]) ? meant : undefined, first = LAYOUT.rooms.find((r) => r.zone === id)!, room = fixed ? LAYOUT.rooms.find((r) => r.id === fixed[0]) ?? first : first
  const at = fixed?.[1] ?? (b ? ([...polar(b.centre, 8.8, b.az + 180), b.az] as [number, number, number]) : ([...middleOf(room), 0] as [number, number, number]))
  return { id, name: NAMES[id], line: LINES[id] ?? (b ? b.craft[0].toUpperCase() + b.craft.slice(1) : ''), arrive: at, floor: id === 'gong' ? FLOORS[GROUND_LEVEL] : typeof room.y === 'function' ? room.y(at[0], at[1]) : room.y ?? 0 }
})
function middleOf(r: Room): Pt { if (r.line) { const p = r.line[r.line.length >> 1]; return [p.x, p.z] } const b = outline(r.shape).box; return [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2] }

export type Stand = 'plinth' | 'floor'
export interface Tilt { by: number; to: 'front' | 'back' | 'left' | 'right' }
/** An enlargement that a room holds behind or above a work: its file, its foot in metres, how it is turned, and how many times it is enlarged. */
export interface Large { file: string; at: Size3; turn: number; pose?: number[][]; shift?: number[]; scale: number }
/** The second work of an open stand, with its own place in metres and its own enlargement. */
export interface Second { work: string; at: Size3; turn: number; pose?: number[][]; shift?: number[]; large?: Large }
export interface Slot { id: string; room: string; zone: ZoneId; x: number; z: number; yaw: number; tilt?: Tilt; pose?: number[][]; shift?: number[]; case?: Size3; large?: Large; /** Two works lie here in the open: nothing is drawn round them. */ open?: boolean; second?: Second; stand: Stand; y: number; r: number; sacred?: boolean; image?: boolean; herald?: boolean; /** The room as it is built has no place for the work of this stand. */ bare?: boolean }
const PLINTH = 0.95
const roomBy = new Map(LAYOUT.rooms.map((r) => [r.id, r])), outs = new Map(LAYOUT.rooms.map((r) => [r.id, outline(r.shape)]))
const faces = (s: DrawnStand): number => {
  const b = bell(s.room); if (b) { const d = Math.hypot(s.x - b.centre[0], s.z - b.centre[1]), out = azimuth(b.centre, [s.x, s.z]); return d < 1 ? b.az + 180 : d < 6.8 ? out : out + 180 }
  const o = outs.get(s.room)!; let best = 0, most = -1
  for (let k = 0; k < 24; k++) { let d = 0; while (d < 6 && o.holds(...polar([s.x, s.z], d, k * 15), 0.4)) d += 0.25; const next = polar([s.x, s.z], 1.6, k * 15), room = d + 0.3 * Math.min(4, o.depth(...next)); if (room > most) { most = room; best = k * 15 } }
  return best
}
export const SLOTS: Slot[] = PLAN.stands.filter((s) => roomBy.has(s.room)).map((s) => ({ id: s.id, room: s.room, zone: roomBy.get(s.room)!.zone, x: s.x, z: s.z, yaw: ((faces(s) % 360) + 360) % 360, stand: 'plinth', y: s.floor + PLINTH, r: s.r, ...(s.sacred ? { sacred: true } : {}), ...(s.image ? { image: true } : {}), ...(s.herald ? { herald: true } : {}) }))
export const SLOT_BY_ID: Record<string, Slot> = Object.fromEntries(SLOTS.map((s) => [s.id, s]))
/** Every stand of the plan, also those in rooms that are not open yet. */
export const PLANNED: ReadonlySet<string> = new Set(PLAN.stands.map((s) => s.id))
/** The beds of the great machines. The machines belong to the room and not to the collection, so they stand in the way whether or not a work is named for the place. */
export const isBed = (s: DrawnStand) => s.room === 'fire-west' && s.r > 1.5
export const bedsOf = (part: Part) => PLAN.stands.filter((s) => isBed(s) && part(s.room)).map((s) => ({ room: s.room, x: s.x, z: s.z, r: s.r, y0: s.floor - 0.2, y1: s.floor + 3 }))
const FOOT: Record<string, number> = Object.fromEntries(PLAN.stands.map((s) => [s.id, s.floor]))
export function raise(id: string, top: number, at?: [number, number], turn?: number, tilt?: Tilt, hold?: { pose?: number[][]; shift?: number[]; case?: number[]; open?: boolean; second?: Second; large?: Large }) { const s = SLOT_BY_ID[id]; if (!s || !(top >= 0 && top < 6)) return; s.y = FOOT[id] + top; if (at) { s.x = at[0]; s.z = at[1] } if (turn !== undefined) s.yaw = (((180 - turn) % 360) + 360) % 360; if (tilt && tilt.by > 0 && tilt.by <= 90 && ['front', 'back', 'left', 'right'].includes(tilt.to)) s.tilt = { by: tilt.by, to: tilt.to }; else delete s.tilt; if (hold?.pose && isTurn(hold.pose)) s.pose = hold.pose; else delete s.pose; if (hold?.shift?.length === 3 && hold.shift.every((v) => Math.abs(v) < 6)) s.shift = hold.shift; else delete s.shift; if (hold?.case && isCase(hold.case) && !hold.open) s.case = hold.case; else delete s.case; const two = (hold?.open || !hold?.case) && hold?.second?.at?.length === 3 && hold.second.at.every(Number.isFinite) && (!hold.second.pose || isTurn(hold.second.pose)) ? hold.second : undefined; if (two) s.second = two; else delete s.second; if (hold?.open || two) s.open = true; else delete s.open; if (hold?.large && hold.large.scale > 1 && (!hold.large.pose || isTurn(hold.large.pose))) s.large = hold.large; else delete s.large }

/** The place of a work: that of its stand, or its own where it is the second work there. */
export function slotOf(p: { id: string; slot: string }): Slot | undefined {
  const s = SLOT_BY_ID[p.slot], two = s?.second; if (!two || two.work !== p.id) return s
  return { ...s, x: two.at[0], y: two.at[1], z: two.at[2], yaw: (((180 - two.turn) % 360) + 360) % 360, pose: two.pose, shift: two.shift, tilt: undefined, large: two.large, second: undefined }
}

export interface Station { id: string; kind: 'making' | 'game' | 'market'; zone: ZoneId; x: number; z: number; y: number; yaw: number; r: number; name: string; line: string; /** Its game is not joined yet: nobody sees it. */ waits?: true }
/** Every place to play that is built, whether its room is open or not. */
export const EVERY_STATION: Station[] = [
  // the anvil of the smithy in the Fire (outbox/9/scenes/rooms/fire/places.py, strike)
  { id: 'game-strike', kind: 'game', zone: 'fire', x: 6.36, z: -17.48, y: -9, yaw: 200, r: 0.55, name: 'Strike', line: 'Make an iron hook at the anvil and hang a lantern on it.' },
  // the other seven places of work, each at the bench that is built for it (outbox/9/scenes/rooms/fire/layout.py, STANDS). A game is joined by its line in games/Panel.tsx and by taking `waits` away here
  { id: 'game-pour', kind: 'game', zone: 'fire', x: 13.85, z: 0, y: -9, yaw: 90, r: 1.5, name: 'Pour', line: 'Melt the metal and fill a mould.' },
  { id: 'game-raise', kind: 'game', zone: 'fire', x: 15.65, z: -10.19, y: -9, yaw: 240, r: 0.7, name: 'Raise', line: 'Hammer a flat sheet into a vessel.' },
  { id: 'game-chase', kind: 'game', zone: 'fire', x: 17.91, z: -3.26, y: -9, yaw: 260, r: 0.9, name: 'Chase', line: 'Bring a pattern out of a sheet, from both sides.' },
  { id: 'game-thread', kind: 'game', zone: 'fire', x: 18.33, z: 3.18, y: -9, yaw: 280, r: 0.75, name: 'Lay the thread', line: 'Lay threads of wax on a core of clay.' },
  { id: 'game-inlay', kind: 'game', zone: 'fire', x: 15.9, z: 8.95, y: -9, yaw: 300, r: 0.85, name: 'Let in the silver', line: 'Set silver into dark metal.' },
  { id: 'game-wire', kind: 'game', zone: 'fire', x: 12.07, z: 14.15, y: -9, yaw: 320, r: 0.75, name: 'Draw the wire', line: 'Pull a rod through smaller and smaller holes until it is a wire.' },
  { id: 'game-coin', kind: 'game', zone: 'fire', x: 6.53, z: 17.36, y: -9, yaw: 340, r: 0.8, name: 'Strike the coin', line: 'Strike a blank between two dies.' },
  // the middle one of the nine stalls, between the works of the walk (outbox/9/scenes/rooms/lip/settle.py, STALLS): one stands before its counter, on the side of the bell
  { id: 'market', kind: 'market', zone: 'bazaar', x: -63.4, z: 0, y: 15.4, yaw: 90, r: 0.9, name: 'The Bazaar', line: 'Browse, and ask the workshop' },
]
/** Whether the floor a station stands on is there: a zone may be open by its stairs alone, as the Bazaar is while the Lip is not. */
export const stationIn = (s: Station, part: Part) => PLAN.rooms.some((r) => !r.ramp && part(r.id) && r.name === NAMES[s.zone] && Math.abs(r.y - s.y) < 0.5 && outline(shapeOf(r)).holds(s.x, s.z))
/** Those whose room is part of the museum now. One opens with its room. */
export const STATIONS: Station[] = EVERY_STATION.filter((s) => !s.waits && stationIn(s, PART))
export const STATION_BY_ID: Record<string, Station> = Object.fromEntries(STATIONS.map((s) => [s.id, s]))
export const STATION_TOP = { making: 0.35, game: 1, market: 1.06 }

export interface Pool { id: string; y: number; bed: number; x: number; z: number; half: number; inside: (x: number, z: number) => boolean; shape: Shape }
export const POOLS: Pool[] = []
export const poolAt = (x: number, z: number, y: number): Pool | null => { for (const p of POOLS) if (p.inside(x, z)) return MUSEUM.between(x, z, p.y, y) ? null : p; return null }
export const COUNTRY = { x: 170, z0: -170, z1: 170 }

const near = new Map<ZoneId, Set<ZoneId>>(ZONES.map((z) => [z.id, new Set([z.id])]))
for (const d of LAYOUT.doors) { const a = roomBy.get(d.a)!.zone, b = roomBy.get(d.b)!.zone; near.get(a)!.add(b); near.get(b)!.add(a) }
export const SEES: Record<ZoneId, ZoneId[]> = Object.fromEntries((Object.keys(NAMES) as ZoneId[]).map((z) => { const one = near.get(z); if (!one) return [z, []]; const two = new Set(one); for (const q of one) for (const k of near.get(q)!) two.add(k); return [z, [...two]] })) as Record<ZoneId, ZoneId[]>
export { NEAR }
export const isAir = (r: Room<ZoneId>) => r.h === undefined || r.zone === 'bazaar' || PLAN.bells.some((b) => b.id === r.id)
/** The wall of the great bell stands between its lip and the hall under it, and nobody looks through its amber glass: only close to the four doors of its bridges one sees the bells inside. */
const LIP = /^lip-/, OPEN_AIR = /^(lip|span|stair|landing)-|^(causeway|gate|chain|start)$/
export const LIP_WALL: Wall = { of: (id) => LIP.test(id), hides: (id) => !OPEN_AIR.test(id), from: 14 }
export const SIGHT = sightOf<ZoneId>(MUSEUM, isAir, { r: SHAFT.r, out: SHAFT.r + SHAFT.wall, top: PLAN.floors.crown, leaf: 1, opening: 2.6, gong: THE_GONG }, LIP_WALL)
/** The bridges of the Field and the Voice have open windows north and south, and the doors of their halls stand in one line with them. */
SIGHT.out(['field', 'voice'].flatMap((id) => ['hall-north', 'hall-south', 'east', 'west'].map((part) => `${id}-${part}`)), ['causeway'], (x, z) => Math.abs(x) < 6.5 && Math.abs(z) > 11)
