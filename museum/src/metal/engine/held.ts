import { Barred, BRINK, type Bar } from '../world/barred'
import { outline } from '../world/outline'
import { LAYOUT, PLAN, zoneIn } from '../world/plan'
import { GAP, LONG } from './dusk'
import { renew } from './moment'
import { ends, type End } from './shut'
import { Patience } from './without'

interface Spot { x: number; y: number; z: number }
interface Gate extends Bar { to: string; /** The zone one is in behind it. */ zone: string; /** It stops whoever comes from the near side and nobody who comes from behind it. */ inward?: boolean; /** Where the way really ends, and in which room: there its closed leaves stand. */ way?: End }
const STEP = 0.05, /** So far behind the end of the crossing the bar of its door to the hall stands, 1.1 m before the closed leaves, metres. */ SHORT = 0.4, /** So far before the outline of the bell, where its closed door stands, the bar begins: the feet stop 1.2 m before the door, so that it is seen as a door, metres. */ BEFORE = 0.6, /** The landing before the north door is short, and the flight begins beside it. */ NARROW = 0.3, /** So far from the middle of a gate one still leans against it. */ NEAR = 3, /** Who was stopped so short a time ago is still being stopped, ms. */ JUST = 500, /** Whoever comes so near to a closed door is about to go through it, metres. */ BEFORE_IT = 4, /** Behind a door of the Hold lie several rooms: they are asked for from the landing on, metres. */ BEFORE_HOLD = 8, /** From farther off no leap ends behind a door of the Hold. */ LEAP = 12
const BELLS = new Map(LAYOUT.rooms.filter((r) => PLAN.bells.some((b) => b.id === r.id)).map((r) => [r.id as string, outline(r.shape)]))
/** Where the feet stop on the ways to the bells: a little before the closed door, and in any case before the place at which the visitor would count as being in the bell, and so would stand in the dark while it is not here. */
export function gatesOf(doors: readonly { a: string; b: string; p: readonly number[]; q: readonly number[]; w: number }[], bells: readonly string[], zone: (x: number, y: number, z: number) => string = zoneIn, holds = (id: string, x: number, z: number) => !!BELLS.get(id)?.holds(x, z)): Gate[] {
  return doors.flatMap((d) => {
    const to = bells.find((id) => id === d.a || id === d.b); if (!to || (bells.includes(d.a) && bells.includes(d.b))) return []
    const [s, e] = to === d.b ? [d.p, d.q] : [d.q, d.p], l = Math.hypot(e[0] - s[0], e[1] - s[1]), out: [number, number] = [(e[0] - s[0]) / l, (e[1] - s[1]) / l], wide = d.w
    const within = (k: number) => [-0.5, -0.25, 0, 0.25, 0.5].some((m) => zone(s[0] + out[0] * k - out[1] * m * wide, 0.2, s[1] + out[1] * k + out[0] * m * wide) === to)
    let door = 0; while (door < l && !holds(to, s[0] + out[0] * door, s[1] + out[1] * door)) door += STEP
    let k = 0; while (k < door - BEFORE && !within(k)) k += STEP
    return [{ at: [s[0] + out[0] * k, s[1] + out[1] * k] as const, out, wide, floor: 0, pit: true, to, zone: to }]
  })
}
/** Whether a leap goes from the near side of a gate through it. */
const passes = (g: Gate, a: Spot, b: Spot) => { const k = (p: Spot) => (p.x - g.at[0]) * g.out[0] + (p.z - g.at[1]) * g.out[1], s = (p: Spot) => (p.z - g.at[1]) * g.out[0] - (p.x - g.at[0]) * g.out[1], u = k(a), v = k(b); return u < 0.3 && v >= 0.3 && Math.abs(s(a) + ((s(b) - s(a)) * (0.3 - u)) / (v - u)) < g.wide / 2 + 0.5 }
const SHAPES = new Map(LAYOUT.rooms.map((r) => [r.id as string, outline(r.shape)]))
/** The three ways from the crossings onto the bridges of the Hold. Their closed door hangs in the frame at the end of the crossing, and a quarter of a metre behind it the Hold begins: whoever went through while the bridge was not here stood over the open sky and then in the dark. So the feet stop before these doors too. */
export function holdGates(doors: Parameters<typeof gatesOf>[0]): Gate[] {
  return doors.flatMap((d) => {
    const to = [d.a, d.b].find((id) => id.startsWith('hold-bridge')), from = [d.a, d.b].find((id) => id.startsWith('cross-')); if (!to || !from) return []
    return ends([{ ...d, p: [d.p[0], d.p[1]], q: [d.q[0], d.q[1]] }], new Set([from]), () => false, (id, x, z) => !!SHAPES.get(id)?.holds(x, z)).map(({ at, out, wide }) => ({ at: [at[0] - out[0] * BEFORE, at[1] - out[1] * BEFORE] as const, out, wide, floor: 0, pit: true, to, zone: 'hold' }))
  })
}
/** The north door of the hall below. Through it one sees the bridge to the Hold with its end, so it stays closed until the crossing, the open air and the hull of the Hold are here, and nobody walks through the closed leaves. Who comes in from the crossing is not stopped. */
export const NORTH = 'cross-0'
export function northGate(doors: Parameters<typeof gatesOf>[0]): Gate[] {
  return doors.flatMap((d) => (d.a === 'mouth-north' && d.b === NORTH) || (d.b === 'mouth-north' && d.a === NORTH) ? ends([{ ...d, p: [d.p[0], d.p[1]], q: [d.q[0], d.q[1]] }], new Set(['mouth-north']), () => false, (id, x, z) => !!SHAPES.get(id)?.holds(x, z)).map(({ at, out, wide }) => ({ at: [at[0] - out[0] * NARROW, at[1] - out[1] * NARROW] as const, out, wide, floor: 0, pit: true, to: NORTH, zone: NORTH, inward: true })) : [])
}
/** The gates of the halls round the shaft. Behind each stands one storey of it; while neither that nor its light form was here one looked through the open gate at black walls and past them into the sky. So the gate stays closed until then, however long it takes: nobody is let into the open air by waiting, and the stairs are free meanwhile. */
export const STOREY = /^shaft-/
export function storeyGates(doors: readonly { a: string; b: string; p: readonly number[]; q: readonly number[]; w: number; y?: readonly number[]; level?: string }[], open = false): Gate[] {
  return doors.flatMap((d) => {
    const from = [d.a, d.b].find((id) => /-hall-(?:north|south)$/.test(id)); if (!from || !(d.a === 'gong' || d.b === 'gong') || !d.level || (d.level === 'fire' && !open) /* the way onto the gong is a gap in a railing there, and a door in it stood free in the hall */) return []; const to = `shaft-${d.level}`, floor = d.y ? Math.min(...d.y) : 0
    return ends([{ ...d, p: [d.p[0], d.p[1]], q: [d.q[0], d.q[1]] }], new Set([from]), () => false, (id, x, z) => !!SHAPES.get(id)?.holds(x, z)).map((e) => ({ at: [e.at[0] - e.out[0] * NARROW, e.at[1] - e.out[1] * NARROW] as const, out: e.out, wide: e.wide, floor, pit: true, to, zone: 'gong', inward: true, way: { ...e, to } }))
  })
}
/** The same gates from the side of the gong. While the hall of a storey was not here one saw its closed leaves from the sill, but the feet went through them, and a step behind them the picture was black. So they stop on the sill, in the light of the shaft, and the gong is free behind them. Whoever is past the middle of the bar goes on, and is never held between the leaves. */
export const HALL = /-hall-(?:north|south)$/
/** So far before the end of the hall the bar stands, seen from the hall, metres: the sill counts as the hall from 0.85 on, and there the picture grows dark. */
const SILL = 0.71
export const hallGates = (doors: Parameters<typeof storeyGates>[0]): Gate[] => storeyGates(doors, true /* at the Fire too: there is no door there, but the feet stay on the gong all the same */).map(({ way, floor, wide }) => ({ at: [way!.at[0] + way!.out[0] * SILL, way!.at[1] + way!.out[1] * SILL] as const, out: [-way!.out[0], -way!.out[1]] as const, wide, floor, pit: true, to: way!.from, zone: 'sill', inward: true }))
/** The two halls that lie open towards the gong, the Round and the Fire, have no door there that could stay closed. Without the storeys one sees from the gong the picture stopped on the first step onto it, for 6 to 7 s. So the feet are held before that step until these are here; the eye is free, one can go back, and nothing closes. */
export const OPEN_SILL = /^sill /
export function sillGates(doors: Parameters<typeof storeyGates>[0]): Gate[] {
  return doors.flatMap((d) => {
    const from = [d.a, d.b].find((id) => id === 'round' || /^fire-hall-/.test(id)); if (!from || !(d.a === 'gong' || d.b === 'gong')) return []; const floor = d.y ? Math.min(...d.y) : 0
    return ends([{ ...d, p: [d.p[0], d.p[1]], q: [d.q[0], d.q[1]] }], new Set([from]), () => false, (id, x, z) => !!SHAPES.get(id)?.holds(x, z)).map((e) => ({ at: [e.at[0] - e.out[0] * NARROW, e.at[1] - e.out[1] * NARROW] as const, out: e.out, wide: e.wide, floor, pit: true, to: `sill ${from === 'round' ? 'mouth' : 'fire'}`, zone: 'gong', inward: true }))
  })
}
/** The doors from the small rooms by the stairs into the halls, on every storey, and the south one to the ways between the bells. Their leaves were closed, but the feet went through them: the picture grew dark, and when that ended one stood over the open sky. So the feet stop before them until what lies behind is here, however long it takes; the stairs are free meanwhile, and who comes out of the hall is not stopped. */
const FACING = 0.5, LANDING = ' ahead' /* at the end, so that it is never taken for the gate of the same hall on the gong's side */, SMALL = /^(?!cross-)[a-z]+-(?:north|south)$/
export function landingGates(doors: Parameters<typeof storeyGates>[0], floorOf = (id: string, x: number, z: number) => { const y = LAYOUT.rooms.find((r) => r.id === id)?.y ?? 0; return typeof y === 'function' ? y(x, z) : y }): Gate[] {
  return doors.flatMap((d) => {
    const from = [d.a, d.b].find((id) => SMALL.test(id) && !/^(?:span|crown)-/.test(id)), to = from && (from === d.a ? d.b : d.a); if (!from || !to || !(HALL.test(to) || to === 'round' || (to.startsWith('cross-') && to !== NORTH))) return []
    return ends([{ ...d, p: [d.p[0], d.p[1]], q: [d.q[0], d.q[1]] }], new Set([from]), () => false, (id, x, z) => !!SHAPES.get(id)?.holds(x, z)).map(({ at, out, wide }) => ({ at: [at[0] - out[0] * NARROW, at[1] - out[1] * NARROW] as const, out, wide, floor: floorOf(from, ...at), pit: true, to: to + LANDING, zone: 'landing', inward: true }))
  })
}
/** The two doors from the crossings into the small rooms before the hall below. Their leaves were closed, but the feet went through them, and behind them the picture was black until the hall was here. So they stop in the last piece of the bridge; who comes out is not stopped. */
export const PORCH = /^mouth-(?:north|south)$/
export function porchGates(doors: Parameters<typeof gatesOf>[0]): Gate[] {
  return doors.flatMap((d) => {
    const to = [d.a, d.b].find((id) => PORCH.test(id)), from = [d.a, d.b].find((id) => id.startsWith('cross-')); if (!to || !from) return []
    const [s, e] = from === d.a ? [d.p, d.q] : [d.q, d.p], l = Math.hypot(e[0] - s[0], e[1] - s[1]), out = [(e[0] - s[0]) / l, (e[1] - s[1]) / l] as const
    return [{ at: [s[0] + out[0] * SHORT, s[1] + out[1] * SHORT] as const, out, wide: d.w, floor: 0, pit: true, to, zone: 'landing', inward: true }]
  })
}
/** The two ways out of a small bell. Whoever is set down in it by a link or a jump finds its mouth closed from within until the bells and the great Bell outside are here (`House.mouth`): the feet stop before the doors, and whoever comes in from the bridge is not stopped. */
export const OUTWARD = / out$/
export function mouthGates(doors: Parameters<typeof gatesOf>[0]): Gate[] {
  return doors.flatMap((d) => {
    const to = [d.a, d.b].find((id) => BELLS.has(id)); if (!to || (BELLS.has(d.a) && BELLS.has(d.b))) return []
    const [s, e] = to === d.b ? [d.p, d.q] : [d.q, d.p], l = Math.hypot(e[0] - s[0], e[1] - s[1]), u = [(e[0] - s[0]) / l, (e[1] - s[1]) / l], out = BELLS.get(to)!; let k = 0; while (k < l + 4 && !out.holds(s[0] + u[0] * k, s[1] + u[1] * k)) k += STEP
    k += GAP.back + NARROW; return [{ at: [s[0] + u[0] * k, s[1] + u[1] * k] as const, out: [-u[0], -u[1]] as const, wide: Math.max(d.w, 2 * GAP.half), floor: 0, pit: true, to: `${to} out${LANDING}`, zone: 'landing', inward: true }]
  })
}
/** The room behind such a door; any other name stays as it is. */
/** The same doors the other way: out of a hall into the small room by the stairs. Once nobody was held there, and the first step out was dark for the stairs and for bells far below. */
export const outwardGates = (doors: Parameters<typeof storeyGates>[0]): Gate[] => doors.flatMap((d) => {
  const from = [d.a, d.b].find((id) => HALL.test(id)), to = from && (from === d.a ? d.b : d.a); if (!from || !to || !SMALL.test(to) || /^(?:span|crown)-/.test(to)) return []; const y = LAYOUT.rooms.find((r) => r.id === from)?.y ?? 0
  return ends([{ ...d, p: [d.p[0], d.p[1]], q: [d.q[0], d.q[1]] }], new Set([from]), () => false, (id, x, z) => !!SHAPES.get(id)?.holds(x, z)).map(({ at, out, wide }) => ({ at: [at[0] - out[0] * NARROW, at[1] - out[1] * NARROW] as const, out, wide, floor: typeof y === 'function' ? y(...at) : y, pit: true, to: to + LANDING, zone: 'landing', inward: true }))
})
/** Doors that hold only feet: neither a leap nor the film waits before them. */
const feetOnly = (id: string) => OPEN_SILL.test(id) || (isLanding(id) && SMALL.test(behindIt(id)))
export const behindIt = (id: string) => (isLanding(id) ? id.slice(0, -LANDING.length) : id)
export const isLanding = (id: string) => id.endsWith(LANDING)
/**
 * The closed doors before the bells. A bell that is still on its way has a closed door (dusk.ts), and nobody walks through it into the dark or into the open sky: the feet stop on the bridge until the bell is here
 * with the works one sees through its door, and the door has opened. If nothing more comes of it, the visitor goes on after the same time as in every other wait.
 */
