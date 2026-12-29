import type { Mover } from '../world/collide'
import { type Gong, GATE_WIDE, SILL } from '../world/gong'

/** The plain floor lies so much lower than the great gong, so that it does not flicker through the sills. */
export const SUNKEN = 0.05
/** While the table of the gong goes through the plain floor the floor is away: the gong closes the pit by then. Under a gong that has come to rest lower down it lies again, for between its rim and the wall a narrow ring stays open. */
const PASSES = 1.5
/** The storey of the Round, the only one whose piece of the shaft is open round about. */
export const GROUND = 'mouth'
/**
 * At which height a plain floor closes the pit for somebody at the height `y` of the feet, `r` metres from the middle of the shaft; null where none is needed. It lies at the first storey below him whose piece of the shaft is
 * not drawn. Between the Mouth and the storey above it the shaft is open to the Round: where that hall is not drawn either (`round`) one looked past the Mouth's piece into the open sky, so from above the pit ends over it.
 * Whoever is in the shaft himself, nearer to its middle than `edge`, sees all of it, and only a gong that is not here is replaced. Right up to the closed gate one is not in it yet: the floor went away there at the last step.
 */
export function floorOf(at: { r: number; y: number }, stops: readonly { id: string; y: number }[], gong: { y: number; here: boolean }, drawn: (id: string) => boolean, edge: number, round = false): number | null {
  if (!gong.here && (at.r < edge || Math.abs(gong.y - at.y) < 1.5)) return gong.y; if (at.r < edge) return null
  let k = 0; stops.forEach((s, i) => { if (s.y <= at.y + 0.9) k = i }); const own = k; while (k > 0 && drawn(stops[k - 1].id) && (round || stops[k - 1].id !== GROUND)) k--
  if (k === 0) return null; const y = stops[k].y; return gong.here && gong.y > y - PASSES && gong.y < (k === own ? y + 0.1 : y - 0.02) ? null : y
}
/** The opening in the roof of the Fire, within its ring of girders: how wide it is and where a plain ceiling closes it, metres. */
export const TOP = { r: 10.9, y: -0.9 }
/** Whether that ceiling is there. Over the Fire one looks up between its roof and the shaft into the Round: until that hall is drawn there was the open sky. Only for an eye well below it, so that nobody who rides meets it. */
export const topOf = (eye: { r: number; y: number }, fire: boolean, round: boolean) => fire && !round && eye.y < TOP.y - 1.5 && eye.r < 30
/** Where the shaft is closed above an eye: under the first storey over its own that is not drawn yet. Without that one looked up past the last wall into the black, with the stump of the post in it. `low`: where a storey begins; null for one that does not exist, for nothing is missing there. */
export function ceilingOf(floor: number, stops: readonly { id: string; y: number }[], drawn: (id: string) => boolean, low: (id: string) => number | null): number | null {
  const l = [...stops].sort((a, b) => a.y - b.y), at = l.filter((s) => s.y <= floor + 0.5).length - 1; if (at < 0 || l[at].id === 'fire' || !drawn(l[at].id)) return null
  for (const s of l.slice(at + 1)) { const y = low(s.id); if (y === null) return null; if (!drawn(s.id)) return y } return null
}
/** So long the gate takes to go down once the gong is here, seconds. */
const DOWN = 1.4
/** While the great gong is not here yet its place is an empty pit. The gate before it stays up then and stops whoever comes from outside; the way to it is still found, for it will be open. Who stands on the plate already is not touched. */
export class Pit implements Mover {
  readonly y = -Infinity
  readonly dy = 0
  /** How far the gate may go down: 1 with the gong in its place. */
  ready = 1
  constructor(private readonly gong: Pick<Gong, 'stops'>) {}
  /** Told in every picture; `once`: nobody sees it. */
  stands(here: boolean, dt: number, once = false) { this.ready = here ? (once ? 1 : Math.min(1, this.ready + dt / DOWN)) : 0 }
  holds() { return false }
  shove(p: { x: number; y: number; z: number }, _lo: number, _hi: number, r: number) {
    const q = Math.hypot(p.x, p.z); if (this.ready > 0.8 || q <= SILL.wall - 1.2 || q >= SILL.wall + r || Math.abs(p.x) >= GATE_WIDE / 2 + r || !this.gong.stops.some((s) => Math.abs(p.y - s.y) < 1.4)) return null
    return { dep: SILL.wall + r - q, x: p.x / q, z: p.z / q }
  }
}
