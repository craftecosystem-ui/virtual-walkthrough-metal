/** The light on the floor under each person. `solid`: shapes with world corners and places in the light's picture. */
export function litUnder(people, solid, map) {
  const best = people.map(() => ({ off: 0.35, lit: null }))
  for (const { at, uv, index } of solid) {
    if (!uv) continue
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i], index[i + 1], index[i + 2]], ax = at[a * 3], az = at[a * 3 + 2], ux = at[b * 3] - ax, uz = at[b * 3 + 2] - az, vx = at[c * 3] - ax, vz = at[c * 3 + 2] - az, area = uz * vx - ux * vz
      if (area < 1e-6) continue // looks up
      for (const [k, p] of people.entries()) {
        const px = p.at[0] - ax, pz = p.at[2] - az, s = (pz * vx - px * vz) / area, t = (uz * px - ux * pz) / area; if (s < 0 || t < 0 || s + t > 1) continue
        const y = at[a * 3 + 1] + (at[b * 3 + 1] - at[a * 3 + 1]) * s + (at[c * 3 + 1] - at[a * 3 + 1]) * t, off = Math.abs(y - p.at[1]); if (off >= best[k].off) continue
        const u = [0, 1].map((n) => uv[a * 2 + n] + (uv[b * 2 + n] - uv[a * 2 + n]) * s + (uv[c * 2 + n] - uv[a * 2 + n]) * t), x = Math.min(map.w - 1, Math.max(0, Math.floor(u[0] * map.w))), v = Math.min(map.h - 1, Math.max(0, Math.floor(u[1] * map.h)))
        best[k] = { off, lit: [0, 1, 2].map((n) => +map.data[(v * map.w + x) * 3 + n].toFixed(4)) }
      }
    }
  }
  return best.map((q) => q.lit)
}
/** Nobody stands blacker than `least` (brightness of the light): a dark patch of floor darkens the feet, not the face, which the sky still lights. */
export function atLeast(lit, least = 0) {
  const y = lit[0] * 0.2126 + lit[1] * 0.7152 + lit[2] * 0.0722; return y >= least ? lit : lit.map((v) => +(v + least - y).toFixed(4))
}
