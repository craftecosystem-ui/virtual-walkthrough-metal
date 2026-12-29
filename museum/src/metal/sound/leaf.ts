/** The gates of the gong, made here and not recorded: a heavy leaf of bronze that runs on its pins, its latch, and the soft knock with which it comes to rest. Plain numbers, so that they can be made, tested and listened to without a browser. */
type Mode = readonly [hertz: number, seconds: number, loud: number]
const TAU = Math.PI * 2

/** Tones that ring from one blow and die away. `soft`: seconds the blow takes; a longer one wakes fewer high tones. */
function blow(d: Float32Array, rate: number, at: number, loud: number, soft: number, modes: readonly Mode[], R: () => number) {
  const from = Math.max(0, Math.floor(at * rate))
  for (const [f, long, a] of modes) {
    const k = loud * a * Math.exp(-((f * soft) ** 2) * 1.6), hz = f * (0.994 + 0.012 * R()), ph = R() * 0.6, n = Math.min(d.length - from, Math.ceil(long * 5 * rate)); if (k < 1e-5) continue
    for (let i = 0; i < n; i++) { const t = i / rate; d[from + i] += k * Math.sin(TAU * hz * t + ph) * Math.exp(-t / long) * Math.min(1, t / Math.max(0.0008, soft)) }
  }
}
/** What rings only while it is rubbed: noise through one narrow band. */
function rub(d: Float32Array, x: Float32Array, rate: number, f: number, q: number, loud: number) {
  const w = (TAU * f) / rate, al = Math.sin(w) / (2 * q), a0 = 1 + al, b = al / a0, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - al) / a0, k = loud * Math.sqrt(q * (rate / 24000)) * (24000 / rate) ** 0.5; let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) { const y = b * (x[i] - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; d[i] += y * k }
}
function level(d: Float32Array<ArrayBuffer>, peak: number, out: number, rate: number) { let p = 0; for (const v of d) p = Math.max(p, Math.abs(v)); const n = Math.floor(out * rate); for (let i = 0; i < d.length; i++) d[i] *= (peak / (p || 1)) * Math.min(1, (d.length - i) / n); return d }

const LATCH: readonly Mode[] = [[238, 0.05, 1], [612, 0.045, 0.8], [1190, 0.05, 0.75], [1935, 0.04, 0.5], [2870, 0.028, 0.32], [4150, 0.018, 0.16]]
/** A plate of bronze, 2.4 m wide, held at both sides: low, close tones that do not fit one another. */
const PLATE: readonly Mode[] = [[61, 0.12, 0.8], [88, 0.15, 0.8], [139, 0.22, 0.7], [217, 0.4, 0.62], [331, 0.62, 0.5], [468, 0.58, 0.34], [702, 0.42, 0.2], [1018, 0.3, 0.11], [1493, 0.2, 0.05]]

/** The latch springs, and the leaf runs, as long as it moves. */
export function leafGoes(rate: number, open: boolean, seconds: number, R: () => number = Math.random): Float32Array<ArrayBuffer> {
  const n = Math.ceil((seconds + 0.25) * rate), d = new Float32Array(n), x = new Float32Array(n)
  let slow = 0, grain = 0; const a = 1 - Math.exp((-TAU * 9) / rate), b = 1 - Math.exp((-TAU * 55) / rate)
  // bronze on bronze does not hiss, it catches and lets go: many small blows, close together, that swell and thin out
  let next = 0
  for (let i = 0; i < n; i++) {
    const t = i / rate, run = Math.min(1, Math.max(0, (t - 0.1) / 0.22)) * Math.min(1, Math.max(0, (seconds + 0.02 - t) / 0.16)); slow += (R() * 2 - 1 - slow) * a; grain += (R() * 2 - 1 - grain) * b
    const lump = Math.max(0.08, 0.5 + slow * 16 + grain * 4); x[i] = (R() * 2 - 1) * 0.1 * run * lump; if (t >= next) { x[i] += (R() < 0.5 ? -1 : 1) * (0.3 + 0.7 * R()) * run * run * lump * 5 * Math.sqrt(rate / 24000); next = t + (0.0016 + 0.009 * R() * R()) }
  }
  for (const [f, q, k] of [[88, 4, 1], [139, 8, 1], [217, 22, 0.95], [331, 40, 0.8], [468, 48, 0.6], [702, 48, 0.42], [1018, 40, 0.26], [1493, 26, 0.15], [2240, 12, 0.07]] as const) rub(d, x, rate, f * (open ? 0.96 : 1.03), q, k)
  // the pins pass the joints of their guide, never quite evenly
  for (let t = 0.2 + 0.05 * R(); t < seconds - 0.12; t += 0.13 + 0.09 * R()) blow(d, rate, t, 0.07 + 0.07 * R(), 0.0016, PLATE, R)
  blow(d, rate, 0.004, 0.34, 0.0002, LATCH, R); blow(d, rate, 0.06, 0.2, 0.0004, LATCH, R); blow(d, rate, 0.075, 0.3, 0.003, PLATE, R)
  return level(d, 0.7, 0.12, rate)
}
/** It comes to rest: a soft knock, low and heavy; when it has closed, the latch falls in after it. */
export function leafRests(rate: number, open: boolean, R: () => number = Math.random): Float32Array<ArrayBuffer> {
  const d = new Float32Array(Math.ceil(1.7 * rate)); blow(d, rate, 0.002, 1, open ? 0.0016 : 0.0013, PLATE, R); blow(d, rate, 0.085, 0.24, 0.002, PLATE, R)
  if (!open) { blow(d, rate, 0.16, 0.13, 0.0003, LATCH, R); blow(d, rate, 0.205, 0.07, 0.0005, LATCH, R) }
  return level(d, 0.8, 0.4, rate)
}
