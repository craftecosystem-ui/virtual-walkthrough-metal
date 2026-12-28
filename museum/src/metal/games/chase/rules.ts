/** A small copper sheet on a bed of pitch: every tap moves the metal under the punch, the pitch gives as much as its warmth lets it, and the copper hardens and thins. Nothing here knows of a screen. Millimetres, seen from the front; up out of the front is more than nothing. */
import { away, draw, type Drawing, type Motif, type P } from './motif'

export type Step = 'line' | 'raise' | 'chase' | 'show'
export const STEPS: readonly Step[] = ['line', 'raise', 'chase', 'show']
export type Tool = 'tracer' | 'broad' | 'small' | 'flat'
export const TOOLS: Record<Step, readonly Tool[]> = { line: ['tracer'], raise: ['broad', 'small'], chase: ['tracer', 'flat'], show: [] }
export type Fault = 'low' | 'ground' | 'blurred' | 'stray' | 'dents' | 'thin' | 'torn' | 'burnt'
export const HALF = 48, FINE = 320, CELL = (HALF * 2) / FINE, COARSE = 80, WIDE = (HALF * 2) / COARSE, ROOM = 26
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
/** A line of the drawing with what the tracer has done along it. */
export interface Mark { x: number; y: number; /** the way the line runs there */ a: number; /** half the length of the furrow that fits */ room: number; line: number; vein: boolean; first: number; last: number }
export interface Plan { d: Drawing; /** how far each fine place is from the nearest edge, less than nothing inside */ edge: Float32Array; aim: Float32Array; part: Int8Array }
export interface Sheet {
  motif: Motif; plan: Plan; marks: Mark[]; /** the raised shape, and the narrow furrows in it */ h: Float32Array; g: Float32Array
  hard: Float32Array; thin: Float32Array; tears: { x: number; y: number; a: number }[]; pitch: number; burnt: number; heats: number; taps: number; /** what of the fine grid changed since it was last drawn */ box: [number, number, number, number]
}
const plans = new Map<Motif, Plan>()
/** The drawing, laid out over the sheet once. */
export function planOf(m: Motif): Plan {
  const old = plans.get(m); if (old) return old; const d = draw(m), n = FINE / 3.2, e = new Float32Array(n * n), part = new Int8Array(n * n), edge = new Float32Array(FINE * FINE), aim = new Float32Array(FINE * FINE), boxes = d.parts.map((p) => [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))])
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * CELL * 3.2 - HALF, y = (j + 0.5) * CELL * 3.2 - HALF; let best = 1e9, who = 0; d.parts.forEach((p, k) => { const b = boxes[k], far = Math.hypot(Math.max(b[0] - x, 0, x - b[1]), Math.max(b[2] - y, 0, y - b[3])); if (far >= best) return; const v = away(p, x, y); if (v < best) { best = v; who = k } }); e[j * n + i] = best; part[j * n + i] = who }
  for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) { const u = clamp((i + 0.5) / 3.2 - 0.5, 0, n - 1.001), w = clamp((j + 0.5) / 3.2 - 0.5, 0, n - 1.001), a = u | 0, b = w | 0, s = u - a, t = w - b, o = j * FINE + i; edge[o] = (e[b * n + a] * (1 - s) + e[b * n + a + 1] * s) * (1 - t) + (e[(b + 1) * n + a] * (1 - s) + e[(b + 1) * n + a + 1] * s) * t; aim[o] = edge[o] < 0 ? d.high[part[b * n + a]] * (1 - Math.exp(edge[o] / 2.6)) : 0 }
  const all = { d, edge, aim, part }; plans.set(m, all); return all
}
/** The marks of the drawn lines, and how much room the tracer has there: before a sharp tip or an end it is set shorter, so that it does not run over. */
function marksOf(d: Drawing): Mark[] {
  return d.lines.flatMap((l, line) => {
    const p = l.pts, n = p.length, at = (i: number) => (l.vein ? p[clamp(i, 0, n - 1)] : p[(i + n) % n]), sharp = p.map((c, i) => { if (l.vein) return i === 0 || i === n - 1; const o = at(i - 1), q = at(i + 1), u = [c[0] - o[0], c[1] - o[1]], w = [q[0] - c[0], q[1] - c[1]]; return u[0] * w[0] + u[1] * w[1] < 0.5 * Math.hypot(...u) * Math.hypot(...w) }), tips = p.filter((_, i) => sharp[i])
    return p.map(([x, y], i) => { const [u, v] = sharp[i] && i === n - 1 ? p[i] : p[Math.min(n - 1, i + 1)], [r, q] = sharp[i] && i < n - 1 ? p[i] : p[Math.max(0, i - 1)]; let room = LONG; for (const [e, f] of tips) room = Math.min(room, Math.hypot(e - x, f - y) + 0.45); return { x, y, a: Math.atan2(v - q, u - r), room, line, vein: l.vein, first: 0, last: 0 } })
  })
}
export function fresh(motif: Motif = 'flower'): Sheet { const plan = planOf(motif), n = COARSE * COARSE; return { motif, plan, marks: marksOf(plan.d), h: new Float32Array(FINE * FINE), g: new Float32Array(FINE * FINE), hard: new Float32Array(n), thin: new Float32Array(n).fill(1), tears: [], pitch: ROOM, burnt: 0, heats: 0, taps: 0, box: [0, 0, FINE, FINE] } }

