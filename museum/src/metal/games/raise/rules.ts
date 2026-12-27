/**
 * What the sheet does. A round disc 170 mm wide, cut in thought into 34 rings of 60 pieces. Each piece knows how far it is bent, how hard it is, how thin, how rough and how black it is.
 * The shape is what the bends add up to, from the middle outwards: a blow folds everything that lies outside it. So whoever leaves out a place gets an edge that is low there.
 * The marks of the hammer lie finer: a map of heights over the flat disc, which the picture reads as well.
 * No picture and no sound in here: scene.ts draws this and tests/unit/metal-game-raise.test.ts plays it.
 * Lengths in millimetres, heat in degrees Celsius, bends in degrees, places round the disc in radians. How hard a blow makes the metal and how fast it heats are ours; no page read gives them.
 */
export const RINGS = 34, WIDE = 2.5, R0 = RINGS * WIDE, ROUND = 60, BASE = 20, THICK = 1, ROOM = 20
export type Metal = 'copper' | 'brass'
export type Step = 'soften' | 'raise' | 'planish' | 'trim' | 'clean' | 'show'
export const STEPS: readonly Step[] = ['soften', 'raise', 'planish', 'trim', 'clean', 'show']
export interface Crack { /** where round the disc */ a: number; /** how far from the middle it begins */ from: number }
export interface Bowl {
  metal: Metal
  bend: Float32Array; hard: Float32Array; thin: Float32Array; even: Float32Array; black: Float32Array
  /** Buckles along the edge, as high as this, and how far the edge has been overworked. */
  wave: Float32Array; tired: Float32Array; cracks: Crack[]
  /** Heat of each ring. */
  heat: Float32Array; burnt: number
  /** How far from the middle the edge is, once it has been cut. */
  cut: Float32Array; cutAt: number
  skin: Skin
}
export interface Tally { heats: number; blows: number }
export interface Blow { kind: 'good' | 'springy' | 'buckle' | 'crack'; hard: number }

const TAU = Math.PI * 2, RAD = Math.PI / 180
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const smooth = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k) }
/** The short way from one place round the disc to another. */
export const apart = (a: number, b: number) => { const d = (((a - b) % TAU) + TAU) % TAU; return d > Math.PI ? d - TAU : d }

