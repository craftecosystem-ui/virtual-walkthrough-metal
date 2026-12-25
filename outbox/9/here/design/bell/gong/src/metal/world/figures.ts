import table from './figures.json'

export interface Mode { n: number; circles: number; hz: number; mass: number; w: number[] }
export const TABLE = { inner: table.inner, outer: table.outer, samples: table.samples }
export const MODES: readonly Mode[] = table.modes
export const LOSS = 0.02, SHOWN = 4
export const SANDY = { from: 1.77, to: 4.27 }

export function answer(hz: number, modes = MODES): Float64Array {
  const re = new Float64Array(modes.length), im = new Float64Array(modes.length); let a = 0, b = 0
  modes.forEach((m, k) => { const d = m.hz * m.hz - hz * hz, l = LOSS * m.hz * hz, q = (d * d + l * l) * m.mass; re[k] = d / q; im[k] = -l / q; a += re[k] * re[k] - im[k] * im[k]; b += 2 * re[k] * im[k] })
  const turn = Math.atan2(b, a) / 2, c = Math.cos(turn), s = Math.sin(turn), out = new Float64Array(modes.length); let sum = 0
  for (let k = 0; k < out.length; k++) { out[k] = re[k] * c + im[k] * s; sum += out[k] * out[k] }
  const g = 1 / Math.sqrt(sum || 1); for (let k = 0; k < out.length; k++) out[k] *= g
  return out
}

export interface Line { k: number; n: number; size: number; turn: number }
export class Sand {
  heap = 1
  loose = 0
  readonly x: Float64Array
  readonly y: Float64Array
  private wantX: Float64Array
  private wantY: Float64Array
  constructor(hz: number, side = Math.PI / 2) { this.x = new Float64Array(MODES.length); this.y = new Float64Array(MODES.length); this.wantX = this.x.slice(); this.wantY = this.y.slice(); this.aim(hz, side); this.x.set(this.wantX); this.y.set(this.wantY) }
  private aim(hz: number, side: number) {
    const c = answer(hz); let dot = 0; MODES.forEach((m, k) => { this.wantX[k] = c[k] * Math.cos(m.n * side); this.wantY[k] = c[k] * Math.sin(m.n * side); dot += this.wantX[k] * this.x[k] + this.wantY[k] * this.y[k] })
    if (dot < 0) for (let k = 0; k < c.length; k++) { this.wantX[k] *= -1; this.wantY[k] *= -1 }
  }
  step(dt: number, hz: number, side: number, push: number) {
    const p = Math.min(1, Math.max(0, push)); if (p < 0.01) return
    this.aim(hz, side); const g = 1 - Math.exp(-dt * 5 * p); let off = 0
    for (let k = 0; k < this.x.length; k++) { const a = this.wantX[k] - this.x[k], b = this.wantY[k] - this.y[k]; off += a * a + b * b; this.x[k] += a * g; this.y[k] += b * g }
    this.loose = Math.min(1, Math.sqrt(off)); const goal = 1 - 0.85 * Math.min(1, this.loose * 1.6)
    this.heap += (goal - this.heap) * (1 - Math.exp(-dt * (goal < this.heap ? 6 : 1.1) * p))
  }
  lines(): Line[] {
    const all = MODES.map((m, k) => ({ k, n: m.n, size: Math.hypot(this.x[k], this.y[k]), turn: m.n ? Math.atan2(this.y[k], this.x[k]) : 0, sign: m.n ? 1 : Math.sign(this.x[k]) || 1 })).sort((a, b) => b.size - a.size), least = all[SHOWN].size
    return all.slice(0, SHOWN).map(({ k, n, size, turn, sign }) => ({ k, n, size: (size - least) * sign, turn }))
  }
}
export function radial(k: number, r: number): number {
  const u = Math.min(1, Math.max(0, (r - TABLE.inner) / (TABLE.outer - TABLE.inner))) * (TABLE.samples - 1), i = Math.min(TABLE.samples - 2, Math.floor(u)), w = MODES[k].w; return w[i] + (w[i + 1] - w[i]) * (u - i)
}
export const height = (lines: readonly Line[], r: number, a: number) => lines.reduce((s, l) => s + l.size * radial(l.k, r) * Math.cos(l.n * a - l.turn), 0)
export const texels = (lines: readonly Line[]): Float32Array => { const out = new Float32Array(TABLE.samples * SHOWN); lines.forEach((l, c) => { for (let i = 0; i < TABLE.samples; i++) out[i * SHOWN + c] = l.size * MODES[l.k].w[i] }); return out }
export function lie(lines: readonly Line[], heap: number, r: number, a: number): number {
  if (r < SANDY.from || r > SANDY.to) return 0
  const h = 0.004, f = height(lines, r, a), gr = (height(lines, r + h, a) - height(lines, r - h, a)) / (2 * h), ga = (height(lines, r, a + h) - height(lines, r, a - h)) / (2 * h * r), d = Math.abs(f) / Math.max(Math.hypot(gr, ga), 0.25), wide = WIDE.heap / Math.max(heap, 0.15)
  return Math.exp(-((d / wide) ** 2)) * (0.25 + 0.75 * heap)
}
export const WIDE = { heap: 0.042 }
