/** The skins on sheets that have a back of their own: close behind every triangle, or in the very same place, lies one of the same size that looks the other way. From either side one of the two is turned away, and need not be drawn. */
export function backedOf(solid, near = 0.006) {
  const by = new Map(); for (const s of solid) by.set(s.skin, [...(by.get(s.skin) ?? []), s])
  return [...by].filter(([, l]) => {
    const all = [], cells = new Map(), side = 0.05, key = (p, d = [0, 0, 0]) => p.map((x, k) => Math.floor(x / side) + d[k]).join()
    for (const { at, index } of l) for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((j) => at[index[i + k] * 3 + j])), u = b.map((x, j) => x - a[j]), v = c.map((x, j) => x - a[j]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], size = Math.hypot(...n); if (!size) continue
      const t = { p: a.map((x, j) => (x + b[j] + c[j]) / 3), n: n.map((x) => x / size), size }, k = key(t.p); all.push(t); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t)
    }
    const around = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z])))
    const back = (t) => around.some((d) => (cells.get(key(t.p, d)) ?? []).some((o) => { const to = o.p.map((x, j) => x - t.p[j]), behind = -to.reduce((s, x, j) => s + x * t.n[j], 0); return t.n.reduce((s, x, j) => s + x * o.n[j], 0) < -0.98 && behind > -1e-6 && behind < near && Math.hypot(...to) < 5 * near && Math.abs(o.size / t.size - 1) < 0.1 }))
    return all.length > 0 && all.every(back)
  }).map(([k]) => k)
}
