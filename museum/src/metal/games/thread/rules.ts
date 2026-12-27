/** The bowl of threads: the clay core, the wax laid on it, the clay over it, the fire and the metal. Millimetres and degrees; no drawing here, so that all of it can be tried without a screen.
 *  The core stands with its mouth on the board. A place on it is `u`, the way round (0 to 1), and `s`, the way up from the rim over the belly to the middle of the foot. */
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const smooth = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k) }
const TAU = Math.PI * 2, mod = (v: number) => v - Math.floor(v)

/* ---- the core: a round measuring bowl, upside down */
const OUT: [number, number][] = [[42.5, 0], [45.8, 6], [48, 14], [48.4, 22], [46.6, 31], [42.4, 39.5], [35.6, 46.8], [26.5, 52], [17, 54.4], [8, 55.2], [0, 55.4]]
const curve = (() => { // a smooth line through the points, then measured off evenly
  const at = (i: number) => OUT[Math.max(0, Math.min(OUT.length - 1, i))], fine: [number, number][] = []
  for (let i = 0; i < OUT.length - 1; i++) for (let k = 0; k < 40; k++) { const t = k / 40, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); fine.push([Math.max(0, f(0)), f(1)]) }
  fine.push([0, OUT[OUT.length - 1][1]]); const run = [0]; for (let i = 1; i < fine.length; i++) run.push(run[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1])); return { fine, run }
})()
/** From the rim to the middle of the foot, along the skin. */
export const LONG = curve.run[curve.run.length - 1]
export interface Spot { r: number; y: number; /** the way out of the skin, in the same plane */ nr: number; ny: number }
export function spot(s: number): Spot {
  const { fine, run } = curve, x = clamp(s, 0, LONG); let a = 0, b = run.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (run[m] <= x) a = m; else b = m }
  const k = (x - run[a]) / Math.max(1e-6, run[b] - run[a]), p = fine[a], q = fine[b], A = fine[Math.max(0, a - 6)], B = fine[Math.min(fine.length - 1, b + 6)], dr = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dr, dy); return { r: p[0] + (q[0] - p[0]) * k, y: p[1] + (q[1] - p[1]) * k, nr: dy / l, ny: -dr / l }
}
/** The place on the skin that belongs to a height and a distance from the middle. */
export function placeAt(r: number, y: number): number { const { fine, run } = curve; let best = 1e9, k = 0; for (let i = 0; i < fine.length; i++) { const d = (fine[i][0] - r) ** 2 + (fine[i][1] - y) ** 2; if (d < best) { best = d; k = i } } return run[k] }

