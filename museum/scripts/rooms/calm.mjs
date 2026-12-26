/** Which point of the surface each point of the light picture stands for: its place, the way its face looks, and whether its middle lies on the surface. */
export function surfaceOf(solid, w, h) {
  const n = w * h, at = new Float32Array(n * 3), face = new Float32Array(n * 3), own = new Uint8Array(n), skin = new Uint8Array(n), names = [...new Set(solid.map((s) => s.skin))]
  for (const s of solid) { if (!s.uv) continue; const { uv, index, at: p } = s, id = names.indexOf(s.skin)
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i], index[i + 1], index[i + 2]], x = [a, b, c].map((k) => uv[k * 2] * w - 0.5), y = [a, b, c].map((k) => uv[k * 2 + 1] * h - 0.5), d = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]); if (!d) continue
      const u = [0, 1, 2].map((k) => p[b * 3 + k] - p[a * 3 + k]), v = [0, 1, 2].map((k) => p[c * 3 + k] - p[a * 3 + k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m); if (!l) continue
      const x0 = Math.max(0, Math.floor(Math.min(...x))), x1 = Math.min(w - 1, Math.ceil(Math.max(...x))), y0 = Math.max(0, Math.floor(Math.min(...y))), y1 = Math.min(h - 1, Math.ceil(Math.max(...y))), slack = [0, 1, 2].map((k) => { const e = (k + 1) % 3, f = (k + 2) % 3; return (0.5 * (Math.abs(y[e] - y[f]) + Math.abs(x[f] - x[e]))) / Math.abs(d) })
      for (let r = y0; r <= y1; r++) for (let q = x0; q <= x1; q++) {
        const g = [0, 1, 2].map((k) => { const e = (k + 1) % 3, f = (k + 2) % 3; return ((x[e] - q) * (y[f] - r) - (x[f] - q) * (y[e] - r)) / d }), inside = g.every((t) => t >= -1e-6), j = r * w + q; if (!inside && !g.every((t, k) => t >= -slack[k])) continue; if (own[j] === 2 || (own[j] === 1 && !inside)) continue
        const c3 = g.map((t) => Math.max(0, t)), all = c3[0] + c3[1] + c3[2]; own[j] = inside ? 2 : 1; skin[j] = id; for (let k = 0; k < 3; k++) { at[j * 3 + k] = (p[a * 3 + k] * c3[0] + p[b * 3 + k] * c3[1] + p[c * 3 + k] * c3[2]) / all; face[j * 3 + k] = m[k] / l }
      }
    } }
  return { at, face, own, skin, names }
}

const lum = (d, i) => 0.2126 * d[i * 3] + 0.7152 * d[i * 3 + 1] + 0.0722 * d[i * 3 + 2]
/** How much two neighbours of the picture differ on every skin: the median of their difference over their mean. */
export function restless({ data, w, h }, solid, s = surfaceOf(solid, w, h)) {
  const { own, skin, names, at } = s, all = names.map(() => [])
  for (let y = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, j++) { if (x === w - 1 || own[j] !== 2 || own[j + 1] !== 2 || skin[j] !== skin[j + 1] || Math.hypot(at[j * 3] - at[j * 3 + 3], at[j * 3 + 1] - at[j * 3 + 4], at[j * 3 + 2] - at[j * 3 + 5]) > 0.12) continue; const a = lum(data, j), b = lum(data, j + 1); if (a + b > 0.004) all[skin[j]].push((2 * Math.abs(a - b)) / (a + b)) }
  return Object.fromEntries(names.map((k, i) => { const l = Float64Array.from(all[i]).sort(); return [k, { pairs: l.length, half: l[l.length >> 1] ?? 0, most: l[Math.floor(l.length * 0.9)] ?? 0 }] }))
}

