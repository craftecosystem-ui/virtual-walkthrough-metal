export const FACES = [(s, t) => [1, -t, -s], (s, t) => [-1, -t, s], (s, t) => [s, 1, t], (s, t) => [s, -1, -t], (s, t) => [s, -t, 1], (s, t) => [-s, -t, -1]]

export const faceOf = (x, y, z) => {
  const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z)
  if (a >= b && a >= c) return x > 0 ? [0, -z / a, -y / a] : [1, z / a, -y / a]
  if (b >= c) return y > 0 ? [2, x / b, z / b] : [3, x / b, -z / b]
  return z > 0 ? [4, x / c, -y / c] : [5, -x / c, -y / c]
}

const panorama = (pan, d, out) => {
  const l = Math.hypot(d[0], d[1], d[2]), u = 0.5 + Math.atan2(d[0], -d[2]) / (2 * Math.PI), v = 0.5 + Math.asin(d[1] / l) / Math.PI
  const x = u * pan.w - 0.5, y = Math.min(pan.h - 1, Math.max(0, v * pan.h - 0.5)), x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, y1 = Math.min(pan.h - 1, y0 + 1), a = ((x0 % pan.w) + pan.w) % pan.w, b = (a + 1) % pan.w
  for (let k = 0; k < 3; k++) out[k] = (pan.data[(y0 * pan.w + a) * 3 + k] * (1 - fx) + pan.data[(y0 * pan.w + b) * 3 + k] * fx) * (1 - fy) + (pan.data[(y1 * pan.w + a) * 3 + k] * (1 - fx) + pan.data[(y1 * pan.w + b) * 3 + k] * fx) * fy
}

export const toCube = (pan, size) => {
  const faces = [], c = [0, 0, 0], ss = Math.max(1, Math.ceil(pan.w / 4 / size))
  for (const f of FACES) {
    const o = new Float32Array(size * size * 3)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0
      for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) { panorama(pan, f(((x + (i + 0.5) / ss) / size) * 2 - 1, ((y + (j + 0.5) / ss) / size) * 2 - 1), c); r += c[0]; g += c[1]; b += c[2] }
      const i = (y * size + x) * 3; o[i] = r / ss / ss; o[i + 1] = g / ss / ss; o[i + 2] = b / ss / ss
    }
    faces.push(o)
  }
  return faces
}

export const pyramid = (faces, size) => {
  const all = [{ size, faces }]
  while (all.at(-1).size > 1) {
    const p = all.at(-1), n = p.size >> 1
    all.push({ size: n, faces: p.faces.map((f) => { const o = new Float32Array(n * n * 3); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = 0; k < 3; k++) { const i = (y * 2 * p.size + x * 2) * 3 + k; o[(y * n + x) * 3 + k] = (f[i] + f[i + 3] + f[i + p.size * 3] + f[i + p.size * 3 + 3]) / 4 } return o }) })
  }
  return all
}

const turns = (rough, count, size) => {
  const a2 = rough ** 4, texel = (4 * Math.PI) / (6 * size * size), out = []
  let sum = 0
  for (let i = 0; i < count; i++) {
    let b = i, r = 0, q = 0.5; while (b) { if (b & 1) r += q; b >>= 1; q /= 2 }
    const u = (i + 0.5) / count, c = Math.sqrt((1 - u) / (1 + (a2 - 1) * u)), s = Math.sqrt(1 - c * c), p = 2 * Math.PI * r, z = 2 * c * c - 1; if (z <= 0.001) continue
    const d = a2 / (Math.PI * ((c * c * (a2 - 1) + 1) ** 2)), lod = Math.max(0, 0.5 * Math.log2(4 / (count * d) / texel) + 1)
    out.push(2 * c * s * Math.cos(p), 2 * c * s * Math.sin(p), z, lod); sum += z
  }
  return { list: Float64Array.from(out), sum }
}

const look = (level, x, y, z, w, acc) => {
  const [f, s, t] = faceOf(x, y, z), n = level.size, p = level.faces[f], px = Math.min(n - 1, Math.max(0, ((s + 1) / 2) * n - 0.5)), py = Math.min(n - 1, Math.max(0, ((t + 1) / 2) * n - 0.5)), x0 = px | 0, y0 = py | 0, fx = px - x0, fy = py - y0, x1 = Math.min(n - 1, x0 + 1), y1 = Math.min(n - 1, y0 + 1)
  const a = (y0 * n + x0) * 3, b = (y0 * n + x1) * 3, c = (y1 * n + x0) * 3, d = (y1 * n + x1) * 3, wa = (1 - fx) * (1 - fy) * w, wb = fx * (1 - fy) * w, wc = (1 - fx) * fy * w, wd = fx * fy * w
  acc[0] += p[a] * wa + p[b] * wb + p[c] * wc + p[d] * wd; acc[1] += p[a + 1] * wa + p[b + 1] * wb + p[c + 1] * wc + p[d + 1] * wd; acc[2] += p[a + 2] * wa + p[b + 2] * wb + p[c + 2] * wc + p[d + 2] * wd
}

export const blurred = (faces, size, steps = 7) => {
  const pyr = pyramid(faces, size), out = [{ size, faces }], acc = [0, 0, 0]
  for (let l = 1; size >> l >= 1; l++) {
    const n = size >> l, rough = Math.min(1, l / steps), { list, sum } = turns(rough, Math.min(2048, 32 << l), size)
    out.push({ size: n, faces: FACES.map((f) => {
      const o = new Float32Array(n * n * 3)
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const d = f(((x + 0.5) / n) * 2 - 1, ((y + 0.5) / n) * 2 - 1), q = Math.hypot(d[0], d[1], d[2]), nx = d[0] / q, ny = d[1] / q, nz = d[2] / q
        const ux = Math.abs(ny) < 0.99 ? 0 : 1, uy = ux ? 0 : 1; let tx = uy * nz, ty = -ux * nz, tz = ux * ny - uy * nx; const tl = Math.hypot(tx, ty, tz); tx /= tl; ty /= tl; tz /= tl
        const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx
        acc[0] = acc[1] = acc[2] = 0
        for (let i = 0; i < list.length; i += 4) {
          const a = list[i], b = list[i + 1], c = list[i + 2], X = tx * a + bx * b + nx * c, Y = ty * a + by * b + ny * c, Z = tz * a + bz * b + nz * c, lod = Math.min(pyr.length - 1, list[i + 3]), lo = Math.floor(lod), m = lod - lo
          look(pyr[lo], X, Y, Z, c * (1 - m), acc); if (m > 0) look(pyr[Math.min(pyr.length - 1, lo + 1)], X, Y, Z, c * m, acc)
        }
        const i = (y * n + x) * 3; o[i] = acc[0] / sum; o[i + 1] = acc[1] / sum; o[i + 2] = acc[2] / sum
      }
      return o
    }) })
  }
  return out
}

export const light = (p, i) => 0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]
