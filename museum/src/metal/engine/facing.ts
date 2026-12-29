/** What one stands before: its surface is at most `SOON` metres away and it lies in the middle of the view. `r`: half its size. */
export const SOON = 4.5
/** The work one stands before, of all that are here: the one that fills most of the middle of the view. `eye` and `ahead`: where one looks from, and the direction, of length 1. */
export function facing<T>(all: Iterable<T>, of: (q: T) => { x: number; y: number; z: number; r: number }, eye: { x: number; y: number; z: number }, ahead: { x: number; y: number; z: number }): T | null {
  let best: T | null = null, most = 0
  for (const q of all) {
    const { x, y, z, r } = of(q), dx = x - eye.x, dy = y - eye.y, dz = z - eye.z, d = Math.hypot(dx, dy, dz) || 1e-6; if (d - r > SOON) continue
    const to = (dx * ahead.x + dy * ahead.y + dz * ahead.z) / d, wide = Math.max(0.35, Math.min(1.2, Math.asin(Math.min(1, r / d)))) /* so far from the middle of the view its own middle may lie, radians */; if (to < Math.cos(wide)) continue
    const k = (Math.min(1.5, r / d) + 0.05) * to; if (k > most) { most = k; best = q }
  }
  return best
}
