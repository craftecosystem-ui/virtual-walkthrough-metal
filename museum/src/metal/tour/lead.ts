import type { Ground } from '../world/layout'
import type { Route, Spot, Way } from '../world/way'

const AHEAD = 3.2
const flat = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z)
export const by = (at: Spot, to: Spot, far: number, plan: Pick<Ground, 'parted'>) => flat(at, to) < far && !plan.parted(at, to)
export const lengthOf = (from: Spot, path: readonly Spot[]) => path.reduce((n, p, i) => n + flat(p, i ? path[i - 1] : from), 0)

export class Lead {
  private i = 0
  private home = false
  readonly end: Spot
  constructor(private way: Way, readonly path: Spot[]) { this.end = path[path.length - 1] }
  next(at: Spot): Spot {
    const P = this.path
    while (this.i < P.length - 1 && (flat(at, P[this.i]) < 0.12 || (flat(at, P[this.i]) < AHEAD && this.way.clear(at, P[this.i + 1])))) { this.i++; this.home = false }
    const p = P[this.i], d = flat(at, p); if (this.i === P.length - 1 || d >= AHEAD || this.home) return p
    const n = P[this.i + 1], far = flat(p, n); for (const k of [AHEAD - d, (AHEAD - d) / 2, 0.6]) { const f = Math.min(1, k / far), q = { x: p.x + (n.x - p.x) * f, y: p.y + (n.y - p.y) * f, z: p.z + (n.z - p.z) * f }; if (flat(at, q) > 0.45 && this.way.clear(at, q)) return q }
    this.home = d < 1.2; return p
  }
  left(at: Spot) { return flat(at, this.path[this.i]) + lengthOf(this.path[this.i], this.path.slice(this.i + 1)) }
}
export function think(search: Pick<Generator<void, Route | null>, 'next'>, ms: number): Route | null | undefined {
  const t0 = performance.now(); for (;;) { const r = search.next(); if (r.done) return r.value; if (performance.now() - t0 > ms) return undefined }
}
