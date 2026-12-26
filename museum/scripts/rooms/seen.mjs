const NEAR = 0.05, FACES = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [0, 0, 1], [-1, 0, 0]], [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

const clip = (p) => {
  const out = []
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], x = a[2] >= NEAR, y = b[2] >= NEAR; if (x) out.push(a); if (x !== y) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]) } }
  return out
}

export function seenFrom(parts, eyes, size = 1024) {
  const names = [...new Set(parts.map((p) => p.skin))], least = new Map(), count = new Map()
  for (const eye of eyes) for (const [f, u, r] of FACES) {
    const depth = new Float32Array(size * size), who = new Uint8Array(size * size)
    for (const { skin, at, index, both } of parts) {
      const id = names.indexOf(skin) + 1, n = at.length / 3, q = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) { const d = [at[i * 3] - eye[0], at[i * 3 + 1] - eye[1], at[i * 3 + 2] - eye[2]]; q[i * 3] = dot(d, r); q[i * 3 + 1] = dot(d, u); q[i * 3 + 2] = dot(d, f) }
      for (let t = 0; t < index.length; t += 3) {
        const c = [0, 1, 2].map((k) => { const i = index[t + k] * 3; return [q[i], q[i + 1], q[i + 2]] }); if (c.every((v) => v[2] < NEAR)) continue
        if (!both) { const [A, B, C] = [0, 1, 2].map((k) => { const i = index[t + k] * 3; return [at[i] - eye[0], at[i + 1] - eye[1], at[i + 2] - eye[2]] }), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [C[0] - A[0], C[1] - A[1], C[2] - A[2]]; if ((u[1] * w[2] - u[2] * w[1]) * A[0] + (u[2] * w[0] - u[0] * w[2]) * A[1] + (u[0] * w[1] - u[1] * w[0]) * A[2] >= 0) continue }
        const poly = clip(c).map((v) => [(v[0] / v[2] + 1) * size / 2, (1 - v[1] / v[2]) * size / 2, 1 / v[2]])
        for (let k = 1; k + 1 < poly.length; k++) {
          const [a, b, e] = [poly[0], poly[k], poly[k + 1]], area = (b[0] - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (b[1] - a[1]); if (Math.abs(area) < 1e-9) continue
          const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], e[0]) - 0.5)), x1 = Math.min(size - 1, Math.floor(Math.max(a[0], b[0], e[0]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], e[1]) - 0.5)), y1 = Math.min(size - 1, Math.floor(Math.max(a[1], b[1], e[1]) - 0.5))
          for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            const X = x + 0.5, Y = y + 0.5, wb = ((X - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (Y - a[1])) / area, we = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / area; if (wb < 0 || we < 0 || wb + we > 1) continue
            const z = a[2] + (b[2] - a[2]) * wb + (e[2] - a[2]) * we, i = y * size + x; if (z > depth[i]) { depth[i] = z; who[i] = id }
          }
        }
      }
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x; if (!who[i]) continue; const n = names[who[i] - 1], d = Math.hypot(((x + 0.5) / size) * 2 - 1, ((y + 0.5) / size) * 2 - 1, 1) / depth[i]; count.set(n, (count.get(n) ?? 0) + 1); if (d < (least.get(n) ?? 1e9)) least.set(n, d) }
  }
  return Object.fromEntries(names.map((n) => [n, least.has(n) ? { near: +least.get(n).toFixed(2), share: count.get(n) / (6 * size * size * eyes.length) } : null]))
}