/* ---- the pitch */
/** Under the flame it warms, by itself it cools. */
export function warm(s: Sheet, flame: boolean, dt: number) { s.pitch += flame ? dt * 14 * (1 - s.pitch / 190) : 0; s.pitch += (ROOM - s.pitch) * (1 - Math.exp(-dt / 24)); if (s.pitch > SMOKES) s.burnt = Math.min(1, s.burnt + dt * 0.12) }
export const SMOKES = 88
/** The warmth of pitch that was just softened to take the sheet. */
export const LAID = 57
export type Bed = 'firm' | 'gives' | 'soft' | 'smokes'
/** What the thumb finds. */
export const bedOf = (t: number): Bed => (t < 31 ? 'firm' : t < 49 ? 'gives' : t < SMOKES ? 'soft' : 'smokes')
/** How far the pitch lets the metal go down, and how little it holds it. */
export const gives = (t: number) => 0.55 + 0.45 * smooth(26, 38, t), loose = (t: number) => smooth(47, 66, t)
/** Whether the bed suits the work of a step. */
export const suits = (step: Step, t: number) => (step === 'raise' ? t >= 31 && t < 50 : t < 50)

/* ---- the metal */
const fine = (x: number) => (x + HALF) / CELL - 0.5
export function read(f: Float32Array, x: number, y: number) { const u = clamp(fine(x), 0, FINE - 1.001), v = clamp(fine(y), 0, FINE - 1.001), a = u | 0, b = v | 0, s = u - a, t = v - b, o = b * FINE + a; return (f[o] * (1 - s) + f[o + 1] * s) * (1 - t) + (f[o + FINE] * (1 - s) + f[o + FINE + 1] * s) * t }
const cell = (x: number, y: number) => clamp(Math.floor((y + HALF) / WIDE), 0, COARSE - 1) * COARSE + clamp(Math.floor((x + HALF) / WIDE), 0, COARSE - 1)
export const hardAt = (s: Sheet, x: number, y: number) => s.hard[cell(x, y)], thinAt = (s: Sheet, x: number, y: number) => s.thin[cell(x, y)]
export const hardest = (s: Sheet) => { let a = 0, n = 0; for (const v of s.hard) if (v > 0.12) { a += v * v; n += v } return n ? a / n : 0 }
/** Red heat and water: soft again. The furrows and the relief stay. */
export function anneal(s: Sheet) { s.hard.fill(0); s.heats++ }
function over(s: Sheet, x: number, y: number, r: number, f: (o: number, dx: number, dy: number) => void) { const a = Math.max(0, Math.floor(fine(x - r))), b = Math.min(FINE - 1, Math.ceil(fine(x + r))), c = Math.max(0, Math.floor(fine(y - r))), d = Math.min(FINE - 1, Math.ceil(fine(y + r))); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) f(j * FINE + i, (i + 0.5) * CELL - HALF - x, (j + 0.5) * CELL - HALF - y); s.box = [Math.min(s.box[0], a), Math.min(s.box[1], c), Math.max(s.box[2], b + 1), Math.max(s.box[3], d + 1)] }
function coarse(x: number, y: number, r: number, f: (o: number, d2: number) => void) { const a = clamp(Math.floor((x - r + HALF) / WIDE), 0, COARSE - 1), b = clamp(Math.floor((x + r + HALF) / WIDE), 0, COARSE - 1), c = clamp(Math.floor((y - r + HALF) / WIDE), 0, COARSE - 1), d = clamp(Math.floor((y + r + HALF) / WIDE), 0, COARSE - 1); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) f(j * COARSE + i, ((i + 0.5) * WIDE - HALF - x) ** 2 + ((j + 0.5) * WIDE - HALF - y) ** 2) }
export const ROUND: Record<'broad' | 'small', number> = { broad: 5.4, small: 2.7 }, FLAT = 4.6, LONG = 2.3, THINS = 0.76, TEARS = 0.6
export interface Tap { kind: 'good' | 'cold' | 'soft' | 'stiff' | 'thin' | 'torn'; hard: number }
const dish = new Float64Array(65)
/** One tap of the hammer on a tool. `a` is the way a tracer looks. */
export function tap(s: Sheet, step: Step, tool: Tool, x: number, y: number, a = 0): Tap {
  s.taps++; const hard = hardAt(s, x, y), t = s.pitch, give = gives(t), lax = loose(t), torn = s.tears.length
  if (tool === 'broad' || tool === 'small') {
    const side = step === 'raise' ? 1 : -1, r = ROUND[tool] * (1 + 0.8 * lax), now = read(s.h, x, y) * side, push = (tool === 'broad' ? 0.25 : 0.2) * give * (1 - 0.72 * hard) * (1 - smooth(3.6, 5.6, now)) * (1 + 0.3 * lax)
    // how the metal goes down from the middle of the punch outwards, in small steps
    const far = r * (2.1 + 0.6 * lax), cut = Math.exp(-((far / r) ** 2) / 2.4); for (let i = 0; i <= 64; i++) { const d = ((i / 64) * far) ** 2 / (r * r), low = Math.exp(-d / 2.4) - cut; dish[i] = side * push * (Math.exp(-(d ** 1.25)) - 0.05 * low * (1 - lax) + 0.3 * lax * low) } dish[64] = 0
    over(s, x, y, far, (o, dx, dy) => { const q = (Math.sqrt(dx * dx + dy * dy) / far) * 64; if (q >= 64) return; const i = q | 0; s.h[o] += dish[i] + (dish[i + 1] - dish[i]) * (q - i) })
    wear(s, x, y, r, 0.005 * (0.35 + give) * (1 + 1.6 * hard), 0.02)
  } else if (tool === 'tracer') {
    let long = LONG, d2 = 2.2; for (const m of s.marks) { const k = (m.x - x) ** 2 + (m.y - y) ** 2; if (k < d2) { d2 = k; long = m.room } }
    const deep = (step === 'line' ? 0.13 : 0.2) * (0.5 + 0.5 * give) * (1 - 0.5 * hard), w = 0.55 * (1 + 1.6 * lax), most = step === 'line' ? 0.34 : 0.62, c = Math.cos(a), n = Math.sin(a), R = step === 'chase' ? 6 : LONG + 1.4
    over(s, x, y, R, (o, dx, dy) => {
      const u = dx * c + dy * n, v = -dx * n + dy * c, end = 1 - smooth(long - Math.min(0.7, long * 0.6), long + 0.35, Math.abs(u)); if (end > 0) { const k = Math.exp(-((v / w) ** 2)) * end; if (k > 0.004) { const want = -most * k; if (s.g[o] > want) s.g[o] += (want - s.g[o]) * clamp((deep / most) * 1.6) } if (lax > 0) s.h[o] -= 0.05 * lax * Math.exp(-((v / 3) ** 2)) * end }
      // from the front the ground beside the line goes back down on the pitch, and the edge of the relief stands up
      if (step === 'chase' && s.plan.edge[o] > -0.4) { const k = Math.exp(-(u * u) / 7 - (v * v) / 9); s.h[o] *= 1 - 0.3 * k * (0.4 + 0.6 * give) * smooth(-0.4, 0.5, s.plan.edge[o]) }
    })
    for (const m of s.marks) { const dx = m.x - x, dy = m.y - y; if (dx > 4 || dx < -4 || dy > 4 || dy < -4) continue; const u = dx * c + dy * n, v = -dx * n + dy * c; if (Math.abs(u) > long || Math.abs(v) > 0.95 || Math.abs(Math.sin(m.a - a)) > 0.6) continue; const k = (Math.abs(v) < 0.6 ? 0.5 : 0.25) * (1 - 0.75 * lax); if (step === 'line') m.first = Math.min(1, m.first + k); else m.last = Math.min(1, m.last + k) }
    wear(s, x, y, 1.9, 0.0035 * (1 + hard), 0.012)
  } else {
    let sum = 0, n = 0; over(s, x, y, FLAT, (o, dx, dy) => { if (dx * dx + dy * dy < FLAT * FLAT) { sum += s.h[o]; n++ } }); const mean = sum / Math.max(1, n)
    over(s, x, y, FLAT * 1.25, (o, dx, dy) => { const k = 1 - smooth(0.7, 1.2, Math.hypot(dx, dy) / FLAT); if (k <= 0) return; const e = s.plan.edge[o]; if (e > 0.3) { s.h[o] *= 1 - 0.24 * k * (0.4 + 0.6 * give); if (e > 1.3) s.g[o] *= 1 - 0.3 * k } else if (e < -0.4) { const flat = mean + (s.plan.aim[o] - mean) * 0.5; s.h[o] += clamp(flat - s.h[o], -0.12, 0.02) * 0.3 * k * smooth(0.4, 2.8, -e) } })
    wear(s, x, y, FLAT, 0.0012, 0.012)
  }
  const thin = thinAt(s, x, y); return { hard, kind: s.tears.length > torn ? 'torn' : thin < THINS ? 'thin' : hard > 0.66 ? 'stiff' : step === 'raise' && give < 0.62 ? 'cold' : lax > 0.25 ? 'soft' : 'good' }
}
function wear(s: Sheet, x: number, y: number, r: number, thins: number, hardens: number) {
  coarse(x, y, r * 1.9, (o, d2) => { const w = Math.exp(-d2 / (r * r)); s.hard[o] += (1 - s.hard[o]) * hardens * w; s.thin[o] *= 1 - thins * w }); const k = cell(x, y)
  if (s.thin[k] < TEARS && s.tears.length < 6 && !s.tears.some((t) => Math.hypot(t.x - x, t.y - y) < 6)) s.tears.push({ x, y, a: (s.taps * 2.4) % 6.283 })
}

