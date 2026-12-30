/** The gates of the gong, made here and not recorded: the soft knock with which a heavy leaf of bronze comes to rest, and its latch. While it runs it is silent: its running on its pins was heard as a rattle over the stroke of the gong, which begins in the same moment. Plain numbers, so that they can be made, tested and listened to without a browser. */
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
function level(d: Float32Array<ArrayBuffer>, peak: number, out: number, rate: number) { let p = 0; for (const v of d) p = Math.max(p, Math.abs(v)); const n = Math.floor(out * rate); for (let i = 0; i < d.length; i++) d[i] *= (peak / (p || 1)) * Math.min(1, (d.length - i) / n); return d }

const LATCH: readonly Mode[] = [[238, 0.05, 1], [612, 0.045, 0.8], [1190, 0.05, 0.75], [1935, 0.04, 0.5], [2870, 0.028, 0.32], [4150, 0.018, 0.16]]
/** A plate of bronze, 2.4 m wide, held at both sides: low, close tones that do not fit one another. */
const PLATE: readonly Mode[] = [[61, 0.12, 0.8], [88, 0.15, 0.8], [139, 0.22, 0.7], [217, 0.4, 0.62], [331, 0.62, 0.5], [468, 0.58, 0.34], [702, 0.42, 0.2], [1018, 0.3, 0.11], [1493, 0.2, 0.05]]

/** It comes to rest: a soft knock, low and heavy; when it has closed, the latch falls in after it. */
export function leafRests(rate: number, open: boolean, R: () => number = Math.random): Float32Array<ArrayBuffer> {
  const d = new Float32Array(Math.ceil(1.7 * rate)); blow(d, rate, 0.002, 1, open ? 0.0016 : 0.0013, PLATE, R); blow(d, rate, 0.085, 0.24, 0.002, PLATE, R)
  if (!open) { blow(d, rate, 0.16, 0.13, 0.0003, LATCH, R); blow(d, rate, 0.205, 0.07, 0.0005, LATCH, R) }
  return level(d, 0.8, 0.4, rate)
}
