/** What stands on a floor and holds a visitor out: a round post, or an outline such as a bed of grain. Of an outline, `x`, `z` and `r` are the circle about it. */
export type Corner = readonly [number, number]
export interface Plot { x: number; z: number; r: number; poly?: readonly Corner[] }

/** Metres from the edge of a post or outline to a point, less than 0 inside, and the way out of it. */
export function outOf(o: Plot, x: number, z: number): { gap: number; nx: number; nz: number } {
  const dx = x - o.x, dz = z - o.z, q = Math.hypot(dx, dz); if (!o.poly) return q > 1e-4 ? { gap: q - o.r, nx: dx / q, nz: dz / q } : { gap: q - o.r, nx: 1, nz: 0 }
  const l = o.poly; let best = Infinity, bx = 0, bz = 0, ex = 0, ez = 0, inside = false, area = 0
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
    const [ax, az] = l[j], [cx, cz] = l[i], ux = cx - ax, uz = cz - az, n = ux * ux + uz * uz, t = n ? Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / n)) : 0, px = x - ax - t * ux, pz = z - az - t * uz, d = Math.hypot(px, pz); area += ax * cz - cx * az
    if (d < best) { best = d; bx = px; bz = pz; ex = uz; ez = -ux } if (cz > z !== az > z && x < ((ax - cx) * (z - cz)) / (az - cz) + cx) inside = !inside
  }
  if (best > 1e-4) return inside ? { gap: -best, nx: -bx / best, nz: -bz / best } : { gap: best, nx: bx / best, nz: bz / best }
  const s = Math.sign(area) || 1, m = Math.hypot(ex, ez) || 1; return { gap: 0, nx: (s * ex) / m, nz: (s * ez) / m }
}
/** Whether a point lies nearer than `keep` to a post or outline. Most lie far off and are told apart by their circle alone. */
export const nears = (o: Plot, x: number, z: number, keep: number) => Math.hypot(x - o.x, z - o.z) < o.r + keep && (!o.poly || outOf(o, x, z).gap < keep)
