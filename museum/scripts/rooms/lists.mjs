/** steps.json of a room, `{part, at | sector, near, middle}`, as distances from the box of each cell, the way the engine measures. `wide`: half the smaller side of each part on the floor; a distance from the middle of a part is shorter by that much from its box. What belongs to no part changes only when one is outside the room. */
export const WHOLE = [6, 22]
export function cellsFromSteps(steps, wide = {}) {
  const out = { '': WHOLE }
  for (const s of steps) { const off = s.at ? (wide[s.part] ?? 0) : 0, near = Math.max(0.5, s.near - off); if (!(s.middle > s.near)) throw new Error(`steps: ${s.part} needs two distances that grow`); out[s.part] = [near, Math.max(near + 0.5, s.middle - off)] }
  return out
}

export function widths(nodes) {
  const box = {}
  for (const n of nodes) {
    const mesh = n.getMesh(), part = n.getName().split('@').at(-1); if (!mesh || !n.getName().includes('@')) continue; const m = n.getWorldMatrix(), b = (box[part] ??= [1e9, 1e9, -1e9, -1e9])
    for (const p of mesh.listPrimitives()) { const a = p.getAttribute('POSITION'), lo = a.getMin([]), hi = a.getMax([]); for (let i = 0; i < 8; i++) { const v = [0, 1, 2].map((k) => ((i >> k) & 1 ? hi[k] : lo[k])), x = m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], z = m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z) } }
  }
  return Object.fromEntries(Object.entries(box).map(([k, b]) => [k, Math.min(b[2] - b[0], b[3] - b[1]) / 2]))
}

/** The distances of each cell from the lists of a room: told for groups of names (`metres` beside the groups), or for each cell by its own name (`cells`). */
export function cellsOf(lists, cells) {
  const out = {}
  if (lists.cells) {
    for (const cell of new Set([...cells, ...Object.keys(lists.cells)])) { const m = lists.cells[cell]; if (!cells.includes(cell)) throw new Error(`lists: no mesh belongs to the cell ${cell}`); if (!m) throw new Error(`lists: no distances for the cell ${cell}`); if (m.length !== lists.files.length - 1 || m.some((v, i) => !(v > (m[i - 1] ?? 0)))) throw new Error(`lists: ${cell} needs ${lists.files.length - 1} distances that grow`); out[cell] = m }
    return out
  }
  for (const cell of cells) {
    const [group] = Object.keys(lists.metres).flatMap((g) => (lists[g] ?? []).filter((p) => cell.startsWith(p)).map((p) => [g, p.length])).sort((a, b) => b[1] - a[1])[0] ?? []
    if (!group) throw new Error(`lists: no distances for the cell ${cell}`)
    const m = lists.metres[group]; if (m.length !== lists.files.length - 1 || m.some((v, i) => !(v > (m[i - 1] ?? 0)))) throw new Error(`lists: ${group} needs ${lists.files.length - 1} distances that grow`)
    out[cell] = m
  }
  return out
}
