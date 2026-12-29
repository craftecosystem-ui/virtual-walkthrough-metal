import type { Mover } from '../world/collide'
import { type Gong, GATE_WIDE, SILL } from '../world/gong'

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