/* ---- the marks of the hammer */
export const FINE = 384, TEXEL = (2 * R0) / FINE
/** Heights in millimetres over the flat disc, outwards positive, with the part that the last blow changed. */
export interface Skin { h: Float32Array; box: [x0: number, y0: number, x1: number, y1: number] }
const freshSkin = (): Skin => ({ h: new Float32Array(FINE * FINE), box: [0, 0, FINE, FINE] })
const toTexel = (mm: number) => (mm + R0) / TEXEL
/** A round face leaves a hollow, a flat one a small bright plane. */
function press(k: Skin, s: number, a: number, wide: number, face: number, deep: number, full: number) {
  const cx = toTexel(s * Math.cos(a)), cy = toTexel(s * Math.sin(a)), r = wide / TEXEL, x0 = Math.max(0, Math.floor(cx - r)), y0 = Math.max(0, Math.floor(cy - r)), x1 = Math.min(FINE, Math.ceil(cx + r) + 1), y1 = Math.min(FINE, Math.ceil(cy + r) + 1); let m = 0, n = 0
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if ((x - cx) ** 2 + (y - cy) ** 2 < r * r * 0.6) { m += k.h[y * FINE + x]; n++ }
  m = n ? m / n : 0; m *= 0.9
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const d = Math.hypot(x - cx, y - cy); if (d >= r) continue; const o = y * FINE + x, mm = d * TEXEL, to = m - deep + (mm * mm) / (2 * face), h = k.h[o]; k.h[o] = full ? h + (to - h) * full * (1 - smooth(r * 0.82, r, d)) : Math.min(h, to) }
  k.box = [x0, y0, x1, y1]
}
/** The height at a place of the flat disc. */
export function heightAt(k: Skin, x: number, y: number) { const u = clamp(toTexel(x) - 0.5, 0, FINE - 1.001), v = clamp(toTexel(y) - 0.5, 0, FINE - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * FINE + i, h = k.h; return (h[o] * (1 - f) + h[o + 1] * f) * (1 - g) + (h[o + FINE] * (1 - f) + h[o + FINE + 1] * f) * g }

export function fresh(metal: Metal = 'copper'): Bowl {
  const f = (v: number, n = RINGS * ROUND) => new Float32Array(n).fill(v)
  // from the rolling mill: flat, bright and somewhat hard
  return { metal, bend: f(0), hard: f(0.62), thin: f(1), even: f(1), black: f(0.16), wave: f(0, ROUND), tired: f(0, ROUND), cracks: [], heat: f(ROOM, RINGS), burnt: 0, cut: f(R0, ROUND), cutAt: 0, skin: freshSkin() }
}

/* ---- the shape */
/** Every corner of the rings: how far from the axis, how high. Rows from the middle to the edge. */
export interface Form { r: Float32Array; z: Float32Array }
export const form = (): Form => ({ r: new Float32Array((RINGS + 1) * ROUND), z: new Float32Array((RINGS + 1) * ROUND) })
export function shape(b: Bowl, f: Form) {
  for (let j = 0; j < ROUND; j++) { let turn = 0, r = 0, z = 0; f.r[j] = f.z[j] = 0; for (let i = 0; i < RINGS; i++) { const k = b.bend[i * ROUND + j], mid = (turn + k / 2) * RAD; r += Math.cos(mid) * WIDE; z += Math.sin(mid) * WIDE; turn += k; f.r[(i + 1) * ROUND + j] = r; f.z[(i + 1) * ROUND + j] = z } }
}
/** Four values and a place between the middle two. */
const curve = (a: number, b: number, c: number, d: number, t: number) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
export function read(f: Float32Array, s: number, a: number) {
  const u = clamp(s / WIDE, 0, RINGS), i = Math.min(RINGS - 1, u | 0), t = u - i, w = ((((a / TAU) * ROUND) % ROUND) + ROUND) % ROUND, j = w | 0, v = w - j, J = [(j + ROUND - 1) % ROUND, j % ROUND, (j + 1) % ROUND, (j + 2) % ROUND]
  const row = (k: number) => { const q = clamp(k, 0, RINGS) * ROUND; return curve(f[q + J[0]], f[q + J[1]], f[q + J[2]], f[q + J[3]], v) }
  // before the middle the sheet runs on at the other side: there it is flat
  const p1 = row(i), p2 = row(i + 1), p0 = i > 0 ? row(i - 1) : 2 * p1 - p2, p3 = i < RINGS - 1 ? row(i + 2) : 2 * p2 - p1; return curve(p0, p1, p2, p3, t)
}
/** The same for a list with one value for each piece round the edge. */
export const readRound = (l: Float32Array, a: number) => { const w = ((((a / TAU) * ROUND) % ROUND) + ROUND) % ROUND, j = w | 0, v = w - j; return curve(l[(j + ROUND - 1) % ROUND], l[j % ROUND], l[(j + 1) % ROUND], l[(j + 2) % ROUND], v) }
/** And for the pieces themselves, read at their middles. */
export function readCell(l: Float32Array, s: number, a: number) { const u = clamp(s / WIDE - 0.5, 0, RINGS - 1), i = u | 0, t = u - i, w = ((((a / TAU) * ROUND) % ROUND) + ROUND) % ROUND, j = w | 0, v = w - j, k = (j + 1) % ROUND, p = i * ROUND, q = Math.min(RINGS - 1, i + 1) * ROUND; return (l[p + j] * (1 - v) + l[p + k] * v) * (1 - t) + (l[q + j] * (1 - v) + l[q + k] * v) * t }
/** Long even buckles run up to the edge. */
export const BUCKLES = 9
export const buckle = (b: Bowl, s: number, a: number) => { const k = clamp((s - 38) / (R0 - 38)); return k ? readRound(b.wave, a) * k * k * Math.cos(BUCKLES * a) : 0 }

/* ---- fire and water */
export const kindle = (fire: number, blowing: boolean, dt: number) => (blowing ? fire + (1 - fire) * (1 - Math.exp(-dt * 0.55)) : fire + (0.28 - fire) * (1 - Math.exp(-dt * 0.3)))
export const fireHeat = (fire: number) => 330 + 640 * fire
/** Red, and soft again. Brass must not be made hotter than a dull red. */
export const RED = 590, OVER: Record<Metal, number> = { copper: 9999, brass: 715 }
export type Glow = 'cold' | 'ready' | 'over'
export const coolest = (b: Bowl) => Math.min(...b.heat), hottest = (b: Bowl) => Math.max(...b.heat)
export const glowOf = (b: Bowl): Glow => (hottest(b) > OVER[b.metal] ? 'over' : coolest(b) >= RED ? 'ready' : 'cold')
export function pass(b: Bowl, where: 'fire' | 'air' | 'water', dt: number, fire = 0) {
  const old = b.heat.slice(), hot = fireHeat(fire)
  for (let i = 0; i < RINGS; i++) {
    let t = old[i] + (old[Math.max(0, i - 1)] + old[Math.min(RINGS - 1, i + 1)] - 2 * old[i]) * Math.min(0.24, dt * 4)
    if (where === 'fire') t += (hot - t) * (1 - Math.exp(-dt * 0.46 * (1 - 0.42 * (i / RINGS)))); else t += (ROOM - t) * (1 - Math.exp(-dt * (where === 'water' ? 4.5 : 0.1)))
    b.heat[i] = Math.max(ROOM, t); const soft = 1 - Math.exp(-dt * 2.6 * smooth(535, RED + 10, t)), dark = dt * 0.34 * smooth(300, 620, t) * (where === 'water' ? 0 : 1)
    if (soft > 0 || dark > 0) for (let j = 0; j < ROUND; j++) { const o = i * ROUND + j; b.hard[o] *= 1 - soft; b.black[o] = Math.min(1, b.black[o] + dark) }
  }
  if (soften(b)) b.tired.fill(0)
  if (where === 'fire') { const h = hottest(b); if (h > OVER[b.metal]) b.burnt = Math.min(1, b.burnt + (dt * (h - OVER[b.metal])) / 260) }
}
/** Whether it is soft all over. */
export const soften = (b: Bowl) => { let m = 0; for (const v of b.hard) if (v > m) m = v; return m < 0.12 }
export const springiness = (b: Bowl) => { let s = 0, w = 0; for (let i = BASE / WIDE; i < RINGS; i++) for (let j = 0; j < ROUND; j++) { s += b.hard[i * ROUND + j] * i; w += i } return s / w }

/* ---- the hammer */
/** From one blow to the next along a ring, and from ring to ring. */
export const ALONG = 17, APART = 11, INNER = 22, OUTER = R0 - 5
const TURN = 5.6, HARDENS: Record<Metal, number> = { copper: 0.62, brass: 1.05 }
export const SPRINGY = 0.62, BREAKS = 0.84
/** What a blow at this place does to each piece near it. */
function near(s: number, a: number, across: number, along: number, f: (o: number, w: number, i: number, j: number) => void) {
  const i0 = Math.max(0, Math.floor((s - across * 2.2) / WIDE)), i1 = Math.min(RINGS - 1, Math.ceil((s + across * 2.2) / WIDE))
  for (let i = i0; i <= i1; i++) { const ws = Math.exp(-((((i + 0.5) * WIDE - s) / across) ** 2)); for (let j = 0; j < ROUND; j++) { const d = (apart((j / ROUND) * TAU, a) * Math.max(s, 8)) / along; if (d > -2.4 && d < 2.4) f(i * ROUND + j, ws * Math.exp(-d * d), i, j) } }
}
const round = (s: number, a: number, along: number, f: (j: number, w: number) => void) => { for (let j = 0; j < ROUND; j++) { const d = (apart((j / ROUND) * TAU, a) * s) / along; if (d > -2.4 && d < 2.4) f(j, Math.exp(-d * d)) } }
/** What is struck hard there. */
export const hardAt = (b: Bowl, s: number, a: number) => readCell(b.hard, s, a)
/** How steep the sheet stands at a place, in degrees. */
export function steepAt(b: Bowl, s: number, a: number) { const j = Math.round((a / TAU) * ROUND + ROUND * 8) % ROUND; let t = 0; for (let i = 0; i < Math.min(RINGS, s / WIDE); i++) t += b.bend[i * ROUND + j]; return t }

function wear(b: Bowl, s: number, a: number, hard: number, rate: number): Blow['kind'] {
  near(s, a, 7, 12, (o, w) => { b.hard[o] += (1 - b.hard[o]) * (1 - Math.exp(-rate * HARDENS[b.metal] * w)); b.black[o] *= 1 - 0.3 * w })
  let kind: Blow['kind'] = hard > SPRINGY ? 'springy' : 'good'
  if (hard > BREAKS && s > 45) round(s, a, 12, (j, w) => {
    const at = (j / ROUND) * TAU; b.tired[j] += (hard - BREAKS + 0.03) * w * (1.4 + 0.3 * b.wave[j]); if (b.tired[j] < 1) return
    b.tired[j] = 0.45; kind = 'crack'; const old = b.cracks.find((c) => Math.abs(apart(c.a, at)) < 0.42); if (old) old.from = Math.max(48, old.from - 3.5); else if (b.cracks.length < 6) b.cracks.push({ a: at + 0.03, from: b.cut[j] - 7 })
  })
  return kind
}
/** The raising hammer, on the outside of the sheet, just past the stake. */
export function raise(b: Bowl, s: number, a: number): Blow {
  const hard = hardAt(b, s, a), give = 1 - smooth(0.2, 0.98, hard), steep = steepAt(b, R0, a), room = 1 - smooth(78, 106, steep); let near5 = 0; { const j = Math.round((a / TAU) * ROUND + ROUND * 8) % ROUND, i = Math.round(s / WIDE); for (let k = -2; k < 2; k++) near5 += b.bend[clamp(i + k, 0, RINGS - 1) * ROUND + j] }
  const turn = TURN * give * room * (1 - smooth(26, 40, near5)); let all = 0; for (let i = 0; i < RINGS; i++) all += Math.exp(-((((i + 0.5) * WIDE - s) / 7) ** 2))
  near(s, a, 7, 12, (o, w) => { b.bend[o] += (turn * w) / all; b.thin[o] *= 1 - 0.006 * w; b.even[o] *= 1 - 0.8 * w })
  // the sheet is one piece: neighbours pull each other along a little
  for (let i = 0; i < RINGS; i++) { const q = i * ROUND; if (Math.abs(i * WIDE - s) > 16) continue; let last = b.bend[q + ROUND - 1]; const first = b.bend[q]; for (let j = 0; j < ROUND; j++) { const v = b.bend[q + j], up = j < ROUND - 1 ? b.bend[q + j + 1] : first; b.bend[q + j] = v + (last + up - 2 * v) * 0.05; last = v } }
  // what is drawn in further inside is too much at the edge
  const edge = s > R0 - 20; round(s, a, 12, (j, w) => { b.wave[j] = edge ? b.wave[j] * (1 - 0.42 * w * (1 - 0.5 * hard)) : Math.min(5, b.wave[j] + turn * w * 0.055) })
  press(b.skin, s, a, 11, 62, 0.42 * (1 - 0.45 * hard), 0); const kind = wear(b, s, a, hard, 1), wave = readRound(b.wave, a); return { kind: kind === 'good' && wave > 2.6 ? 'buckle' : kind, hard }
}
/** The planishing hammer, broad and polished: it takes the marks away and evens the curve. */
export function planish(b: Bowl, s: number, a: number): Blow {
  const hard = hardAt(b, s, a); near(s, a, 8.5, 13, (o, w, i) => { let m = 0; for (let j = 0; j < ROUND; j++) m += b.bend[i * ROUND + j]; b.bend[o] += (m / ROUND - b.bend[o]) * 0.3 * w; b.thin[o] *= 1 - 0.011 * w; b.even[o] += (1 - b.even[o]) * 0.72 * w })
  round(Math.max(s, 20), a, 13, (j, w) => { if (s > R0 - 26) b.wave[j] *= 1 - 0.4 * w }); press(b.skin, s, a, 11.5, 300, 0.016, 0.9); return { kind: wear(b, s, a, hard, 0.5), hard }
}
/** Sand and tamarind take the black skin off. */
export function rub(b: Bowl, s: number, a: number) { near(s, a, 9, 15, (o, w) => { b.black[o] = Math.max(0, b.black[o] - 0.62 * w) }) }

/* ---- the level cut */
export interface Edge { low: number; high: number; mean: number; wide: number; uneven: number }
export function edgeOf(b: Bowl, f: Form): Edge {
  let low = 1e9, high = -1e9, sum = 0, wide = 0, w0 = 1e9, w1 = -1e9; for (let j = 0; j < ROUND * 2; j++) { const a = (j / ROUND / 2) * TAU, s = readRound(b.cut, a), z = read(f.z, s, a) + buckle(b, s, a) * 0.8, r = read(f.r, s, a); low = Math.min(low, z); high = Math.max(high, z); sum += z; wide += r; w0 = Math.min(w0, r); w1 = Math.max(w1, r) }
  return { low, high, mean: sum / ROUND / 2, wide: wide / ROUND, uneven: Math.max(high - low, w1 - w0) }
}
/** Cuts one piece of the edge down to a height. */
export function cutTo(b: Bowl, f: Form, high: number, j: number) { const a = (j / ROUND) * TAU; let s = b.cut[j]; if (read(f.z, s, a) <= high) return; let lo = BASE; for (let i = 0; i < 24; i++) { const m = (lo + s) / 2; if (read(f.z, m, a) > high) s = m; else lo = m } b.cut[j] = s }
export function cutAll(b: Bowl, f: Form, high: number) { for (let j = 0; j < ROUND; j++) cutTo(b, f, high, j); b.cutAt = high; for (let j = 0; j < ROUND; j++) b.wave[j] *= 0.25 }
/** The cracks that are still in the edge. */
export const cracksOf = (b: Bowl) => b.cracks.filter((c) => c.from < readRound(b.cut, c.a) - 0.4)
/** The height at which the cut leaves a level edge without a crack. */
export function bestCut(b: Bowl, f: Form) { let z = edgeOf(b, f).low; for (const c of b.cracks) z = Math.min(z, read(f.z, c.from, c.a)); return Math.max(8, z - 0.6) }

/* ---- how far a step is, and what came of it */
export const DEEP = 41, ENOUGH = 0.72
const share = (b: Bowl, l: Float32Array, f: (v: number) => number) => { let s = 0, w = 0; for (let i = 0; i < RINGS; i++) for (let j = 0; j < ROUND; j++) { if ((i + 0.5) * WIDE > b.cut[j]) continue; s += f(l[i * ROUND + j]) * (i + 0.5); w += i + 0.5 } return w ? s / w : 0 }
export function progress(b: Bowl, f: Form, step: Step): number {
  if (step === 'soften') { let s = 0; for (const t of b.heat) s += clamp((t - ROOM) / (RED - ROOM)); return soften(b) ? 1 : (s / RINGS) * 0.95 }
  if (step === 'raise') return clamp(edgeOf(b, f).mean / DEEP)
  if (step === 'planish') return clamp(share(b, b.even, (v) => smooth(0.25, 0.7, v)) * 1.03)
  if (step === 'trim') return b.cutAt > 0 ? 1 : 0
  return step === 'clean' ? clamp((1 - share(b, b.black, (v) => smooth(0.04, 0.4, v))) * 1.03) : 1
}
export type Finding = 'shallow' | 'uneven' | 'dents' | 'wavy' | 'thin' | 'dull' | 'burnt'
/** What one's choices left in the bowl. Nothing in the list: a good one. */
export function judge(b: Bowl, f: Form): Finding[] {
  const e = edgeOf(b, f), l: Finding[] = []; let low = 1; for (let i = 0; i < RINGS * ROUND; i++) if ((Math.floor(i / ROUND) + 0.5) * WIDE < b.cut[i % ROUND]) low = Math.min(low, b.thin[i])
  if (e.mean < 25) l.push('shallow'); let w0 = 1e9, w1 = 0; for (let j = 0; j < ROUND; j++) { const r = read(f.r, b.cut[j], (j / ROUND) * TAU); w0 = Math.min(w0, r); w1 = Math.max(w1, r) } if (w1 - w0 > 5) l.push('uneven')
  if (progress(b, f, 'planish') < 0.86) l.push('dents'); if (e.high - e.low > 1.6) l.push('wavy'); if (low < 0.74) l.push('thin'); if (progress(b, f, 'clean') < 0.9) l.push('dull'); if (b.burnt > 0.2) l.push('burnt'); return l
}
export const holds = (b: Bowl) => cracksOf(b).length === 0
/** For the best result: a hundred at most, and under fifty for a bowl that leaks. */
export const marks = (l: readonly Finding[], tight: boolean) => Math.max(10, Math.min(tight ? 100 : 49, 100 - 12 * l.length))
/** How a blow sounds: the harder the sheet, the higher and the longer it rings. */
export const toneOf = (hard: number, step: Step) => ({ ring: (step === 'planish' ? 1180 : 760) * (1 + 0.55 * hard), long: 0.09 + 0.5 * hard * hard, bright: 0.16 + 0.3 * hard, thud: 0.5 - 0.3 * hard, low: 150 })
/** The way of working that the steps ask for: ring by ring from the circle of the base to the edge. For the tests and for the faint line beside the game. */
export function course(b: Bowl, hit: (b: Bowl, s: number, a: number) => unknown, from = INNER) { let a = 0, n = 0; for (let s = from; s <= OUTER + 0.1; s += (OUTER - INNER) / 5) for (let t = 0; t < TAU - 0.01; t += ALONG / s) { hit(b, s, a); a += ALONG / s; n++ } return n }
export const cool = (b: Bowl) => { b.hard.fill(0); b.tired.fill(0); b.heat.fill(ROOM) }