/* ---- where the hand goes by itself, when a key or the button is held */
/** The next place along the lines that the tracer has not done yet; from the nearest one on. Nothing when all is done: then the hand rests. */
export function follow(s: Sheet, step: Step, from: number): number | null { const n = s.marks.length, k = (i: number) => (step === 'line' ? s.marks[i].first : s.marks[i].last); for (let i = 0; i < n; i++) { const q = (from + i) % n; if (k(q) < 0.75) return q } return null }
export function nearest(s: Sheet, x: number, y: number): number { let d = 1e9, w = 0; s.marks.forEach((m, i) => { const k = (m.x - x) ** 2 + (m.y - y) ** 2; if (k < d) { d = k; w = i } }); return w }
/** The place not far off where the metal lacks most: height for a round punch, flatness for a flat one. Nothing when nothing lacks: a hand that went on would only spoil the place it is at. */
export function wants(s: Sheet, tool: Tool, x: number, y: number): P | null {
  let best = -1e9, at: P | null = null; const r = tool === 'broad' ? 4.4 : tool === 'small' ? 2.1 : 3
  for (let j = 6; j < FINE; j += 9) for (let i = 6; i < FINE; i += 9) { const o = j * FINE + i, e = s.plan.edge[o], u = (i + 0.5) * CELL - HALF, v = (j + 0.5) * CELL - HALF; let lack: number; if (tool === 'flat') { if (e < 2 || e > 14) continue; lack = Math.abs(s.h[o]) - 0.12 } else { if (e > -Math.min(r, 3.4) * 0.62) continue; lack = s.plan.aim[o] * 1.02 - s.h[o] - 0.1; if (thinAt(s, u, v) < THINS + 0.03) continue } if (lack <= 0) continue; const w = lack - Math.hypot(u - x, v - y) * 0.034; if (w > best) { best = w; at = [u, v] } }
  return at
}

