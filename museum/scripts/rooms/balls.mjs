/** The skins whose shapes are all balls. Every piece of such a skin has its points at one distance from its middle, within a twentieth, and goes all the way round but for its mount. */
export function ballsOf(solid) {
  const by = new Map(); for (const s of solid) by.set(s.skin, [...(by.get(s.skin) ?? []), s])
  return [...by].filter(([, l]) => l.every(({ at, index }) => {
    const id = new Map(), up = [], of = [], root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
    for (let i = 0; i < at.length / 3; i++) { const k = [0, 1, 2].map((c) => Math.round(at[i * 3 + c] * 5000)).join(); let n = id.get(k); if (n === undefined) { n = up.length; up.push(n); id.set(k, n) } of.push(n) }
    for (let i = 0; i < index.length; i += 3) { up[root(of[index[i]])] = root(of[index[i + 1]]); up[root(of[index[i + 1]])] = root(of[index[i + 2]]) }
    const pieces = new Map(); for (const v of new Set(index)) { const r = root(of[v]); if (!pieces.has(r)) pieces.set(r, []); pieces.get(r).push(v) }
    return pieces.size > 0 && [...pieces.values()].every((p) => { if (p.length < 12) return false
      const low = [0, 1, 2].map((c) => Math.min(...p.map((v) => at[v * 3 + c]))), high = [0, 1, 2].map((c) => Math.max(...p.map((v) => at[v * 3 + c]))), size = high.map((x, c) => x - low[c]), r = Math.max(...size) / 2; if (r <= 0 || Math.min(...size) < 1.5 * r) return false
      const c = Math.min(...size) > 1.94 * r ? low.map((x, k) => (x + high[k]) / 2) : null; if (c) return p.every((v) => Math.abs(Math.hypot(...[0, 1, 2].map((k) => at[v * 3 + k] - c[k])) / r - 1) < 0.05)
      const y = size.indexOf(Math.min(...size)); return [low[y] + r, high[y] - r].some((m) => { const o = low.map((x, k) => (k === y ? m : (x + high[k]) / 2)); return p.every((v) => Math.abs(Math.hypot(...[0, 1, 2].map((k) => at[v * 3 + k] - o[k])) / r - 1) < 0.05) })
    })
  })).map(([k]) => k)
}
