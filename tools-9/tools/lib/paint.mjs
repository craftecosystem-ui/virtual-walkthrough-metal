import sharp from 'sharp'
import { MeshBVH } from 'three-mesh-bvh'
import * as THREE from 'three'

export function raster(uv, idx, w, h, hit) {
  for (let t = 0; t < idx.length; t += 3) {
    const i = idx[t] * 2, j = idx[t + 1] * 2, k = idx[t + 2] * 2, x0 = uv[i] * w - 0.5, y0 = uv[i + 1] * h - 0.5, x1 = uv[j] * w - 0.5, y1 = uv[j + 1] * h - 0.5, x2 = uv[k] * w - 0.5, y2 = uv[k + 1] * h - 0.5
    const d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (!d || !Number.isFinite(d)) continue
    const lx = Math.ceil(Math.min(x0, x1, x2)), hx = Math.floor(Math.max(x0, x1, x2)), ly = Math.ceil(Math.min(y0, y1, y2)), hy = Math.floor(Math.max(y0, y1, y2))
    for (let y = ly; y <= hy; y++) for (let x = lx; x <= hx; x++) {
      const b = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / d, c = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / d, a = 1 - b - c
      if (a >= -1e-6 && b >= -1e-6 && c >= -1e-6) hit((((y % h) + h) % h) * w + (((x % w) + w) % w), a, b, c, t / 3)
    }
  }
}

export function cover(uv, idx, w, h) {
  const m = new Uint8Array(w * h), o = new Uint8Array(w * h); raster(uv, idx, w, h, (i) => { m[i] = 1 })
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (m[i] || (x && m[i - 1]) || (x < w - 1 && m[i + 1]) || (y && m[i - w]) || (y < h - 1 && m[i + w])) o[i] = 1 }
  return o
}

export function fill(d, w, h, mask) {
  if (w <= 1 && h <= 1) return
  const W = Math.max(1, (w + 1) >> 1), H = Math.max(1, (h + 1) >> 1), s = new Uint8Array(W * H * 3), m = new Uint8Array(W * H); let gaps = false
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, n = 0
    for (let q = 0; q < 4; q++) { const X = x * 2 + (q & 1), Y = y * 2 + (q >> 1); if (X >= w || Y >= h) continue; const i = Y * w + X; if (mask[i]) { r += d[i * 3]; g += d[i * 3 + 1]; b += d[i * 3 + 2]; n++ } else gaps = true }
    if (n) { const o = y * W + x; s[o * 3] = r / n + 0.5; s[o * 3 + 1] = g / n + 0.5; s[o * 3 + 2] = b / n + 0.5; m[o] = 1 }
  }
  if (!gaps) return
  if (m.some((v) => v)) fill(s, W, H, m)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!mask[i]) { const o = (y >> 1) * W + (x >> 1); d[i * 3] = s[o * 3]; d[i * 3 + 1] = s[o * 3 + 1]; d[i * 3 + 2] = s[o * 3 + 2] } }
}

export function notBlack(d, w, h, mask) {
  const black = (i) => d[i * 3] + d[i * 3 + 1] + d[i * 3 + 2] < 30, o = mask.slice()
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (black(i) || (x && black(i - 1)) || (x < w - 1 && black(i + 1)) || (y && black(i - w)) || (y < h - 1 && black(i + w))) o[i] = 0 }
  return o
}
export const pixels = async (image, w, h) => (await sharp(Buffer.from(image), { limitInputPixels: false }).toColourspace('srgb').flatten({ background: '#000' }).resize(w, h, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true })).data
export const webp = async (d, w, h, quality) => new Uint8Array(await sharp(Buffer.from(d.buffer, d.byteOffset, d.byteLength), { raw: { width: w, height: h, channels: 3 } }).webp({ quality, smartSubsample: true, effort: 5 }).toBuffer())

export function green(d, w, h) {
  let s = 0, a = 0, b = 0
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = (y * w + x) * 3, p = d[i - w * 3] - d[i + w * 3], q = d[i + 4] - d[i - 2]; s += p * q; a += p * p; b += q * q }
  return s / (Math.sqrt(a * b) || 1)
}