/* ---- the wax: how thick it lies at each place */
export const W = 2048, H = 640
export const TOOLS = ['thread', 'rope', 'wave', 'coil', 'bead'] as const
export type Tool = (typeof TOOLS)[number]
/** `wind`: the thread that goes round and makes the wall. */
export type Kind = Tool | 'wind'
export interface Stroke { kind: Kind; pts: [number, number][] }
export const PITCH = 3, HALF = 1.72, THICK = 2.6, HOLE = 0.25
const RAD = Float32Array.from({ length: H }, (_, j) => spot((j / (H - 1)) * LONG).r), ROW = LONG / (H - 1)
export class Wax {
  readonly h = new Float32Array(W * H); readonly strokes: Stroke[] = []
  /** The rows that changed since they were last fetched. */
  lo = 0; hi = H - 1
  private under = new Float32Array(W * H); private now: Stroke | null = null; private at: [number, number] = [0, 0]; private side: [number, number] = [0, 1]; private run = 0; private gap = 0
  begin(kind: Kind, u: number, s: number) { this.under.set(this.h); this.now = { kind, pts: [[u, s]] }; this.strokes.push(this.now); this.at = [u, s]; this.run = 0; this.gap = 0; this.side = [0, 1]; this.lay(u, s, u, s, true) }
  /** Goes on to a place; `u` runs on past 1 when the thread goes round. */
  to(u: number, s: number) { if (!this.now) return; s = clamp(s, 0, LONG); this.now.pts.push([u, s]); this.lay(this.at[0], this.at[1], u, s, false); this.at = [u, s] }
  end() { this.now = null }
  /** Takes the last thread off again. */
  undo(): Stroke | null { this.now = null; const last = this.strokes.pop() ?? null; if (last) this.anew(); return last }
  clear() { this.strokes.length = 0; this.now = null; this.anew() }
  private anew() { const all = this.strokes.splice(0); this.h.fill(0); this.lo = 0; this.hi = H - 1; for (const k of all) { this.begin(k.kind, ...k.pts[0]); for (let i = 1; i < k.pts.length; i++) this.to(...k.pts[i]) } this.now = null }
  thick(u: number, s: number) { const x = mod(u) * W, y = clamp(s / ROW, 0, H - 1), i = Math.floor(x), j = Math.min(H - 2, Math.floor(y)), a = x - i, b = y - j, i1 = (i + 1) % W, h = this.h, r0 = j * W, r1 = r0 + W; return (h[r0 + (i % W)] * (1 - a) + h[r0 + i1] * a) * (1 - b) + (h[r1 + (i % W)] * (1 - a) + h[r1 + i1] * a) * b }
  /** What a new thread rests on: the wax that lay there before this thread was begun. */
  private bed(u: number, s: number, wide: number) { const i = Math.floor(mod(u) * W), j = Math.round(s / ROW), n = Math.round(wide / ROW); let sum = 0, k = 0; for (let d = -n; d <= n; d += 2) { const y = j + d; if (y < 0 || y >= H) continue; sum += this.under[y * W + i]; k++ } const v = k ? sum / k : 0; return v * smooth(0.7, 1.5, v) * 0.9 }
  /** A piece of thread from one place to the next, round on top. */
  private piece(u0: number, s0: number, u1: number, s1: number, half: number, tall: number, z0: number, z1: number) {
    const j0 = Math.max(0, Math.ceil((Math.min(s0, s1) - half) / ROW)), j1 = Math.min(H - 1, Math.floor((Math.max(s0, s1) + half) / ROW)); if (j1 < j0) return; this.lo = Math.min(this.lo, j0); this.hi = Math.max(this.hi, j1); const h = this.h
    for (let j = j0; j <= j1; j++) {
      const long = Math.max(0.6, TAU * RAD[j]), px = long / W, bx = (u1 - u0) * long, by = s1 - s0, b2 = bx * bx + by * by, y = j * ROW - s0, n = Math.min(W / 2, Math.ceil(half / px)), a = Math.floor(Math.min(u0, u1) * W) - n, z = Math.min(Math.ceil(Math.max(u0, u1) * W) + n, a + W - 1)
      for (let i = a; i <= z; i++) { const x = i * px - u0 * long, t = b2 > 1e-9 ? clamp((x * bx + y * by) / b2) : 0, dx = x - bx * t, dy = y - by * t, q = 1 - (dx * dx + dy * dy) / (half * half); if (q <= 0) continue; const v = z0 + (z1 - z0) * t + tall * Math.sqrt(q), o = j * W + (((i % W) + W) % W); if (v > h[o]) h[o] = v }
    }
  }
  private lay(u0: number, s0: number, u1: number, s1: number, first: boolean) {
    const kind = this.now!.kind, r = Math.max(1, spot((s0 + s1) / 2).r), dx = (u1 - u0) * TAU * r, dy = s1 - s0, len = Math.hypot(dx, dy)
    if (!first && len > 1e-6) { const k = Math.min(1, len / 2.5), a = this.side[0] + (-dy / len - this.side[0]) * k, b = this.side[1] + (dx / len - this.side[1]) * k, l = Math.hypot(a, b) || 1; this.side = this.run ? [a / l, b / l] : [-dy / len, dx / len] }
    const n = first ? 1 : Math.max(1, Math.ceil(len / (kind === 'wind' || kind === 'thread' ? 1.4 : 0.55))), step = first ? 0 : len / n
    for (let i = 0; i < n; i++) {
      const at = (k: number): [number, number] => [u0 + (u1 - u0) * k, s0 + dy * k], [a, b] = at(i / n), [c, d] = at((i + 1) / n), run = this.run, off = (u: number, s: number, m: number): [number, number] => [u + (this.side[0] * m) / (TAU * Math.max(1, spot(s).r)), s + this.side[1] * m]
      if (kind === 'wind') this.piece(a, b, c, d, HALF, THICK, this.bed(a, b, 1), this.bed(c, d, 1))
      else if (kind === 'thread') this.piece(a, b, c, d, 1.3, 1.9, this.bed(a, b, 1), this.bed(c, d, 1))
      else if (kind === 'rope') for (const g of [0, Math.PI]) { const f = (x: number) => x * 0.95 + g, p = off(a, b, Math.sin(f(run)) * 0.95), q = off(c, d, Math.sin(f(run + step)) * 0.95); this.piece(...p, ...q, 1.05, 1.5, this.bed(...p, 1) + 0.5 + 0.5 * Math.cos(f(run)), this.bed(...q, 1) + 0.5 + 0.5 * Math.cos(f(run + step))) }
      else if (kind === 'wave') { const f = (x: number) => (Math.asin(Math.sin((x / 11.5) * TAU) * 0.96) / 1.29) * 3.7, p = off(a, b, f(run)), q = off(c, d, f(run + step)); this.piece(...p, ...q, 1.2, 1.8, this.bed(...p, 1), this.bed(...q, 1)) }
      else { this.gap -= step; if (this.gap <= 0) { this.gap = kind === 'coil' ? 13.5 : 5; if (kind === 'coil') this.coil(c, d); else { const z = this.bed(c, d, 1.6); this.piece(c, d, c, d, 2.1, 2.3, z, z) } } }
      this.run += step
    }
  }
  /** A thread rolled up like a snail. */
  private coil(u: number, s: number) { const z = this.bed(u, s, 4), p = (k: number): [number, number] => { const a = k * TAU * 2.4, r = 0.4 + 5.1 * k, q = clamp(s + Math.sin(a) * r, 0, LONG); return [u + (Math.cos(a) * r) / (TAU * Math.max(3, spot(q).r)), q] }; for (let i = 0; i < 64; i++) this.piece(...p(i / 64), ...p((i + 1) / 64), 1.16, 1.75, z, z) }
}
/** Where a thread going round comes to lie when the hand is at `s`: it slides off the thread that is there and settles beside it. Where there is wax all round it stays on top. */
export function seat(w: Wax, u: number, s: number): number {
  const ahead = u + 2.4 / (TAU * Math.max(1.5, spot(s).r)) /* its own end does not count */, full = (x: number) => w.thick(ahead, x) > 0.9; let p = clamp(s, 1.3, LONG)
  if (full(p - 0.5)) { let q = p; while (q < p + 4.5 && full(q - 0.5)) q += 0.25; if (q >= p + 4.5) return p; p = q }
  let q = p; while (q > p - 2.4 && q > 1.3 && !full(q - 0.5)) q -= 0.25
  const beside = full(q - 0.5) ? q - 0.5 + PITCH - 1.64 : p < 4.6 ? 1.5 /* the first one lies down on the board */ : p; return clamp(beside, 1.3, LONG)
}
/** From here the thread only has to close the middle of the foot. */
export const LAST = LONG - 3.6
/** The last turns: the thread rolls itself up in the middle of the foot. */
export function shut(w: Wax, u: number) { for (let k = 1; k <= 40; k++) w.to(u + k / 16, LAST + (LONG - LAST) * (k / 40)) }
export interface Gaps { /** share of the wall without wax, up to the rim */ open: number; /** from which place on rice runs out, or null */ leak: number | null }
/** Looks the wall over for places a grain of rice would find. */
export function gaps(h: Float32Array): Gaps {
  let open = 0, all = 0, leak: number | null = null
  for (let j = 14; j < H; j += 4) { const long = TAU * RAD[j], di = Math.round(W / Math.max(1, long)), n = Math.max(6, Math.round(long / 0.9)); let bare = 0; for (let k = 0; k < n; k++) { const i = Math.floor((k / n) * W), v = h[j * W + i]; if (v >= HOLE) continue; bare++; if (leak !== null && leak >= j * ROW) continue; let free = true; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) { const y = Math.round(j + (b * 1) / ROW); if (y >= H) continue; if (y < 0) continue; if (h[y * W + ((Math.round(i + a * di) + W) % W)] >= HOLE) { free = false; break } } if (free) leak = j * ROW } open += (bare / n) * long; all += long }
  return { open: open / all, leak }
}

