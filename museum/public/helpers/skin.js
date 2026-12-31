'use strict'

const Skin = (() => {
  const STEPS = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64]
  const NEAREST = new Uint8Array(65)
  for (let i = 0; i <= 64; i++) { let best = 0; for (let k = 1; k < 16; k++) if (Math.abs(STEPS[k] - i) < Math.abs(STEPS[best] - i)) best = k; NEAREST[i] = best }
  const px = new Float32Array(64), pick = new Uint8Array(16), kept = new Uint8Array(16), ends = new Int32Array(8), held = new Int32Array(8), line = new Float32Array(4), mid = new Float32Array(4)

  const settle = (n, solid) => {
    for (let c = 0; c < 4; c++) for (let e = 0; e < 2; e++) {
      const v = c < n ? Math.min(255, Math.max(0, e ? high[c] : low[c])) : 255
      ends[c + e * 4] = solid ? Math.min(127, Math.max(0, Math.round((v - 1) / 2))) * 2 + 1 : v
    }
    if (solid) { ends[3] = 255; ends[7] = 255; return }
    for (let e = 0; e < 2; e++) {
      let best = 1e9, bit = 0
      for (let p = 0; p < 2; p++) { let s = 0; for (let c = 0; c < 4; c++) { const v = ends[c + e * 4], q = Math.min(127, Math.max(0, Math.round((v - p) / 2))) * 2 + p; s += (q - v) * (q - v) } if (s < best) { best = s; bit = p } }
      for (let c = 0; c < 4; c++) ends[c + e * 4] = Math.min(127, Math.max(0, Math.round((ends[c + e * 4] - bit) / 2))) * 2 + bit
    }
  }
  const low = new Float32Array(4), high = new Float32Array(4)

  const choose = (n) => {
    let dd = 0
    for (let c = 0; c < n; c++) { line[c] = ends[c + 4] - ends[c]; dd += line[c] * line[c] }
    let off = 0
    const k = dd > 0 ? 64 / dd : 0
    for (let i = 0; i < 16; i++) {
      let t = 0
      for (let c = 0; c < n; c++) t += (px[i * 4 + c] - ends[c]) * line[c]
      const s = Math.min(64, Math.max(0, Math.round(t * k))), j = NEAREST[s], w = STEPS[j]
      pick[i] = j
      for (let c = 0; c < n; c++) { const v = ((64 - w) * ends[c] + w * ends[c + 4] + 32) >> 6, d = v - px[i * 4 + c]; off += d * d }
    }
    return off
  }

  const better = (n) => {
    let aa = 0, ab = 0, bb = 0
    const ax = [0, 0, 0, 0], bx = [0, 0, 0, 0]
    for (let i = 0; i < 16; i++) {
      const b = STEPS[pick[i]] / 64, a = 1 - b
      aa += a * a; ab += a * b; bb += b * b
      for (let c = 0; c < n; c++) { ax[c] += a * px[i * 4 + c]; bx[c] += b * px[i * 4 + c] }
    }
    const det = aa * bb - ab * ab
    if (Math.abs(det) < 1e-6) return false
    for (let c = 0; c < n; c++) { low[c] = (ax[c] * bb - bx[c] * ab) / det; high[c] = (bx[c] * aa - ax[c] * ab) / det }
    return true
  }

  const colourBlock = (out, o, n, solid) => {
    let same = true
    for (let i = 1; i < 16 && same; i++) for (let c = 0; c < n; c++) if (px[i * 4 + c] !== px[c]) { same = false; break }
    if (same) for (let c = 0; c < n; c++) { low[c] = px[c]; high[c] = px[c] }
    else {
      for (let c = 0; c < n; c++) { let s = 0; for (let i = 0; i < 16; i++) s += px[i * 4 + c]; mid[c] = s / 16 }
      let c00 = 0, c01 = 0, c02 = 0, c03 = 0, c11 = 0, c12 = 0, c13 = 0, c22 = 0, c23 = 0, c33 = 0
      for (let i = 0; i < 16; i++) {
        const r = px[i * 4] - mid[0], g = px[i * 4 + 1] - mid[1], b = px[i * 4 + 2] - mid[2], a = n > 3 ? px[i * 4 + 3] - mid[3] : 0
        c00 += r * r; c01 += r * g; c02 += r * b; c03 += r * a; c11 += g * g; c12 += g * b; c13 += g * a; c22 += b * b; c23 += b * a; c33 += a * a
      }
      let x = c00, y = c01, z = c02, w = c03
      if (c11 > c00 && c11 >= c22 && c11 >= c33) { x = c01; y = c11; z = c12; w = c13 } else if (c22 > c00 && c22 >= c33) { x = c02; y = c12; z = c22; w = c23 } else if (c33 > c00) { x = c03; y = c13; z = c23; w = c33 }
      for (let k = 0; k < 4; k++) {
        const X = c00 * x + c01 * y + c02 * z + c03 * w, Y = c01 * x + c11 * y + c12 * z + c13 * w, Z = c02 * x + c12 * y + c22 * z + c23 * w, W = c03 * x + c13 * y + c23 * z + c33 * w
        const m = 1 / (Math.sqrt(X * X + Y * Y + Z * Z + W * W) || 1); x = X * m; y = Y * m; z = Z * m; w = W * m
      }
      let from = 1e9, to = -1e9
      for (let i = 0; i < 16; i++) { const t = (px[i * 4] - mid[0]) * x + (px[i * 4 + 1] - mid[1]) * y + (px[i * 4 + 2] - mid[2]) * z + (n > 3 ? (px[i * 4 + 3] - mid[3]) * w : 0); if (t < from) from = t; if (t > to) to = t }
      line[0] = x; line[1] = y; line[2] = z; line[3] = w
      for (let c = 0; c < n; c++) { low[c] = mid[c] + line[c] * from; high[c] = mid[c] + line[c] * to }
    }
    settle(n, solid)
    let off = choose(n)
    if (!same && off > 24) {
      for (let k = 0; k < 2; k++) {
        held.set(ends); kept.set(pick)
        if (!better(n)) break
        settle(n, solid)
        const now = choose(n)
        if (now >= off) { ends.set(held); pick.set(kept); break }
        off = now
      }
    }
    if (pick[0] > 7) { for (let c = 0; c < 4; c++) { const t = ends[c]; ends[c] = ends[c + 4]; ends[c + 4] = t } for (let i = 0; i < 16; i++) pick[i] = 15 - pick[i] }
    const r0 = ends[0] >> 1, r1 = ends[4] >> 1, g0 = ends[1] >> 1, g1 = ends[5] >> 1, b0 = ends[2] >> 1, b1 = ends[6] >> 1, a0 = ends[3] >> 1, a1 = ends[7] >> 1, p0 = ends[0] & 1, p1 = ends[4] & 1
    out[o] = (0x40 | (r0 << 7) | (r1 << 14) | (g0 << 21) | (g1 << 28)) >>> 0
    out[o + 1] = ((g1 >>> 4) | (b0 << 3) | (b1 << 10) | (a0 << 17) | (a1 << 24) | (p0 << 31)) >>> 0
    let lowBits = p1 | (pick[0] << 1), at = 4
    for (let i = 1; i < 8; i++) { lowBits |= pick[i] << at; at += 4 }
    out[o + 2] = lowBits >>> 0
    let highBits = 0
    for (let i = 8; i < 16; i++) highBits |= pick[i] << ((i - 8) * 4)
    out[o + 3] = highBits >>> 0
  }

  const vals = new Int32Array(16), codes = new Uint8Array(16), other = new Uint8Array(16)
  const oneBlock = (out, o, src, at, w, stepX, stepY) => {
    let lo = 255, hi = 0, low2 = 255, high2 = 0
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = src[at + stepY[y] * w + stepX[x]]; vals[y * 4 + x] = v; if (v < lo) lo = v; if (v > hi) hi = v; if (v > 2 && v < 253) { if (v < low2) low2 = v; if (v > high2) high2 = v } }
    if (hi === lo) { out[o] = hi; out[o + 1] = lo; out[o + 2] = out[o + 3] = out[o + 4] = out[o + 5] = out[o + 6] = out[o + 7] = 0; return }
    const k = 7 / (hi - lo), step = (hi - lo) / 7; let use = codes, a = 0, b = 0, off = 0, e0 = hi, e1 = lo
    for (let i = 0; i < 16; i++) { const s = Math.round((hi - vals[i]) * k), d = hi - s * step - vals[i]; off += d * d; codes[i] = s === 0 ? 0 : s === 7 ? 1 : s + 1 }
    if ((lo <= 2 || hi >= 253) && off > 8) {
      const flat = high2 < low2; if (flat) { low2 = 0; high2 = 0 }
      const q = high2 > low2 ? 5 / (high2 - low2) : 0, wide = (high2 - low2) / 5; let now = 0
      for (let i = 0; i < 16; i++) { const v = vals[i]; if (v <= 2) { other[i] = 6; now += v * v } else if (v >= 253) { other[i] = 7; now += (255 - v) * (255 - v) } else { const s = Math.round((v - low2) * q), d = low2 + s * wide - v; now += d * d; other[i] = s === 0 ? 0 : s === 5 ? 1 : s + 1 } }
      if (now < off) { use = other; e0 = low2; e1 = high2 }
    }
    out[o] = e0; out[o + 1] = e1
    for (let i = 0; i < 8; i++) { a |= use[i] << (i * 3); b |= use[i + 8] << (i * 3) }
    out[o + 2] = a & 255; out[o + 3] = (a >> 8) & 255; out[o + 4] = (a >> 16) & 255; out[o + 5] = b & 255; out[o + 6] = (b >> 8) & 255; out[o + 7] = (b >> 16) & 255
  }

  const IN = [0, 1, 2, 3], inside = (n, room) => (room >= 4 ? IN : IN.map((i) => Math.min(room - 1, i)))
  const colour = (rgba, w, h, bw, out, row, alpha) => {
    const n = alpha ? 4 : 3
    for (let by = 0; by * 4 < h; by++) {
      const sy = inside(4, h - by * 4)
      for (let bx = 0; bx * 4 < bw; bx++) {
        const sx = inside(4, bw - bx * 4)
        for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const i = ((by * 4 + sy[y]) * w + bx * 4 + sx[x]) * 4, j = (y * 4 + x) * 4; px[j] = rgba[i]; px[j + 1] = rgba[i + 1]; px[j + 2] = rgba[i + 2]; px[j + 3] = alpha ? alpha[(by * 4 + sy[y]) * w + bx * 4 + sx[x]] : 255 }
        colourBlock(out, ((row + by) * Math.ceil(bw / 4) + bx) * 4, n, !alpha)
      }
    }
  }
  const pair = (one, two, w, h, bw, out, row) => {
    const wide = Math.ceil(bw / 4)
    for (let by = 0; by * 4 < h; by++) {
      const sy = inside(4, h - by * 4)
      for (let bx = 0; bx * 4 < bw; bx++) { const sx = inside(4, bw - bx * 4), o = ((row + by) * wide + bx) * 16, at = by * 4 * w + bx * 4; oneBlock(out, o, one, at, w, sx, sy); oneBlock(out, o + 8, two, at, w, sx, sy) }
    }
  }
  return { colour, pair }
})()

