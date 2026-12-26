import sharp from 'sharp'

sharp.concurrency(1); sharp.cache(false)
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
const srgb = (x) => { const c = Math.min(1, Math.max(0, x)); return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)) }
const byte = (x) => Math.round(255 * Math.min(1, Math.max(0, x)))
const four = (n) => Math.max(4, Math.round(n / 4) * 4)

const load = async (file, channels, size) => {
  const { width, height } = await sharp(file).metadata(), w = size?.[0] ?? four(width), h = size?.[1] ?? four(height)
  let s = sharp(file, { limitInputPixels: false }).flip(); s = channels === 4 ? s.ensureAlpha() : s.flatten({ background: '#000' })
  if (w !== width || h !== height) s = s.resize(w, h, { fit: 'fill', kernel: 'lanczos3' })
  s = channels === 1 ? s.toColourspace('b-w').extractChannel(0) : s.toColourspace('srgb')
  const { data, info } = await s.raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true })
  if (info.channels !== channels) throw new Error(`${file}: ${info.channels} channels where ${channels} were expected`)
  return { w, h, data }
}

const down = (src, w, h, n) => {
  const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), out = new Float32Array(W * H * n), sx = w / W, sy = h / H
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const y0 = y * sy, y1 = (y + 1) * sy, x0 = x * sx, x1 = (x + 1) * sx, o = (y * W + x) * n; let sum = 0
    for (let j = Math.floor(y0); j < y1; j++) { const b = Math.min(y1, j + 1) - Math.max(y0, j); if (b <= 0) continue
      for (let i = Math.floor(x0); i < x1; i++) { const a = Math.min(x1, i + 1) - Math.max(x0, i); if (a <= 0) continue; const q = a * b, k = (Math.min(h - 1, j) * w + Math.min(w - 1, i)) * n; for (let c = 0; c < n; c++) out[o + c] += src[k + c] * q; sum += q } }
    for (let c = 0; c < n; c++) out[o + c] /= sum
  }
  return { data: out, w: W, h: H }
}

const chain = (first, w, h, n) => { const all = []; let l = { data: first, w, h }; while (l.w > 1 || l.h > 1) { l = down(l.data, l.w, l.h, n); all.push(l) } return all }

/** The size of a glow that is finer than its colour. Both share one picture, and it is then as large as the glow. */
export const finer = async (file, glow) => { const a = await sharp(file).metadata(), b = await sharp(glow).metadata(); return b.width > a.width && b.height > a.height ? [four(b.width), four(b.height)] : undefined }

export const colourLevels = async (file, { cut, glow, hollow, deep } = {}) => {
  const p = await load(file, cut && !deep ? 4 : 3, glow && !cut && !deep ? await finer(file, glow) : undefined), n = cut && !deep ? 4 : 3, g = glow ? (await load(glow, 1, [p.w, p.h])).data : null, far = deep ? (await load(deep, 1, [p.w, p.h])).data : null, top = new Uint8Array(p.w * p.h * 4)
  for (let i = 0, j = 0, k = 0; j < top.length; i += n, j += 4, k++) { top[j] = p.data[i]; top[j + 1] = p.data[i + 1]; top[j + 2] = p.data[i + 2]; top[j + 3] = far ? far[k] : cut ? p.data[i + 3] : g ? 255 - g[k] : 255 }
  if (hollow) { const q = (await load(hollow, 1, [p.w, p.h])).data; for (let i = 0, j = 0; j < top.length; i++, j += 4) if (q[i] < 255) for (let c = 0; c < 3; c++) top[j + c] = srgb(LIN[top[j + c]] * (q[i] / 255)) }
  const W = Math.max(1, p.w >> 1), H = Math.max(1, p.h >> 1), l1 = new Float32Array(W * H * 4), r = p.w * 4
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4, i = (y * 2 * p.w + x * 2) * 4
    for (const j of [i, i + 4, i + r, i + r + 4]) { const q = cut ? top[j + 3] / 1020 : 0.25; l1[o] += LIN[top[j]] * q; l1[o + 1] += LIN[top[j + 1]] * q; l1[o + 2] += LIN[top[j + 2]] * q; l1[o + 3] += top[j + 3] / 1020 }
  }
  let shown = 1
  if (cut) { shown = 0; for (let j = 3; j < top.length; j += 4) if (top[j] >= cut * 255) shown++; shown /= p.w * p.h }
  return [{ w: p.w, h: p.h, data: top }, ...[{ data: l1, w: W, h: H }, ...chain(l1, W, H, 4)].map((l) => {
    const o = new Uint8Array(l.w * l.h * 4); let k = 1
    if (cut) { let lo = 0.25, hi = 4; for (let s = 0; s < 14; s++) { k = (lo + hi) / 2; let c = 0; for (let i = 3; i < l.data.length; i += 4) if (l.data[i] * k >= cut) c++; if (c / (l.w * l.h) < shown) lo = k; else hi = k } }
    for (let j = 0; j < o.length; j += 4) { const q = cut ? Math.max(1e-4, l.data[j + 3]) : 1; o[j] = srgb(l.data[j] / q); o[j + 1] = srgb(l.data[j + 1] / q); o[j + 2] = srgb(l.data[j + 2] / q); o[j + 3] = byte(l.data[j + 3] * k) }
    return { w: l.w, h: l.h, data: o }
  })]
}

