const cover = (parts, w, h) => {
  const own = new Uint8Array(w * h), points = new Set()
  for (const { uv, index } of parts) for (let i = 0; i < index.length; i += 3) {
    const x = [0, 1, 2].map((k) => uv[index[i + k] * 2] * w - 0.5), y = [0, 1, 2].map((k) => uv[index[i + k] * 2 + 1] * h - 0.5)
    const d = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
    if (Math.max(...x) - Math.min(...x) < 1e-3 && Math.max(...y) - Math.min(...y) < 1e-3) { points.add(Math.min(h - 1, Math.max(0, Math.round(y[0]))) * w + Math.min(w - 1, Math.max(0, Math.round(x[0])))); continue }
    if (!d) continue
    const x0 = Math.max(0, Math.floor(Math.min(...x))), x1 = Math.min(w - 1, Math.ceil(Math.max(...x))), y0 = Math.max(0, Math.floor(Math.min(...y))), y1 = Math.min(h - 1, Math.ceil(Math.max(...y)))
    const e = [0, 1, 2].map((k) => { const a = (k + 1) % 3, b = (k + 2) % 3, ex = (y[a] - y[b]) / d, ey = (x[b] - x[a]) / d; return [ex, ey, (x[a] * y[b] - x[b] * y[a]) / d, -0.5 * (Math.abs(ex) + Math.abs(ey))] })
    for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) if (e.every(([a, b, k, m]) => a * c + b * r + k >= m)) own[r * w + c] = 1
  }
  return { own, points }
}

const REACH = 16, EVEN = 0.02
const patches = (rgb, own, points, w, h) => {
  for (const p of points) {
    const px = p % w, py = (p / w) | 0, near = EVEN * Math.max(rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2]), seen = new Set([p]), open = [p]
    while (open.length) {
      const i = open.pop(), x = i % w, y = (i / w) | 0; own[i] = 1
      for (const [X, Y] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const j = Y * w + X; if (X < 0 || Y < 0 || X >= w || Y >= h || Math.abs(X - px) > REACH || Math.abs(Y - py) > REACH || seen.has(j)) continue
        seen.add(j); if ([0, 1, 2].every((k) => Math.abs(rgb[j * 3 + k] - rgb[p * 3 + k]) <= near)) open.push(j)
      }
    }
  }
}

const smaller = (rgb, own, w, h) => {
  const W = w >> 1, H = h >> 1, out = new Float32Array(W * H * 3), o = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, n = 0
    for (let k = 0; k < 4; k++) { const i = (y * 2 + (k >> 1)) * w + x * 2 + (k & 1); if (!own[i]) continue; r += rgb[i * 3]; g += rgb[i * 3 + 1]; b += rgb[i * 3 + 2]; n++ }
    if (n) { const j = y * W + x; o[j] = 1; out[j * 3] = r / n; out[j * 3 + 1] = g / n; out[j * 3 + 2] = b / n }
  }
  return { rgb: out, own: o, w: W, h: H }
}

const fill = (levels) => {
  for (let l = levels.length - 2; l >= 0; l--) {
    const a = levels[l], b = levels[l + 1]
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const i = y * a.w + x; if (a.own[i]) continue
      const j = Math.min(b.h - 1, y >> 1) * b.w + Math.min(b.w - 1, x >> 1); a.rgb[i * 3] = b.rgb[j * 3]; a.rgb[i * 3 + 1] = b.rgb[j * 3 + 1]; a.rgb[i * 3 + 2] = b.rgb[j * 3 + 2]
    }
  }
}

const grow = (rgb, own, w, h, steps) => {
  let edge = []
  for (let i = 0; i < w * h; i++) if (!own[i]) edge.push(i)
  for (let s = 0; s < steps && edge.length; s++) {
    const now = [], rest = []
    for (const i of edge) {
      const x = i % w, y = (i / w) | 0; let r = 0, g = 0, b = 0, n = 0
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (own[j] !== 1) continue; const q = dx && dy ? 0.7 : 1; r += rgb[j * 3] * q; g += rgb[j * 3 + 1] * q; b += rgb[j * 3 + 2] * q; n += q }
      if (n) now.push([i, r / n, g / n, b / n]); else rest.push(i)
    }
    for (const [i, r, g, b] of now) { rgb[i * 3] = r; rgb[i * 3 + 1] = g; rgb[i * 3 + 2] = b; own[i] = 1 }
    if (!now.length) break
    edge = rest
  }
}

export const lightLevels = (map, parts, count = 3) => {
  const { own, points } = cover(parts, map.w, map.h), rgb = map.data
  patches(rgb, own, points, map.w, map.h)
  let used = 0, black = 0; for (let i = 0; i < own.length; i++) if (own[i]) { used++; if (rgb[i * 3] + rgb[i * 3 + 1] + rgb[i * 3 + 2] === 0) { black++; own[i] = 0 } }
  grow(rgb, own, map.w, map.h, 4)
  const all = [{ rgb, own, w: map.w, h: map.h }]
  while (Math.min(all.at(-1).w, all.at(-1).h) > 1) { const l = all.at(-1); all.push(smaller(l.rgb, l.own, l.w, l.h)) }
  fill(all)
  return { levels: all.slice(0, count), points: points.size, used: used / own.length, black: black / Math.max(1, used) }
}