/* ---- how far a step is, and what came of it */
const share = (s: Sheet, f: (m: Mark) => boolean) => { let n = 0; for (const m of s.marks) if (f(m)) n++; return n / s.marks.length }
/** How high it stands inside the drawing, against a good one. */
export function risen(s: Sheet) { let a = 0, b = 0; for (let j = 1; j < FINE; j += 3) for (let i = 1; i < FINE; i += 3) { const o = j * FINE + i, e = s.plan.aim[o]; if (e < 0.4) continue; b += e; a += clamp(s.h[o], 0, e) } return a / b }
export function progress(s: Sheet, step: Step): number { return step === 'line' ? clamp(share(s, (m) => m.first > 0.4) / 0.99) : step === 'raise' ? clamp(risen(s) / 0.86) : step === 'chase' ? clamp(share(s, (m) => m.last > 0.4) / 0.99) : 1 }
/** The ground away from the drawing: how far it left its level, and furrows where none belong. */
export function ground(s: Sheet) { let a = 0, n = 0, g = 0; for (let j = 8; j < FINE - 8; j += 3) for (let i = 8; i < FINE - 8; i += 3) { const o = j * FINE + i, e = s.plan.edge[o]; if (e < 1.6) continue; n++; if (e < 8) a += Math.abs(s.h[o]); g += Math.max(0, -s.g[o] - 0.08) } return { off: a / Math.max(1, n) * 2, stray: (g / Math.max(1, n)) * 100 } }
/** Dents: how much a place inside differs from its neighbourhood, beyond the round of the drawing. */
export function dented(s: Sheet) { let a = 0, n = 0; const k = 7; for (let j = k; j < FINE - k; j += 4) for (let i = k; i < FINE - k; i += 4) { const o = j * FINE + i; if (s.plan.edge[o] > -3) continue; const f = (q: number) => s.h[q] - s.plan.aim[q]; a += Math.abs(f(o) - (f(o - k) + f(o + k) + f(o - k * FINE) + f(o + k * FINE)) / 4); n++ } return a / Math.max(1, n) }
export function judge(s: Sheet): Fault[] { const l: Fault[] = [], g = ground(s); let thin = 1; for (const v of s.thin) if (v < thin) thin = v; if (risen(s) < 0.7) l.push('low'); if (g.off > 0.3) l.push('ground'); if (progress(s, 'chase') < 0.9) l.push('blurred'); if (g.stray > 0.15) l.push('stray'); if (dented(s) > 0.2) l.push('dents'); if (s.tears.length) l.push('torn'); else if (thin < THINS - 0.04) l.push('thin'); if (s.burnt > 0.2) l.push('burnt'); return l }
const COSTS: Record<Fault, number> = { low: 24, ground: 12, blurred: 16, stray: 9, dents: 10, thin: 9, torn: 30, burnt: 8 }
export const points = (l: readonly Fault[]) => Math.max(5, 100 - l.reduce((a, f) => a + COSTS[f], 0))
