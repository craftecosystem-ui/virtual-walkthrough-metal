import { LAYOUT } from '../world/plan'

/** The storeys of the great Bell with their landings and flights. On the ground floor the way to the hall and to the Hold has its own order (inward.ts), and the bells in the open air have theirs. */
const STOREY = /^(?:(?:fire|house|market|field|voice|body|sky|lamp)-|mouth-up-)/, HALL = /-hall-(?:north|south)$/, NODE = /^(?:fire|mouth|house|market|field|voice|body|sky|lamp)-/
const doors = new Map<string, Set<string>>(); for (const d of LAYOUT.doors) if (NODE.test(d.a) && NODE.test(d.b)) for (const [a, b] of [[d.a, d.b], [d.b, d.a]]) { let l = doors.get(a); if (!l) doors.set(a, (l = new Set())); l.add(b) }
const known = new Map<string, ReadonlyMap<string, number>>()
/** The rooms one or two doors on from a room, and how many doors it is. */
function round(id: string) {
  const was = known.get(id); if (was) return was; const l = new Map<string, number>()
  for (const a of doors.get(id) ?? []) { l.set(a, 1); for (const b of doors.get(a) ?? []) if (b !== id && !doors.get(id)!.has(b)) l.set(b, 2) } known.set(id, l); return l
}
/** What the visitor steps on next, in the storeys: 1 behind the next door, 1.5 for the hall at the end of a flight, 2 for all else two doors on; null for everything farther, and wherever no storey is. Such a room goes before all that is only in sight: on a slow line one stood in the dark at the foot of a stair for twenty seconds, while the line carried the far hull of the Hold and the bells behind the windows. */
export function onward(standing: readonly string[], covers: readonly string[]): number | null {
  let least: number | null = null; for (const id of standing) if (STOREY.test(id)) for (const c of covers) { const n = standing.includes(c) ? undefined : round(id).get(c); if (n !== undefined) least = Math.min(least ?? 9, n === 2 && HALL.test(c) ? 1.5 : n) } return least
}

interface Spot { x: number; y: number; z: number }
/** Every way out of a room: where its middle is, and the room behind it. */
const OUT = new Map<string, { to: string; at: readonly number[]; y: number | null }[]>()
for (const d of LAYOUT.doors) for (const [a, b] of [[d.a, d.b], [d.b, d.a]]) OUT.set(a, [...(OUT.get(a) ?? []), { to: b, at: d.p, y: d.y ? (d.y[0] + d.y[1]) / 2 : null }])
const STEP = /^(?:fire|mouth|house|market|field|voice|body|sky|lamp|crown)-/, FLIGHT = /-up-(?:east|west)(?:-high)?$/, /** How far to the side a door may lie and still be the one ahead: its cosine. */ AHEAD = 0.5, /** Slower than this nobody walks, metres a second. */ WALKS = 0.4, /** The eye over the floor. */ EYE = 1.6
/** The way somebody goes: `going`, metres a second, or where he looks while he stands. */
export const heading = (going: Spot, looks: Spot): Spot => (Math.hypot(going.x, going.z) > WALKS ? going : looks)
/** The rooms the visitor comes to if he goes on as he goes: 0 for the one behind the door ahead, 0.5 for a hall one door on from there, 0.75 for all else there. A flight runs round the bell, so on it the door ahead is the one towards which one goes round. Only landings, flights and halls are named: the bridges, the bells and the hall on the ground floor have their own order. A flight goes half round the bell. */
export function ahead(standing: readonly string[], eye: Spot, way: Spot): ReadonlyMap<string, number> {
  const l = new Map<string, number>(), n = Math.hypot(way.x, way.z); if (n < 1e-6) return l; let best: { to: string; k: number } | null = null
  for (const id of standing) for (const d of OUT.get(id) ?? []) {
    if (standing.includes(d.to) || (d.y !== null && !FLIGHT.test(id) && Math.abs(d.y - (eye.y - EYE)) > 2)) continue
    const x = d.at[0] - eye.x, z = d.at[1] - eye.z, far = Math.hypot(x, z); let cos = far < 0.3 ? 1 : (x * way.x + z * way.z) / (far * n), long = far
    if (FLIGHT.test(id)) { const r = Math.hypot(eye.x, eye.z), turn = Math.atan2(eye.x * d.at[1] - eye.z * d.at[0], eye.x * d.at[0] + eye.z * d.at[1])
      long = Math.abs(turn) * r; if (long > 1.5) cos = (Math.sign(turn) * (eye.x * way.z - eye.z * way.x)) / (r * n) }
    if (cos < AHEAD) continue; const k = long / cos; if (!best || k < best.k) best = { to: d.to, k }
  }
  if (!best || !STEP.test(best.to)) return l; l.set(best.to, 0); for (const d of OUT.get(best.to) ?? []) if (STEP.test(d.to) && !standing.includes(d.to) && !l.has(d.to)) l.set(d.to, HALL.test(d.to) ? 0.5 : 0.75); return l
}