/** A light picture baked with few rays is blotchy, and polished metal shows every blotch as a cloud in its gleam. On the skins named here every point takes the mean of the surface about it, by true distance and across the seams of the picture, from faces that look the same way and lie in the same sheet. What is far from the median about it counts little: wild points go, and the edge of a shadow stays. `wild` is how many times brighter or darker than the median a point may be before it counts half; a small number takes light away, for the median of a blotchy light lies under its mean. `reach` in metres, and never more than a third of the part's width. `share` tells for every point which part of the lamps' light arrives there: points on two sides of a lamp's shadow never mix. */
export function calmed({ data, w, h }, solid, { reach, skins, wild = 3, share }, s = surfaceOf(solid, w, h)) {
  const { at, face, own, skin, names } = s, on = names.map((k) => skins.includes(k)), out = Float32Array.from(data), lost = skins.filter((k) => !names.includes(k)); if (lost.length) throw new Error(`calm: no skin ${lost.join(', ')} in the shape`)
  const cells = new Map(), by = new Map(), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512), cell = (j, k) => Math.floor(at[j * 3 + k] / reach), put = (m, k, j) => { const l = m.get(k); if (l) l.push(j); else m.set(k, [j]) }
  for (let j = 0; j < w * h; j++) if (own[j] && on[skin[j]]) { const k = key(cell(j, 0), cell(j, 1), cell(j, 2)); put(by, k, j); if (own[j] === 2) put(cells, k, j) }
  let points = 0, changed = 0, moved = 0, wide = 0; const L = new Float64Array(4096), Q = new Float64Array(4096), I = new Int32Array(4096)
  for (const l of by.values()) {
    const c = [0, 1, 2].map((k) => cell(l[0], k)), near = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) { const m = cells.get(key(c[0] + x, c[1] + y, c[2] + z)); if (m) near.push(m) }
    for (const j of l) {
      const X = at[j * 3], Y = at[j * 3 + 1], Z = at[j * 3 + 2], A = face[j * 3], B = face[j * 3 + 1], C = face[j * 3 + 2], flat = Math.abs(B) < 0.9, un = 1 / (flat ? Math.hypot(A, C) : Math.hypot(B, C)), U = flat ? [C * un, 0, -A * un] : [0, C * un, -B * un], V = [B * U[2] - C * U[1], C * U[0] - A * U[2], A * U[1] - B * U[0]]; let n = 0, mu = 0, mv = 0, uu = 0, vv = 0, uv = 0
      for (const m of near) for (const i of m) { if (n === 4096) break; const x = at[i * 3] - X, y = at[i * 3 + 1] - Y, z = at[i * 3 + 2] - Z, q = x * x + y * y + z * z; if (q > reach * reach || face[i * 3] * A + face[i * 3 + 1] * B + face[i * 3 + 2] * C < 0.5 || Math.abs(x * A + y * B + z * C) > 0.012 + 0.3 * Math.sqrt(q)) continue; const a = x * U[0] + y * U[1] + z * U[2], b = x * V[0] + y * V[1] + z * V[2]; mu += a; mv += b; uu += a * a; vv += b * b; uv += a * b; I[n] = i; Q[n++] = q }
      points++; if (n < 3) continue; mu /= n; mv /= n; uu = uu / n - mu * mu; vv = vv / n - mv * mv; uv = uv / n - mu * mv
      const part = Math.sqrt(12 * Math.max(0, (uu + vv) / 2 - Math.hypot((uu - vv) / 2, uv))), r = part > 1.6 * reach ? reach : Math.min(reach, Math.max(part / 3, 0.02)); wide += r
      let k = 0; for (let e = 0; e < n; e++) if (Q[e] <= r * r && !(share && Math.abs(share[I[e]] - share[j]) > 0.2)) { I[k] = I[e]; Q[k] = Q[e]; L[k++] = lum(data, I[e]) } if (k < 3) continue
      const mid = Math.log(L.slice(0, k).sort()[k >> 1] + 0.003); let R = 0, G = 0, D = 0, all = 0
      for (let e = 0; e < k; e++) { const far = (Math.log(L[e] + 0.003) - mid) / Math.log(wild), t = Math.exp((-2 * Q[e]) / (r * r)) / (1 + far ** 4), i = I[e]; R += data[i * 3] * t; G += data[i * 3 + 1] * t; D += data[i * 3 + 2] * t; all += t }
      out[j * 3] = R / all; out[j * 3 + 1] = G / all; out[j * 3 + 2] = D / all; const was = lum(data, j), is = lum(out, j), by_ = Math.abs(is - was) / Math.max((is + was) / 2, 1e-4); moved += by_; if (by_ > 0.02) changed++
    }
  }
  return { data: out, w, h, points, changed, moved: moved / Math.max(1, points), reach: wide / Math.max(1, points) }
}

/** Where a round shape was closed, its first and its last points have a normal each. Those of one skin that stand in the same place and differ by less than `most` degrees get their mean. */
export function closed(at, normal, most = 15) {
  const same = new Map(), n = Float32Array.from(normal), least = Math.cos((most * Math.PI) / 180); let changed = 0
  for (let i = 0; i < at.length / 3; i++) { const k = [0, 1, 2].map((c) => Math.round(at[i * 3 + c] * 5000)).join(); const l = same.get(k); if (l) l.push(i); else same.set(k, [i]) }
  for (const l of same.values()) if (l.length > 1) for (const i of l) { const m = [0, 0, 0]; for (const j of l) { const d = normal[i * 3] * normal[j * 3] + normal[i * 3 + 1] * normal[j * 3 + 1] + normal[i * 3 + 2] * normal[j * 3 + 2]; if (d >= least) for (let c = 0; c < 3; c++) m[c] += normal[j * 3 + c] } const s = Math.hypot(...m); if (s < 1e-6) continue; for (let c = 0; c < 3; c++) n[i * 3 + c] = m[c] / s; if (n[i * 3] * normal[i * 3] + n[i * 3 + 1] * normal[i * 3 + 1] + n[i * 3 + 2] * normal[i * 3 + 2] < 0.99999) changed++ }
  return { normal: n, changed }
}

/** The pieces of a shape that lie wholly inside a box: the triangles that hang together, by place. Gives the triangles that stay and what was left out. */
export function without(at, index, [low, high]) {
  const id = new Map(), up = [], root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }, of = new Int32Array(at.length / 3)
  for (let i = 0; i < of.length; i++) { const k = [0, 1, 2].map((c) => Math.round(at[i * 3 + c] * 5000)).join(); let n = id.get(k); if (n === undefined) { n = up.length; up.push(n); id.set(k, n) } of[i] = n }
  for (let i = 0; i < index.length; i += 3) { const a = root(of[index[i]]); up[root(of[index[i + 1]])] = a; up[root(of[index[i + 2]])] = root(a) }
  const out = new Set(); for (let i = 0; i < index.length; i++) { const v = index[i]; if ([0, 1, 2].some((c) => at[v * 3 + c] < low[c] || at[v * 3 + c] > high[c])) out.add(root(of[v])) }
  const kept = [], gone = new Set(); for (let i = 0; i < index.length; i += 3) { const r = root(of[index[i]]); if (out.has(r)) kept.push(index[i], index[i + 1], index[i + 2]); else gone.add(r) }
  return { index: kept, pieces: gone.size, tris: (index.length - kept.length) / 3 }
}