export const reliefLevels = async ({ normal, rough = 0.5, metal = 0, hollow = 1, normalScale = 1 }) => {
  const pics = [normal, rough, metal, hollow].filter((x) => typeof x === 'string'), sizes = await Promise.all(pics.map((f) => sharp(f).metadata()))
  const w = pics.length ? four(Math.max(...sizes.map((s) => s.width))) : 4, h = pics.length ? four(Math.max(...sizes.map((s) => s.height))) : 4
  const one = async (v) => (typeof v === 'string' ? (await load(v, 1, [w, h])).data : null), N = typeof normal === 'string' ? (await load(normal, 3, [w, h])).data : null, R = await one(rough), M = await one(metal), O = await one(hollow)
  const nTop = new Uint8Array(w * h * 4), oTop = new Uint8Array(w * h * 4)
  for (let i = 0, j = 0; i < w * h; i++, j += 4) { nTop[j] = N ? N[i * 3] : 128; nTop[j + 1] = N ? N[i * 3 + 1] : 128; nTop[j + 2] = 0; nTop[j + 3] = 255; oTop[j] = O ? O[i] : byte(hollow); oTop[j + 1] = R ? R[i] : byte(rough); oTop[j + 2] = M ? M[i] : byte(metal); oTop[j + 3] = 255 }
  const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), l1 = new Float32Array(W * H * 9)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 9
    for (let k = 0; k < 4; k++) {
      const j = ((y * 2 + (k >> 1)) * w + x * 2 + (k & 1)) * 4, a = nTop[j] / 127.5 - 1, b = nTop[j + 1] / 127.5 - 1, c = Math.sqrt(Math.max(0.01, 1 - a * a - b * b)), sx = (a / c) * normalScale, sy = (b / c) * normalScale, r = oTop[j + 1] / 255
      l1[o] += a / 4; l1[o + 1] += b / 4; l1[o + 2] += c / 4; l1[o + 3] += sx / 4; l1[o + 4] += sy / 4; l1[o + 5] += (sx * sx + sy * sy) / 4; l1[o + 6] += (r * r * r * r) / 4; l1[o + 7] += oTop[j + 2] / 1020; l1[o + 8] += oTop[j] / 1020
    }
  }
  const rest = [{ data: l1, w: W, h: H }, ...chain(l1, W, H, 9)], normals = [{ w, h, data: nTop }], orm = [{ w, h, data: oTop }]
  for (const l of rest) {
    const n = new Uint8Array(l.w * l.h * 4), o = new Uint8Array(l.w * l.h * 4), d = l.data
    for (let i = 0, j = 0; j < n.length; i += 9, j += 4) {
      const q = Math.hypot(d[i], d[i + 1], d[i + 2]) || 1, lost = Math.max(0, d[i + 5] - d[i + 3] * d[i + 3] - d[i + 4] * d[i + 4])
      n[j] = Math.round((d[i] / q + 1) * 127.5); n[j + 1] = Math.round((d[i + 1] / q + 1) * 127.5); n[j + 3] = 255
      o[j] = byte(d[i + 8]); o[j + 1] = byte(Math.min(1, d[i + 6] + lost) ** 0.25); o[j + 2] = byte(d[i + 7]); o[j + 3] = 255
    }
    normals.push({ w: l.w, h: l.h, data: n }); orm.push({ w: l.w, h: l.h, data: o })
  }
  return { normals, orm }
}
