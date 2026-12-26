import zlib from 'node:zlib'
import { fullBlocks } from './kit.mjs'

const NEAR = 0.05, FACES = [[0, 0, -1], [0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]].map((f) => { const u = f[1] ? [0, 0, 1] : [0, 1, 0]; return [[f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]], u, f] })
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t)

export function finest(parts, eyes, wide, tall, lines = 1080, fov = 60) {
  const S = Math.ceil(lines / Math.tan((fov * Math.PI) / 360)), F = S / 2, nx = wide / 4, ny = tall / 4, need = new Uint8Array(nx * ny), Z = new Float32Array(S * S), I = new Int32Array(S * S)
  for (const eye of eyes) for (const [R, U, D] of FACES) {
    Z.fill(0); I.fill(-1); const planes = []
    for (const { at, uv, index } of parts) for (let t = 0; t < index.length; t += 3) {
      const v = [0, 1, 2].map((j) => { const i = index[t + j], q = [at[i * 3] - eye[0], at[i * 3 + 1] - eye[1], at[i * 3 + 2] - eye[2]]; return [dot(q, R), dot(q, U), dot(q, D), uv[i * 2] * wide, uv[i * 2 + 1] * tall, ...q] })
      const a = v[0].slice(5), x = v[1].slice(5).map((c, i) => c - a[i]), y = v[2].slice(5).map((c, i) => c - a[i]); if ((x[1] * y[2] - x[2] * y[1]) * a[0] + (x[2] * y[0] - x[0] * y[2]) * a[1] + (x[0] * y[1] - x[1] * y[0]) * a[2] >= 0) continue
      const poly = []; for (let i = 0; i < 3; i++) { const A = v[i], C = v[(i + 1) % 3]; if (A[2] >= NEAR) poly.push(A); if (A[2] >= NEAR !== C[2] >= NEAR) poly.push(mix(A, C, (NEAR - A[2]) / (C[2] - A[2]))) }
      for (let i = 1; i + 1 < poly.length; i++) {
        const [A, C, E] = [poly[0], poly[i], poly[i + 1]].map((c) => { const w = 1 / c[2]; return [F + F * c[0] * w, F + F * c[1] * w, w, c[3] * w, c[4] * w] }), ar = (C[0] - A[0]) * (E[1] - A[1]) - (C[1] - A[1]) * (E[0] - A[0]); if (Math.abs(ar) < 1e-9) continue
        const span = (k) => [Math.max(0, Math.ceil(Math.min(A[k], C[k], E[k]) - 0.5)), Math.min(S - 1, Math.floor(Math.max(A[k], C[k], E[k]) - 0.5))], [x0, x1] = span(0), [y0, y1] = span(1); if (x1 < x0 || y1 < y0) continue
        const g = [2, 3, 4].map((h) => { const gx = ((C[h] - A[h]) * (E[1] - A[1]) - (E[h] - A[h]) * (C[1] - A[1])) / ar, gy = ((E[h] - A[h]) * (C[0] - A[0]) - (C[h] - A[h]) * (E[0] - A[0])) / ar; return [A[h] - gx * A[0] - gy * A[1], gx, gy] }), s = Math.sign(ar), id = planes.length; let used = false
        for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) {
          const px = X + 0.5, py = Y + 0.5; if (s * ((C[0] - A[0]) * (py - A[1]) - (C[1] - A[1]) * (px - A[0])) < 0 || s * ((E[0] - C[0]) * (py - C[1]) - (E[1] - C[1]) * (px - C[0])) < 0 || s * ((A[0] - E[0]) * (py - E[1]) - (A[1] - E[1]) * (px - E[0])) < 0) continue
          const w = g[0][0] + g[0][1] * px + g[0][2] * py, j = Y * S + X; if (w > Z[j]) { Z[j] = w; I[j] = id; used = true }
        }
        if (used) planes.push(g)
      }
    }
    for (let Y = 0; Y < S; Y++) for (let X = 0; X < S; X++) {
      const id = I[Y * S + X]; if (id < 0) continue
      const [d, a, b] = planes[id], px = X + 0.5, py = Y + 0.5, w = d[0] + d[1] * px + d[2] * py, u = (a[0] + a[1] * px + a[2] * py) / w, v = (b[0] + b[1] * px + b[2] * py) / w
      if (Math.max(Math.hypot(a[1] - u * d[1], b[1] - v * d[1]), Math.hypot(a[2] - u * d[2], b[2] - v * d[2])) / w >= 2) continue
      for (let q = -1; q <= 1; q += 2) for (let r = -1; r <= 1; r += 2) need[Math.min(ny - 1, Math.max(0, (v + q) >> 2)) * nx + Math.min(nx - 1, Math.max(0, (u + r) >> 2))] = 1
    }
  }
  return need
}

export function partOf(file, need, wide, tall, tile = 4) {
  const blocks = fullBlocks(file), nx = wide / 4, tx = nx / tile, ty = tall / 4 / tile, mask = new Uint8Array(tx * ty), kept = []
  for (let y = 0; y < ty; y++) for (let x = 0; x < tx; x++) {
    let on = 0; for (let j = 0; j < tile && !on; j++) for (let i = 0; i < tile; i++) on |= need[(y * tile + j) * nx + x * tile + i]
    if (!on) continue; mask[y * tx + x] = 255; for (let j = 0; j < tile; j++) { const o = ((y * tile + j) * nx + x * tile) * 16; kept.push(blocks.subarray(o, o + tile * 16)) }
  }
  const head = Buffer.alloc(24); head.write('PART', 0, 'latin1'); for (const [i, n] of [1, wide, tall, tile, kept.length / tile].entries()) head.writeUInt32LE(n, 4 + i * 4)
  const body = zlib.zstdCompressSync(Buffer.concat([mask, ...kept]), { params: { [zlib.constants.ZSTD_c_compressionLevel]: 19 } }); return Buffer.concat([head, body])
}

export function readPart(b) {
  if (b.toString('latin1', 0, 4) !== 'PART') throw new Error('not a part of a picture')
  const [, wide, tall, tile, count] = [0, 1, 2, 3, 4].map((i) => b.readUInt32LE(4 + i * 4)), all = zlib.zstdDecompressSync(b.subarray(24)), n = (wide / 4 / tile) * (tall / 4 / tile); return { wide, tall, tile, count, mask: all.subarray(0, n), blocks: all.subarray(n) }
}
