import { FLOORS, type Vec3, type ZoneId } from '../world/plan'
import type { Name } from './recorded'
import { roomAt, type RoomId } from './rooms'

/** A thing in a ring that is heard now and then: a few seconds, never at an even pace, never two alike in a row. */
export interface Thing { name: Name; /** where the visitor hears it */ zones: readonly ZoneId[]; /** the works it belongs to: x, z and the zone they stand in */ at: readonly (readonly [x: number, z: number, home: ZoneId])[]; y: number; gain: number; wide: number; /** seconds of rest between two times */ rest: readonly [number, number]; /** strokes in a row, and the time between them */ strokes?: readonly [least: number, most: number, apart: number]; far?: boolean }
export interface Sounded { name: Name; at: Vec3; home: RoomId; gain: number; wide: number; wet: number; after: number }

const up = (floor: number) => floor + 1.1
export const THINGS: readonly Thing[] = [
  { name: 'lid', zones: ['table', 'house'], at: [[8.306, 16.593, 'table']], y: up(FLOORS.house), gain: 0.55, wide: 3, rest: [24, 52] },
  { name: 'ladle', zones: ['table', 'house'], at: [[-17.213, -6.771, 'house']], y: up(FLOORS.house), gain: 0.55, wide: 3, rest: [17, 40], strokes: [2, 4, 0.42] },
  { name: 'coins', zones: ['counter', 'scales'], at: [[-14.4, -15.6, 'scales'], [-9.622, 15.965, 'scales']], y: up(FLOORS.market), gain: 0.6, wide: 3, rest: [16, 38], strokes: [1, 3, 1.1] },
  { name: 'anklets', zones: ['necklace', 'mirror'], at: [[18.8, 7.18, 'necklace'], [12.09, -12.78, 'necklace'], [-12.66, -13.16, 'mirror'], [-13.604, 19.285, 'mirror']], y: FLOORS.body + 0.1, gain: 0.8, wide: 4, rest: [20, 46], far: true },
  { name: 'clockwork', zones: ['heavens', 'hours'], at: [[-8.108, -14.797, 'hours'], [-17.435, 10.327, 'hours']], y: up(FLOORS.sky), gain: 0.55, wide: 2.5, rest: [14, 34] },
  { name: 'market', zones: ['bazaar'], at: [[-31.6, 51.7, 'bazaar'], [-40.8, -49.2, 'bazaar']], y: up(FLOORS.market), gain: 0.55, wide: 12, rest: [9, 26] },
  { name: 'hammer', zones: ['round', 'fire', 'ironworks'], at: [[-7.307, 17.213, 'ironworks'], [-18.613, 3.282, 'ironworks']], y: up(FLOORS.fire), gain: 0.9, wide: 5, rest: [15, 36], strokes: [3, 6, 0.92] },
]
export const heardIn = (zone: ZoneId): Thing[] => THINGS.filter((q) => q.zones.includes(zone))

/** What begins to sound in this moment; `due` keeps when each thing is next heard. */
export function sounding(zone: ZoneId, me: readonly [number, number, number], t: number, due: Map<Name, number>, R: () => number = Math.random): Sounded[] {
  const out: Sounded[] = []
  for (const q of THINGS) {
    if (!q.zones.includes(zone)) { due.delete(q.name); continue }
    const when = due.get(q.name), [least, most] = q.rest
    if (when === undefined) { due.set(q.name, t + 3 + R() * least); continue }
    if (t < when) continue
    due.set(q.name, t + least + R() * (most - least))
    const by = q.at.map((p) => ({ p, d: Math.hypot(p[0] - me[0], p[1] - me[2]) })).sort((a, b) => a.d - b.d), { p } = q.far ? by[by.length - 1 - Math.floor(R() * Math.min(2, by.length))] : by[0]
    const [a, z, apart] = q.strokes ?? [1, 1, 0], n = a + Math.floor(R() * (z - a + 1)); let after = 0
    for (let i = 0; i < n; i++) { out.push({ name: q.name, at: [p[0], q.y, p[1]], home: roomAt(p[2], p[1]), gain: q.gain * (0.75 + 0.35 * R()), wide: q.wide, wet: 0.6, after }); after += apart * (0.9 + 0.2 * R()) }
  }
  return out
}
