/**
 * What the core of the great bell hides from whoever stands beside it on the ground: the small bells on its other side with all that is in them.
 * The small bells are open all round, so the plan alone lets one see from each into every other; the wall of the core stands between.
 * It is a closed ring from the ground to the ceiling over it. Only its two doors, north and south, are open, and through both at once one
 * sees no farther than along the line between them: from there nothing is taken away.
 */
export const CORE = { r: 25, top: 15.4, door: 21 }
export interface Eye3 { x: number; y: number; z: number }

/** Whether everything within `r` metres of a place is behind the core. What stands in the core itself is never meant: one may see it askew through a door. The rest has to lie in the shadow of the ring whole, and beyond the line on which the shadow begins. */
export function behindCore(e: Eye3, x: number, z: number, r: number): boolean {
  const d = Math.hypot(e.x, e.z); if (d < CORE.r + 0.5 || e.y < 0 || e.y > CORE.top - 1 || Math.abs(e.x) < 2.5 + 0.075 * Math.max(0, Math.abs(e.z) - CORE.door) || Math.hypot(x, z) < CORE.r + 1) return false
  const ux = -e.x / d, uz = -e.z / d, dx = x - e.x, dz = z - e.z, on = dx * ux + dz * uz, off = Math.abs(dx * uz - dz * ux), sin = CORE.r / d, cos = Math.sqrt(1 - sin * sin)
  return on - r > d * cos * cos && on * sin - off * cos > r
}

/** Something round that stands on the ground, seen from the side: its middle and how far it reaches. */
export interface Round3 { x: number; z: number; r: number }
/** How much of a thing one sees past what stands nearer, 0 to 1, by the width of the picture it takes. For whoever stands on the ground, where the core and the small bells are taller than all behind them. */
export function openTo(e: Eye3, it: Round3, before: readonly Round3[]): number {
  const from = Math.atan2(it.x - e.x, it.z - e.z), far = Math.hypot(it.x - e.x, it.z - e.z), half = Math.asin(Math.min(1, it.r / Math.max(far, 0.01))); if (far <= it.r) return 1
  const N = 60; let open = 0; for (let i = 0; i < N; i++) { const a = from + half * ((2 * (i + 0.5)) / N - 1), u = Math.sin(a), w = Math.cos(a); if (!before.some((b) => { const dx = b.x - e.x, dz = b.z - e.z, on = dx * u + dz * w; return on > 0 && Math.hypot(dx, dz) < far - 1 && Math.abs(dx * w - dz * u) < b.r })) open++ }
  return open / N
}