/* ---- things rubbed or chipped, on a coarser net over the same skin */
export const CW = 128, CH = 48
export type Net = Float32Array
export const net = (v = 0): Net => new Float32Array(CW * CH).fill(v)
const CELL = Float32Array.from({ length: CH }, (_, j) => spot((j / (CH - 1)) * LONG).r)
const rough = (i: number, j: number) => { const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v) }
/** Brings the places round `u`, `s` towards 1 (or 0 for `away`). */
export function rub(n: Net, u: number, s: number, wide: number, much: number, away = false) {
  for (let j = 0; j < CH; j++) { const dy = (j / (CH - 1)) * LONG - s; if (Math.abs(dy) > wide) continue; const r = CELL[j]; for (let i = 0; i < CW; i++) { let du = mod((i + 0.5) / CW - u); if (du > 0.5) du -= 1; const d = Math.hypot(2 * r * Math.sin(du * Math.PI), dy) + (away ? (rough(i, j) - 0.5) * 3 : 0); if (d > wide) continue; const o = j * CW + i, k = much * (1 - smooth(wide * (away ? 0.72 : 0.35), wide, d)); n[o] = away ? Math.min(n[o], 1 - k) : Math.min(1, n[o] + k) } }
}
/** How much of the skin is done. */
export function done(n: Net, over = 0.5) { let a = 0, b = 0; for (let j = 0; j < CH; j++) { const r = CELL[j] + 0.01; for (let i = 0; i < CW; i++) { b += r; if (n[j * CW + i] >= over) a += r } } return a / b }

