/** What turns round the great bell, cut out of the open air into a small piece of its own. */
const cell = (name) => name.slice(name.lastIndexOf('@') + 1)
/** Takes the rings out of a file, or everything else (`own`). A piece belongs to a ring by its own name or by that of the node above it, as the engine reads it. */
export function without(doc, rings, own) {
  let kept = 0; for (const node of doc.getRoot().listNodes()) { if (!node.getMesh()) continue; const above = node.getParentNode()?.getName() ?? '', ring = [above, node.getName()].some((n) => rings[n] || rings[cell(n)]); if (ring !== own) node.setMesh(null); else kept++ }
  if (!kept) throw new Error(own ? 'no ring is in this file' : 'nothing but rings is in this file'); return doc
}
/** The points of the light that the rings use. Each ring is lit evenly: all its corners lie in one point of the picture. So a square of `wide` points for each of them holds all their light. */
export function points(wide, row) {
  const found = new Map(), size = wide * row, at = (k) => [((k % row) * wide + wide / 2) / size, (Math.floor(k / row) * wide + wide / 2) / size]
  return {
    wide, row, size, list: found, get count() { return found.size },
    uv: () => Float32Array.from([...found.values()].flatMap((_, k) => at(k))),
    move(doc) {
      const done = new Set(); for (const mesh of doc.getRoot().listNodes().map((n) => n.getMesh()).filter(Boolean)) for (const p of mesh.listPrimitives()) {
        const a = p.getAttribute('TEXCOORD_1'); if (!a || done.has(a)) continue; done.add(a); const to = new Float32Array(a.getCount() * 2), e = []
        for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); const key = `${e[0].toFixed(5)} ${e[1].toFixed(5)}`; if (!found.has(key)) { if (found.size === row * row) throw new Error(`the rings use more than ${row * row} points of the light: they are no longer lit evenly`); found.set(key, [e[0], e[1]]) } to.set(at([...found.keys()].indexOf(key)), i * 2) }
        a.setNormalized(false).setArray(to)
      }
    },
  }
}
/** Their small picture: every square in the light that the engine would read at its point of the whole picture. */
export function tiles(p, { rgb, w, h }) {
  const data = new Float32Array(p.size * p.size * 3), read = (u, v) => { const x = Math.min(w - 1, Math.max(0, u * w - 0.5)), y = Math.min(h - 1, Math.max(0, v * h - 0.5)), x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), a = x - x0, b = y - y0; return [0, 1, 2].map((c) => { const g = (i, j) => rgb[(j * w + i) * 3 + c]; return (g(x0, y0) * (1 - a) + g(x1, y0) * a) * (1 - b) + (g(x0, y1) * (1 - a) + g(x1, y1) * a) * b }) }
  for (const [k, [u, v]] of [...p.list.values()].entries()) { const c = read(u, v), X = (k % p.row) * p.wide, Y = Math.floor(k / p.row) * p.wide; for (let y = 0; y < p.wide; y++) for (let x = 0; x < p.wide; x++) data.set(c, ((Y + y) * p.size + X + x) * 3) }
  return { data, w: p.size, h: p.size }
}
