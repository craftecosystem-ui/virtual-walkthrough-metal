export const level = (b: Float32Array, from = 0, to = b.length) => { let s = 0; for (let i = from; i < to; i++) s += b[i] * b[i]; return Math.sqrt(s / Math.max(1, to - from)) }
export const top = (b: Float32Array) => b.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
export function power(b: Float32Array, hz: number, rate: number, from = 0, n = b.length - from): number {
  const w = (2 * Math.PI * hz) / rate, c = 2 * Math.cos(w); let a = 0, z = 0
  for (let i = 0; i < n; i++) { const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)), s = b[from + i] * h + c * a - z; z = a; a = s }
  return Math.sqrt(Math.max(0, a * a + z * z - c * a * z)) * (4 / n)
}
export function strongest(b: Float32Array, lo: number, hi: number, rate: number, from: number, n: number): number {
  let best = 0, at = 0; const d = rate / n / 4
  for (let f = lo; f <= hi; f += d) { const p = power(b, f, rate, from, n); if (p > best) { best = p; at = f } }
  return at
}
export function falls(b: Float32Array, rate: number, by = 20): number {
  const w = Math.round(rate * 0.012), e: number[] = []; for (let i = 0; i + w <= b.length; i += w) e.push(level(b, i, i + w))
  const m = Math.max(...e), k = e.indexOf(m), i = e.findIndex((v, j) => j > k && v < m * 10 ** (-by / 20)); return ((i < 0 ? e.length : i) - k) * (w / rate)
}
export const whole = (b: Float32Array) => b.length > 0 && b.every(Number.isFinite) && top(b) < 1 && Math.abs(b[0]) < 0.02 && Math.abs(b[b.length - 1]) < 0.002