/* ---- the fire */
export interface Kiln { /** how hard it burns */ fire: number; /** the mould */ t: number; /** the metal in its cup */ m: number; wax: number; /** metal gone off as smoke */ lost: number; turned: boolean }
export const lit = (): Kiln => ({ fire: 0.3, t: 30, m: 30, wax: 1, lost: 0, turned: false })
export const SOFT = 890, RUNS = 975, SMOKES = 1165
export function burn(k: Kiln, dt: number, blowing: boolean) {
  k.fire += ((blowing ? 1 : 0.3) - k.fire) * (1 - Math.exp(-dt / (blowing ? 1.3 : 2.6))); const hot = 560 + 720 * k.fire; k.t += (hot - k.t) * (1 - Math.exp(-dt / 6.5)); if (k.turned) return
  if (k.t > 260) k.wax = Math.max(0, k.wax - dt * 0.13); k.m += (k.t - k.m) * (1 - Math.exp(-dt / (k.m > SOFT - 40 ? 9 : 4))); if (k.m > SMOKES) k.lost = Math.min(0.5, k.lost + (dt * (k.m - SMOKES)) / 1400)
}
export type Feel = 'wax' | 'solid' | 'stirs' | 'runs' | 'smokes'
export const feel = (k: Kiln): Feel => (k.wax > 0 ? 'wax' : k.m < SOFT ? 'solid' : k.m < RUNS ? 'stirs' : k.m < SMOKES ? 'runs' : 'smokes')
/** How far the metal gets when the mould is turned over now: 1 and more fills it. */
export const reach = (k: Kiln) => 0.42 + 0.66 * smooth(SOFT - 10, RUNS, k.m) - k.lost
const wavy = (u: number, s: number) => 0.5 + 0.2 * Math.sin(u * TAU * 3 + s * 0.11) + 0.17 * Math.sin(u * TAU * 7 - s * 0.19 + 1) + 0.13 * Math.sin(u * TAU * 13 + s * 0.31 + 2)
/** The metal takes the place of the wax. The foot lies lowest and fills first; what is missing is missing at the rim. */
export function pour(wax: Float32Array, far: number): Float32Array {
  const m = new Float32Array(wax.length); for (let j = 0; j < H; j++) { const s = j * ROW; for (let i = 0; i < W; i++) { const o = j * W + i; m[o] = far >= 1 ? wax[o] : wax[o] * Math.sqrt(smooth(0, 0.05, far - (1 - s / LONG) * 0.86 - 0.14 * wavy(i / W, s))) } } return whole(m)
}
/** What hangs on the foot by no metal is no part of the bowl: it falls away with the clay. */
function whole(m: Float32Array): Float32Array {
  const on = new Uint8Array(m.length), todo = new Int32Array(m.length); let n = 0, j0 = H - 1; const add = (o: number) => { if (!on[o] && m[o] >= 0.2) { on[o] = 1; todo[n++] = o } }
  for (; j0 > 0 && !n; j0--) for (let i = 0; i < W; i++) add(j0 * W + i)
  for (let q = 0; q < n; q++) { const o = todo[q], i = o % W, r = o - i; add(r + ((i + 1) % W)); add(r + ((i + W - 1) % W)); if (o >= W) add(o - W); if (o < m.length - W) add(o + W) }
  for (let o = 0; o < m.length; o++) if (!on[o]) m[o] = 0; return m
}