export function frame(P, uv, I, t, N, T, B) {
  const [i, j, k] = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]], q0 = [0, 1, 2].map((e) => P[j * 3 + e] - P[i * 3 + e]), q1 = [0, 1, 2].map((e) => P[k * 3 + e] - P[i * 3 + e])
  const ax = q1[1] * N[2] - q1[2] * N[1], ay = q1[2] * N[0] - q1[0] * N[2], az = q1[0] * N[1] - q1[1] * N[0], cx = N[1] * q0[2] - N[2] * q0[1], cy = N[2] * q0[0] - N[0] * q0[2], cz = N[0] * q0[1] - N[1] * q0[0]
  const u0 = uv[j * 2] - uv[i * 2], u1 = uv[k * 2] - uv[i * 2], v0 = uv[j * 2 + 1] - uv[i * 2 + 1], v1 = uv[k * 2 + 1] - uv[i * 2 + 1]
  T[0] = ax * u0 + cx * u1; T[1] = ay * u0 + cy * u1; T[2] = az * u0 + cz * u1; B[0] = ax * v0 + cx * v1; B[1] = ay * v0 + cy * v1; B[2] = az * v0 + cz * v1
  const k2 = 1 / Math.sqrt(Math.max(T[0] ** 2 + T[1] ** 2 + T[2] ** 2, B[0] ** 2 + B[1] ** 2 + B[2] ** 2, 1e-30)); for (let e = 0; e < 3; e++) { T[e] *= k2; B[e] *= k2 }
}
const mixN = (N, I, t, a, b, c, out) => { const i = I[t * 3] * 3, j = I[t * 3 + 1] * 3, k = I[t * 3 + 2] * 3; for (let e = 0; e < 3; e++) out[e] = N[i + e] * a + N[j + e] * b + N[k + e] * c; const l = Math.hypot(out[0], out[1], out[2]) || 1; out[0] /= l; out[1] /= l; out[2] /= l }

export function carving(m, w, h, map) {
  const out = new Float32Array(w * h * 3), n = [0, 0, 0], T = [0, 0, 0], B = [0, 0, 0]
  raster(m.uv, m.idx, w, h, (i, a, b, c, t) => {
    mixN(m.N, m.idx, t, a, b, c, n)
    if (map) { frame(m.pos, m.uv, m.idx, t, n, T, B); const x = map[i * 3] / 127.5 - 1, y = map[i * 3 + 1] / 127.5 - 1, z = map[i * 3 + 2] / 127.5 - 1; for (let e = 0; e < 3; e++) n[e] = T[e] * x + B[e] * y + n[e] * z; const l = Math.hypot(...n) || 1; n[0] /= l; n[1] /= l; n[2] /= l }
    out[i * 3] = n[0]; out[i * 3 + 1] = n[1]; out[i * 3 + 2] = n[2]
  })
  return out
}

export async function normalMap(m, w, h, at, quality) {
  const W = w * 2, H = h * 2, sum = new Float32Array(w * h * 3), hit = new Uint8Array(w * h), n = [0, 0, 0], o = [0, 0, 0], T = [0, 0, 0], B = [0, 0, 0]
  raster(m.uv, m.idx, W, H, (i, a, b, c, t) => {
    if (!at(i, a, b, c, t, o)) return
    mixN(m.N, m.idx, t, a, b, c, n); frame(m.pos, m.uv, m.idx, t, n, T, B)
    const tt = T[0] ** 2 + T[1] ** 2 + T[2] ** 2, bb = B[0] ** 2 + B[1] ** 2 + B[2] ** 2, tb = T[0] * B[0] + T[1] * B[1] + T[2] * B[2], p = o[0] * T[0] + o[1] * T[1] + o[2] * T[2], q = o[0] * B[0] + o[1] * B[1] + o[2] * B[2], det = tt * bb - tb * tb
    if (det < 1e-3 * tt * bb || !tt || !bb) return
    let x = (p * bb - q * tb) / det, y = (q * tt - p * tb) / det, z = Math.max(0.15, o[0] * n[0] + o[1] * n[1] + o[2] * n[2]); const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l
    const s = ((Math.floor(i / W) >> 1) * w + ((i % W) >> 1)); sum[s * 3] += x; sum[s * 3 + 1] += y; sum[s * 3 + 2] += z; hit[s] = 1
  })
  const d = new Uint8Array(w * h * 3)
  for (let i = 0; i < w * h; i++) { const l = Math.hypot(sum[i * 3], sum[i * 3 + 1], sum[i * 3 + 2]) || 1; if (hit[i]) for (let e = 0; e < 3; e++) d[i * 3 + e] = Math.round((sum[i * 3 + e] / l) * 127.5 + 127.5); else { d[i * 3] = 128; d[i * 3 + 1] = 128; d[i * 3 + 2] = 255 } }
  fill(d, w, h, hit); return quality === 'raw' ? d : webp(d, w, h, quality)
}