if (typeof module !== 'undefined') module.exports = Skin

if (typeof importScripts === 'function') {
  const ROWS = 256
  let board = null
  const picture = async (bytes) => createImageBitmap(new Blob([bytes], { type: 'image/avif' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const strip = (bitmap, x, y, w, h) => {
    if (!board || board.canvas.width < w || board.canvas.height < h) board = new OffscreenCanvas(Math.max(w, board?.canvas.width ?? 0), Math.max(h, board?.canvas.height ?? 0)).getContext('2d', { willReadFrequently: true, alpha: false })
    board.globalCompositeOperation = 'copy'
    board.drawImage(bitmap, x, y, w, h, 0, 0, w, h)
    return board.getImageData(0, 0, w, h).data
  }
  const grey = (rgba, into) => { for (let i = 0, j = 0; j < into.length; i += 4, j++) into[j] = rgba[i]; return into }
  const layers = (part) => { const all = []; let w = part.w, h = part.h, y = 0; for (;;) { all.push({ w, h, y }); if (part.one || (w === 1 && h === 1)) break; y += h; w = Math.max(1, w >> 1); h = Math.max(1, h >> 1) } return all }

  const make = async (file, map, most) => {
    const all = []
    for (const part of map.parts) {
      const wanted = layers(part).filter((l) => !most || l.w <= most); if (!wanted.length) continue
      const bits = await Promise.all(part.pictures.map(([at, size]) => picture(new Uint8Array(file, at, size))))
      for (const l of wanted) {
        const wide = Math.ceil(l.w / 4), high = Math.ceil(l.h / 4), out = new Uint8Array(wide * high * 16), words = new Uint32Array(out.buffer)
        for (let y = 0; y < l.h; y += ROWS) {
          const n = Math.min(ROWS, l.h - y), first = strip(bits[0], 0, l.y + y, l.w, n)
          if (map.kind === 'colour') { const own = bits[1] ? new Uint8ClampedArray(first) : first; Skin.colour(own, l.w, n, l.w, words, y / 4, bits[1] ? grey(strip(bits[1], 0, l.y + y, l.w, n), new Uint8Array(l.w * n)) : null) }
          else { const a = grey(first, new Uint8Array(l.w * n)), b = grey(strip(bits[1], 0, l.y + y, l.w, n), new Uint8Array(l.w * n)); Skin.pair(a, b, l.w, n, l.w, out, y / 4) }
        }
        all.push({ data: out, width: l.w, height: l.h })
      }
      for (const b of bits) b.close()
    }
    return all
  }

  /** As in src/metal/engine/again.ts: what is lost on the way, or goes silent, is asked for again up to three times, past every store. */
  const PAUSES = [400, 1200, 3000], SILENT = 45000, PATIENCE = 3000
  /** That bytes are coming is told a few times a second: else the museum takes the line for idle. Without a number, so that a page of an older day passes it over. */
  let told = 0
  let much = 0
  /** Of each picture on its way how much of its files is here, 0 to 1: a cover counts it. */
  const parts = new Map()
  const heard = (far, n) => { much += n; const t = performance.now(); if (t - told > 250) { told = t; postMessage({ heard: true, far, came: much, parts: [...parts] }); much = 0 } }
  /** Those that are asked for at the store just now, to be turned to the site when the page finds that it does not answer. */
  const first = new Set()
  const once = async (f, past, cut, far, tell) => {
    const stop = new AbortController(), off = () => stop.abort(); let bell = 0, doubt = 0, since = performance.now(); if (cut.aborted) off(); cut.addEventListener('abort', off, { once: true }); /* nothing is broken off at the store for a silence: the page is told, hears the other files as well, and says when to turn to the site */ const asks = () => { postMessage({ doubt: true, still: performance.now() - since }); doubt = setTimeout(asks, PATIENCE) }, wait = () => { since = performance.now(); clearTimeout(bell); clearTimeout(doubt); if (far) doubt = setTimeout(asks, PATIENCE); else bell = setTimeout(() => stop.abort(), SILENT) }; wait(); if (far) first.add(off)
    try {
      const r = await fetch(f, past ? { signal: stop.signal, cache: 'reload' } : { signal: stop.signal }); wait(); if (!r.ok) throw Object.assign(new Error(`${f}: ${r.status}`), { status: r.status, gone: r.status < 500 && r.status !== 408 && r.status !== 429 })
      const all = [], from = r.body.getReader(), whole = Number(r.headers.get('content-length')) || 0; let long = 0; for (;;) { const { done, value } = await from.read(); if (done) break; wait(); long += value.length; if (whole) tell?.(Math.min(1, long / whole)); heard(Boolean(far), value.length); all.push(value) }
      return await new Blob(all).arrayBuffer()
    } catch (e) { e = e instanceof Error ? e : new Error(String(e)); if (far && !cut.aborted && !e.gone) postMessage({ doubt: true }); throw e } finally { clearTimeout(bell); clearTimeout(doubt); first.delete(off); cut.removeEventListener('abort', off) }
  }
  /** `f` is the store's address, asked once; `own` the site's, asked in the same breath if that fails (src/metal/engine/direct.ts). */
  const asked = async (f, own, cut, tell) => { if (f !== own) try { return await once(f, false, cut, true, tell) } catch (e) { if (cut.aborted) throw e } for (let k = 0; ; k++) try { return await once(own, k > 0, cut, false, tell) } catch (e) { if (cut.aborted || e.gone || k >= PAUSES.length) throw e; await new Promise((ok) => setTimeout(ok, PAUSES[k] * (1 + 0.3 * Math.random()))) } }

  /** One picture is made at a time; the next one is fetched meanwhile. */
  let turn = Promise.resolve()
  /** The pictures whose files are still on their way: they may be broken off when another room goes first. */
  const cuts = new Map()
  self.onmessage = async ({ data }) => {
    if (data.ask) { postMessage({ up: true, can: typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function' }); return }
    if (data.turn) { for (const f of [...first]) f(); return }
    if (data.stop) { cuts.get(data.n)?.abort(); return }
    let done = () => {}; const cut = new AbortController(); cuts.set(data.n, cut)
    try {
      const t = performance.now(), here = data.files.map(() => 0), files = await Promise.all(data.files.map((f, i) => asked(f, data.own?.[i] ?? f, cut.signal, (k) => { here[i] = k; parts.set(data.n, here.reduce((a, b) => a + b, 0) / here.length) }))).finally(() => { cuts.delete(data.n); parts.delete(data.n) }), t0 = performance.now(), before = turn; turn = new Promise((ok) => { done = ok }); await before; const t1 = performance.now()
      let levels = [], kind = ''
      for (const f of files) {
        const long = new DataView(f).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(f, 4, long)))
        kind = head.kind; levels.push(...await make(f, { kind, parts: head.parts.map((p) => ({ ...p, pictures: p.pictures.map(([a, s]) => [a + 4 + long, s]) })) }, data.most))
      }
      levels = levels.sort((a, b) => b.width * b.height - a.width * a.height)
      postMessage({ n: data.n, kind, levels, took: [t0 - t, performance.now() - t1] }, levels.map((x) => x.data.buffer))
    } catch (e) { postMessage({ n: data.n, bad: String(e?.message ?? e) }) } finally { done() }
  }
}