/** Share of the wax that no metal took the place of. */
export function lost(wax: Float32Array, metal: Float32Array): number { let a = 0, b = 0; for (let o = 0; o < wax.length; o++) if (wax[o] >= 0.3) { b++; if (metal[o] < 0.2) a++ } return b ? a / b : 0 }

/* ---- the end */
/** To which height the bowl, standing on its foot, holds rice: from 0, nothing, to 1, up to the rim. */
export function holds(h: Float32Array): number { const g = gaps(h); if (g.leak === null) return 1; const top = spot(LONG).y; return clamp((top - spot(g.leak).y) / (top - 2)) }
export type Find = 'wall.whole' | 'wall.gaps' | 'cast.full' | 'cast.short' | 'skin.fine' | 'skin.rough'
export function judge(wax: Float32Array, metal: Float32Array, coat: Net, far: number): Find[] { return [gaps(wax).leak === null ? 'wall.whole' : 'wall.gaps', far >= 1 || holds(metal) >= holds(wax) - 0.02 ? 'cast.full' : 'cast.short', done(coat) > 0.96 ? 'skin.fine' : 'skin.rough'] }
/** Of 100: for the wall, for the pour, for the clay, and for how much rice it holds. */
export const marks = (f: Find[], full: number) => Math.round((f.includes('wall.whole') ? 25 : 10) + (f.includes('cast.full') ? 25 : 10) + (f.includes('skin.fine') ? 20 : 8) + 30 * full)
export const STEPS = ['wind', 'draw', 'coat', 'fire', 'break', 'shine', 'fill'] as const
export type Step = (typeof STEPS)[number]
/** Winds the whole core as a steady hand does, for trials and for the picture of the start. */
export function windAll(w: Wax, upTo = LONG, skip: [number, number] | null = null, from = 0) { let u = from, s = seat(w, u, 1.3); w.begin('wind', u, s); for (let n = 0; n < 20000 && s < Math.min(upTo, LAST); n++) { u += Math.min(0.03, 1.4 / (TAU * Math.max(2, spot(s).r))); let q = seat(w, u, s); if (skip && s > skip[0] && s < skip[1]) q = s + 0.3; s += clamp(q - s, -0.12, 0.3); w.to(u, s) } if (s >= LAST) shut(w, u); w.end() }