export class Held extends Barred {
  /** Only the feet are stopped. Who looks for a way finds it through the closed door, for it will be open. */
  on = false
  private closed = new Map<string, boolean>()
  private doors?: Map<string, Gate[]>
  /** The gates by what lies behind them, in the order of the gates. */
  private get to() { if (!this.doors) { this.doors = new Map(); for (const g of this.gates) this.doors.set(g.to, [...(this.doors.get(g.to) ?? []), g]) } return this.doors }
  private opened = new Map<string, number>()
  private free = new Set<string>()
  private asked = ''
  private last_ = -1e9
  private now = 0
  private patience = new Patience()
  constructor(readonly gates: readonly Gate[] = [...gatesOf(LAYOUT.doors, PLAN.bells.map((b) => b.id)), ...holdGates(LAYOUT.doors), ...northGate(LAYOUT.doors), ...storeyGates(LAYOUT.doors), ...sillGates(LAYOUT.doors), ...hallGates(LAYOUT.doors), ...landingGates(LAYOUT.doors), ...outwardGates(LAYOUT.doors), ...mouthGates(LAYOUT.doors), ...porchGates(LAYOUT.doors)]) { super() }
  /** `missing`: the bell, or the bridge of the Hold, or what the north door hides, is not here. `lacks`: something behind it that would be seen from the door is not; it keeps a closed door closed and closes none. `bare`: there is no floor behind it. No waiting opens such a door: the bridge comes, or is given up and then missing no more. */
  step(now: number, missing: (id: string) => boolean, lacks: (id: string) => boolean, share: (id: string) => number, heard: number, still = false, bare: (id: string) => boolean = () => false) {
    this.now = now; const bars: Gate[] = []
    for (const [id, own] of this.to) {
      const was = this.closed.get(id) ?? false, gone = missing(id), is = gone || (was && !this.free.has(id) && lacks(id)); this.closed.set(id, is); if (was !== is) renew(); if (was && !is) { this.opened.set(id, now); if (this.asked === id) this.asked = '' } if (!gone && !is && !(this.further(id) && lacks(id))) this.free.delete(id)
      if (is ? !this.free.has(id) : !still && !OPEN_SILL.test(id) /* no leaves have to open there */ && now - (this.opened.get(id) ?? -1e9) < LONG * 1000) bars.push(...own)
    }
    this.bars = bars; const id = this.asked; if (this.patience.ended(!!id, id, id ? share(id) : 1, heard, now) && id && !bare(id)) { this.free.add(id); this.asked = '' }
  }
  /** Whether more lies behind this door than the one room it leads into: a bridge of the Hold. */
  private further(id: string) { return !!this.to.get(id)?.some((g) => g.zone !== id) }
  /** Whether the door of a bell is to be seen closed. */
  shut(id: string) { return this.closed.get(id) ?? false }
  /** Whether somebody is held before the open sill of a hall: they stand outside of it, and the gong may leave. */
  heldBefore(p: { x: number; y: number; z: number }) { return this.gates.some((g) => { const x = p.x - g.at[0], z = p.z - g.at[1]; return OPEN_SILL.test(g.to) && this.shut(g.to) && Math.abs(p.y - g.floor) < 1.4 && Math.hypot(x, z) < NEAR && x * g.out[0] + z * g.out[1] < 0 }) }
  /** Whether the visitor waited long enough before it: then it does not grow dark in there for the same wait once more. */
  waited(id: string) { return this.free.has(id) || (this.free.size > 0 && this.gates.some((g) => g.zone === id && this.free.has(g.to))) }
  /** For all that moves without feet, the camera of the film and the leap with a headset: whether one gets from a place to another, or a closed door is between them. Whoever is turned away has asked, and the waiting has begun. */
  lets(from: Spot, to: Spot) {
    const zone = zoneIn(to.x, to.y + 0.2, to.z), off = (g: Gate) => Math.hypot(from.x - g.at[0], from.z - g.at[1]); for (const g of this.gates) if (g.inward && !feetOnly(g.to) /* only feet are held there */ && this.shut(g.to) && !this.free.has(g.to) && Math.abs(from.y - g.floor) < 3 && passes(g, from, to)) { this.asked = g.to; return false }
    if (zoneIn(from.x, from.y + 0.2, from.z) === zone) return true
    const g = this.gates.filter((q) => q.zone === zone && !STOREY.test(q.to) && !feetOnly(q.to) && (q.to === zone || off(q) < LEAP)).sort((a, b) => off(a) - off(b))[0]; if (!g || !this.shut(g.to) || this.free.has(g.to)) return true; this.asked = g.to; return false
  }
  /** What closes the way between two places that are only looked at: a shut door, or one whose leaves are still opening; null when it is free. It is asked for. */
  closedOn(from: Spot, to: Spot): string | null {
    const g = this.gates.find((q) => !OPEN_SILL.test(q.to) && (this.shut(q.to) || this.now - (this.opened.get(q.to) ?? -1e9) < LONG * 1000) && Math.abs(from.y - q.floor) < 3.5 && passes(q, from, to)); if (g && this.shut(g.to)) this.asked = g.to; return g?.to ?? null
  }
  /** Whether it is the door of a bell. Of these only the one that somebody leans against is asked for: on the way into the hall one passes two of them close by, and what the hall needs would wait behind bells that nobody wants to enter. */
  bell(id: string) { return !!this.to.get(id)?.some((g) => g.zone === id && !g.inward) }
  /** What lies behind the closed door somebody stands before or comes up to, on its outer side: a door of the Hold, or the hall's north door. */
  /** The halls behind the closed doors of the small room somebody has entered, whichever way he faces: they are asked for as soon as he is in it, not only at the door. */
  entered(p: { x: number; y: number; z: number }): string[] { return this.gates.filter((g) => isLanding(g.to) && this.shut(g.to) && Math.abs(p.y - g.floor) < 3 && Math.hypot(p.x - g.at[0], p.z - g.at[1]) < BEFORE_IT && (p.x - g.at[0]) * g.out[0] + (p.z - g.at[1]) * g.out[1] < 0.6).map((g) => behindIt(g.to)) }
  before(p: { x: number; y: number; z: number }): string | null {
    let best = Infinity, to: string | null = null
    for (const g of this.gates) { if (!this.shut(g.to) || this.bell(g.to) || STOREY.test(g.to) || OPEN_SILL.test(g.to) || HALL.test(g.to) || Math.abs(p.y - g.floor) > 3) continue; const x = p.x - g.at[0], z = p.z - g.at[1], far = Math.hypot(x, z); if (far < best && far < (g.zone === 'hold' ? BEFORE_HOLD : BEFORE_IT) && x * g.out[0] + z * g.out[1] < 0.6) { best = far; to = g.to } }
    return to
  }
  /** The storey behind the closed gate of a hall that somebody is coming up to, or nothing: so that it can be said what is waited for. */
  storey(eye: { x: number; y: number; z: number }): string | null {
    const g = this.gates.find((q) => (STOREY.test(q.to) || OPEN_SILL.test(q.to)) && this.shut(q.to) && eye.y > q.floor && eye.y < q.floor + 3 && Math.hypot(eye.x - q.at[0], eye.z - q.at[1]) < (OPEN_SILL.test(q.to) ? NEAR : BEFORE_HOLD) && (eye.x - q.at[0]) * q.out[0] + (eye.z - q.at[1]) * q.out[1] < 0.6); return g?.to ?? null
  }
  /** The hall behind the closed gate before which somebody stands on the gong's side, or nothing. */
  hall(eye: { x: number; y: number; z: number }): string | null {
    const g = this.gates.find((q) => HALL.test(q.to) && this.shut(q.to) && eye.y > q.floor && eye.y < q.floor + 3 && Math.hypot(eye.x - q.at[0], eye.z - q.at[1]) < NEAR && (eye.x - q.at[0]) * q.out[0] + (eye.z - q.at[1]) * q.out[1] < 0.6); return g?.to ?? null
  }
  /** The room behind the closed door before which somebody waits, or nothing: of a small room by the stairs, of a bell, of the Hold, the north door. Two such doors may stand close together, so the words are for the one he leans against, else for the one he faces, else for the one he leaned against last, still stands at and has not turned his back to. */
  waitsAt(eye: { x: number; y: number; z: number }, faces: { x: number; z: number }): string | null {
    const l = this.gates.filter((q) => this.shut(q.to) && !this.free.has(q.to) && !STOREY.test(q.to) && !OPEN_SILL.test(q.to) && !HALL.test(q.to) && eye.y > q.floor && eye.y < q.floor + 3 && Math.hypot(eye.x - q.at[0], eye.z - q.at[1]) < NEAR && (eye.x - q.at[0]) * q.out[0] + (eye.z - q.at[1]) * q.out[1] < 0.6)
    const last = l.find((q) => q.to === this.asked), long = Math.hypot(faces.x, faces.z), to = (q: Gate) => faces.x * q.out[0] + faces.z * q.out[1], g = (this.stops && last) || l.filter((q) => to(q) > FACING * long).sort((a, b) => to(b) - to(a))[0] || (last && to(last) > -FACING * long ? last : undefined); return g ? behindIt(g.to) : null
  }
  /** The bell whose closed door somebody waits before, or nothing. */
  get asks() { return this.asked }
  /** Whether somebody leans against a closed door just now. */
  get stops() { return this.now - this.last_ < JUST }
  shove(p: { x: number; y: number; z: number }, lo: number, hi: number, r: number) {
    const all = this.bars as readonly Gate[], own = all.filter((b) => !b.inward || (p.x - b.at[0]) * b.out[0] + (p.z - b.at[1]) * b.out[1] < (BRINK.from + BRINK.to) / 2 - 1e-6 /* from here on the bar pushes back to the near side, and never in again whoever comes out */); if (own.length < all.length) { this.bars = own; try { return this.press(p, lo, hi, r) } finally { this.bars = all } } return this.press(p, lo, hi, r)
  }
  private press(p: { x: number; y: number; z: number }, lo: number, hi: number, r: number) {
    const q = this.on ? super.shove(p, lo, hi, r) : null; if (!q) return null
    const off = (b: Gate) => Math.hypot(p.x - b.at[0], p.z - b.at[1]), g = (this.bars as readonly Gate[]).filter((b) => off(b) < NEAR && Math.abs(p.y - b.floor) < 3).sort((a, b) => off(a) - off(b))[0] /* the ways to two bells and to the Hold begin close together: the nearest is the one that stops */; this.last_ = this.now; if (g && this.closed.get(g.to)) this.asked = g.to; return q
  }
}
