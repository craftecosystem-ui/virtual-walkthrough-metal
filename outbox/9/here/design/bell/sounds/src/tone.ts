export const RATE = 24000
export type Rnd = () => number
export const seeded = (s: number): Rnd => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

export interface Partial { hz: number; gain: number; t60: number; phase?: number }

export function ring(out: Float32Array, partials: readonly Partial[], from = 0, rate = RATE): Float32Array {
  for (const p of partials) {
    if (p.hz <= 0 || p.hz > rate * 0.45) continue
    const w = (2 * Math.PI * p.hz) / rate, k = 10 ** (-3 / (p.t60 * rate)), c = k * Math.cos(w), s = k * Math.sin(w), n = Math.min(out.length, from + Math.ceil(p.t60 * rate * 1.4))
    let x = p.gain * Math.cos(p.phase ?? -Math.PI / 2), y = p.gain * Math.sin(p.phase ?? -Math.PI / 2)
    for (let i = from; i < n; i++) { out[i] += x; const q = x * c - y * s; y = x * s + y * c; x = q }
  }
  return out
}

export function hiss(out: Float32Array, rnd: Rnd, o: { from?: number; gain: number; rise: number; fall: number; low: number; high: number }, rate = RATE): Float32Array {
  const a = 1 - Math.exp((-2 * Math.PI * o.high) / rate), b = 1 - Math.exp((-2 * Math.PI * o.low) / rate), i0 = Math.round((o.from ?? 0) * rate), n = Math.min(out.length, i0 + Math.ceil((o.rise + o.fall * 7) * rate))
  let h1 = 0, h2 = 0, l = 0
  for (let i = i0; i < n; i++) { const t = (i - i0) / rate, e = t < o.rise ? t / o.rise : Math.exp(-(t - o.rise) / o.fall); h1 += a * (rnd() * 2 - 1 - h1); h2 += a * (h1 - h2); l += b * (h2 - l); out[i] += o.gain * e * (h2 - l) }
  return out
}

export function finish(out: Float32Array, peak: number, tail = 0.15, rate = RATE): Float32Array {
  let m = 0, mean = 0; for (const v of out) mean += v; mean /= out.length || 1
  const n = Math.min(out.length, Math.round(tail * rate)), a = Math.min(out.length, Math.round(0.0008 * rate))
  for (let i = 0; i < out.length; i++) { let v = out[i] - mean; if (i < a) v *= i / a; const left = out.length - 1 - i; if (left < n) v *= Math.sin((Math.PI / 2) * (left / n)) ** 2; out[i] = v; m = Math.max(m, Math.abs(v)) }
  if (m > 0) for (let i = 0; i < out.length; i++) out[i] *= peak / m
  return out
}
export const blank = (seconds: number, rate = RATE) => new Float32Array(Math.ceil(seconds * rate))