export function nearest(m) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setIndex(new THREE.BufferAttribute(m.idx.slice(), 1))
  const bvh = new MeshBVH(g, { maxLeafTris: 6, indirect: true }), p = new THREE.Vector3(), r = {}, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), w = new THREE.Vector3()
  return (x, y, z) => { p.set(x, y, z); bvh.closestPointToPoint(p, r); const t = r.faceIndex; A.fromArray(m.pos, m.idx[t * 3] * 3); B.fromArray(m.pos, m.idx[t * 3 + 1] * 3); C.fromArray(m.pos, m.idx[t * 3 + 2] * 3); THREE.Triangle.getBarycoord(r.point, A, B, C, w) ?? w.set(1, 0, 0); return [t, w.x, w.y, w.z] }
}

export function unwrap(pos, idx, size, gap = 3) {
  const nT = idx.length / 3, F = new Float32Array(idx.length), area = new Float32Array(nT), edge = new Map(), next = new Int32Array(idx.length).fill(-1), nV = pos.length / 3
  for (let t = 0; t < nT; t++) {
    const [i, j, k] = [idx[t * 3] * 3, idx[t * 3 + 1] * 3, idx[t * 3 + 2] * 3], ux = pos[j] - pos[i], uy = pos[j + 1] - pos[i + 1], uz = pos[j + 2] - pos[i + 2], vx = pos[k] - pos[i], vy = pos[k + 1] - pos[i + 1], vz = pos[k + 2] - pos[i + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z); area[t] = l / 2; if (l) { F[t * 3] = x / l; F[t * 3 + 1] = y / l; F[t * 3 + 2] = z / l }
    for (let e = 0; e < 3; e++) { const a = idx[t * 3 + e], b = idx[t * 3 + ((e + 1) % 3)], key = Math.min(a, b) * nV + Math.max(a, b), o = edge.get(key); if (o === undefined) edge.set(key, t * 3 + e); else { if (next[o] < 0) { next[o] = t; next[t * 3 + e] = Math.floor(o / 3) } } }
  }
  edge.clear()
  const chart = new Int32Array(nT).fill(-1), charts = []
  const grow = (seed, id, cone, cap) => {
    const S = [F[seed * 3], F[seed * 3 + 1], F[seed * 3 + 2]], mean = S.map((v) => v * (area[seed] + 1e-12)), list = [seed]; chart[seed] = id
    for (let q = 0; q < list.length && list.length < cap; q++) for (let e = 0; e < 3; e++) { const o = next[list[q] * 3 + e]; if (o < 0 || chart[o] >= 0) continue; const l = Math.hypot(...mean) || 1, f = o * 3, d = (F[f] * mean[0] + F[f + 1] * mean[1] + F[f + 2] * mean[2]) / l; if (d < cone && area[o] > 0) continue; if (F[f] * S[0] + F[f + 1] * S[1] + F[f + 2] * S[2] < 0.3 && area[o] > 0) continue; chart[o] = id; list.push(o); for (let k = 0; k < 3; k++) mean[k] += F[f + k] * area[o] }
    return { list, mean }
  }
  for (let t = 0; t < nT; t++) if (chart[t] < 0) charts.push(grow(t, charts.length, 0.72, Infinity))

  const small = Math.max(12, nT / 4000)
  for (let pass = 0; pass < 4; pass++) for (let c = 0; c < charts.length; c++) {
    const C = charts[c]; if (!C || C.list.length > small) continue
    const votes = new Map(); for (const t of C.list) for (let e = 0; e < 3; e++) { const o = next[t * 3 + e]; if (o >= 0 && chart[o] !== c) votes.set(chart[o], (votes.get(chart[o]) ?? 0) + 1) }
    for (const [h] of [...votes].sort((a, b) => b[1] - a[1])) { const H = charts[h], l = Math.hypot(...H.mean) || 1; if (C.list.every((t) => !area[t] || F[t * 3] * H.mean[0] + F[t * 3 + 1] * H.mean[1] + F[t * 3 + 2] * H.mean[2] > 0.25 * l)) { for (const t of C.list) { chart[t] = h; H.list.push(t) } for (let k = 0; k < 3; k++) H.mean[k] += C.mean[k]; charts[c] = null; break } }
  }
  const from = [], out = new Uint32Array(idx.length), flat = [], boxes = []
  for (const C of charts) {
    if (!C) continue
    const l = Math.hypot(...C.mean) || 1, z = C.mean.map((v) => v / l), a = Math.abs(z[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], X = [a[1] * z[2] - a[2] * z[1], a[2] * z[0] - a[0] * z[2], a[0] * z[1] - a[1] * z[0]], xl = Math.hypot(...X); for (let k = 0; k < 3; k++) X[k] /= xl
    const Y = [z[1] * X[2] - z[2] * X[1], z[2] * X[0] - z[0] * X[2], z[0] * X[1] - z[1] * X[0]], base = from.length, seen = new Map()
    for (const t of C.list) for (let e = 0; e < 3; e++) { const v = idx[t * 3 + e]; let r = seen.get(v); if (r === undefined) { r = from.length; seen.set(v, r); from.push(v); const p = v * 3; flat.push(pos[p] * X[0] + pos[p + 1] * X[1] + pos[p + 2] * X[2], pos[p] * Y[0] + pos[p + 1] * Y[1] + pos[p + 2] * Y[2]) } out[t * 3 + e] = r }

    let best = Infinity, turn = 0; const step = Math.max(1, Math.floor((from.length - base) / 400)), span = (an) => { const c = Math.cos(an), s = Math.sin(an); let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity; for (let i = base; i < from.length; i += step) { const x = flat[i * 2] * c - flat[i * 2 + 1] * s, y = flat[i * 2] * s + flat[i * 2 + 1] * c; a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, y); b1 = Math.max(b1, y) } return [a1 - a0, b1 - b0] }
    for (let q = 0; q < 18; q++) { const [w, h] = span((q * Math.PI) / 36), s = w * h; if (s < best) { best = s; turn = (q * Math.PI) / 36 } }
    { const [w, h] = span(turn); if (w > h) turn += Math.PI / 2 }
    const c = Math.cos(turn), s = Math.sin(turn); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (let i = base; i < from.length; i++) { const x = flat[i * 2] * c - flat[i * 2 + 1] * s, y = flat[i * 2] * s + flat[i * 2 + 1] * c; flat[i * 2] = x; flat[i * 2 + 1] = y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    for (let i = base; i < from.length; i++) { flat[i * 2] -= x0; flat[i * 2 + 1] -= y0 }
    boxes.push({ base, end: from.length, w: x1 - x0, h: y1 - y0, list: C.list })
  }
  boxes.sort((a, b) => b.h - a.h || b.w - a.w)

  const G = 1024, pad = Math.max(1, (gap * G) / size)
  const lay = (scale, keep) => {
    const sky = new Float32Array(G)
    for (const b of boxes) {
      const n = Math.ceil(b.w * scale + pad), lo = new Float32Array(n).fill(Infinity), hi = new Float32Array(n).fill(-Infinity); if (n > G) return false
      for (const t of b.list) for (let e = 0; e < 3; e++) { const i = out[t * 3 + e], j = out[t * 3 + ((e + 1) % 3)], ax = flat[i * 2] * scale + pad / 2, ay = flat[i * 2 + 1] * scale, bx = flat[j * 2] * scale + pad / 2, by = flat[j * 2 + 1] * scale, l = Math.max(0, Math.floor(Math.min(ax, bx) - pad / 2)), r = Math.min(n - 1, Math.floor(Math.max(ax, bx) + pad / 2)), y0 = Math.min(ay, by), y1 = Math.max(ay, by); for (let x = l; x <= r; x++) { if (y0 < lo[x]) lo[x] = y0; if (y1 > hi[x]) hi[x] = y1 } }
      let best = Infinity, bx = 0, by = 0
      for (let x = 0; x + n <= G; x++) { let y = 0; for (let k = 0; k < n && y < best; k++) if (lo[k] < Infinity) y = Math.max(y, sky[x + k] - lo[k]); if (y < best) { best = y; bx = x; by = y } }
      if (by + b.h * scale + pad > G) return false
      for (let k = 0; k < n; k++) if (hi[k] > -Infinity) sky[bx + k] = Math.max(sky[bx + k], by + hi[k] + pad)
      if (keep) for (let i = b.base; i < b.end; i++) { keep[i * 2] = (flat[i * 2] * scale + bx + pad / 2) / G; keep[i * 2 + 1] = (flat[i * 2 + 1] * scale + by + pad / 2) / G }
    }
    return true
  }
  const total = area.reduce((a, b) => a + b, 0); let lo = 0, hi = G / Math.sqrt(total); for (let q = 0; q < 14; q++) { const m = (lo + hi) / 2; if (lay(m)) lo = m; else hi = m }
  const uv = new Float32Array(from.length * 2); lay(lo, uv)
  return { from, idx: out, uv, charts: boxes.length, used: (total * lo * lo) / (G * G) }
}
