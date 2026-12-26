/**
 * What the iron does. A bar 200 mm long and 14 mm square, cut in thought into slices of 2.5 mm; a slice that is drawn longer than that is parted in two, so the bar is as fine at the end as at the beginning. Each slice knows its length, its two thicknesses, its bend, its heat and its scale.
 * No picture and no sound in here: scene.ts draws this and tests/unit/metal-strike.test.ts plays it.
 * Lengths in millimetres, heat in degrees Celsius, angles in degrees. The heats and speeds are ours, set so that one heat lasts for twenty blows or so; no page read gives them.
 */
export const N = 80, SIDE = 14, SLICE = 2.5, ROOM = 20, MOST = 320
export type Step = 'draw' | 'bend' | 'flatten' | 'punch' | 'cool' | 'hang'
export const STEPS: readonly Step[] = ['draw', 'bend', 'flatten', 'punch', 'cool', 'hang']
/** Colours in the order in which iron shows them as it grows hotter. */
export type Glow = 'black' | 'dull' | 'red' | 'orange' | 'yellow' | 'white'
/** `over`: the bar has been turned over, and the punch comes from its other side. */
export interface Hole { slice: number; depth: number; over: boolean }
export interface Iron { l: number[]; a: number[]; b: number[]; bend: number[]; t: number[]; scale: number[]; burnt: number[]; hole: Hole | null }
export interface Tally { heats: number; blows: number; cold: number }
export interface Blow { soft: number; kind: 'good' | 'stiff' | 'cold' | 'thin' | 'over' | 'done' }

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const smooth = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k) }
export const fresh = (): Iron => { const f = (v: number) => new Array<number>(N).fill(v); return { l: f(SLICE), a: f(SIDE), b: f(SIDE), bend: f(0), t: f(ROOM), scale: f(0.55), burnt: f(0), hole: null } }

/** How willingly iron of this heat gives way: 0 as good as not, 1 like clay. */
export const softness = (t: number) => smooth(620, 1090, t)
export const BURNS = 1330
export const glowOf = (t: number): Glow => (t < 560 ? 'black' : t < 760 ? 'dull' : t < 920 ? 'red' : t < 1060 ? 'orange' : t < 1260 ? 'yellow' : 'white')

/** Which end is worked: the point and the curve at the first, the plate with its hole at the last. */
export const farEnd = (s: Step) => s === 'flatten' || s === 'punch'
const at = (i: number, far: boolean, n: number) => (far ? n - 1 - i : i)
export function lengthOf(q: Iron) { let s = 0; for (const v of q.l) s += v; return s }
/** The slice that lies so many millimetres from the worked end. */
export function sliceAt(q: Iron, mm: number, far: boolean) { const n = q.l.length; let s = 0; for (let i = 0; i < n; i++) { s += q.l[at(i, far, n)]; if (s >= mm) return at(i, far, n) } return at(n - 1, far, n) }
/** How far a slice lies from the worked end, to its middle. */
export function placeOf(q: Iron, slice: number, far: boolean) { const n = q.l.length; let s = 0; for (let i = 0; i < n; i++) { const k = at(i, far, n); if (k === slice) return s + q.l[k] / 2; s += q.l[k] } return s }
/** The heat under the hammer. */
export function heatAt(q: Iron, mm: number, far: boolean, half = 9) { const n = q.l.length; let s = 0, w = 0, x = 0; for (let i = 0; i < n; i++) { const k = at(i, far, n), d = Math.abs(x + q.l[k] / 2 - mm); x += q.l[k]; if (d < half) { s += q.t[k]; w++ } } return w ? s / w : q.t[sliceAt(q, mm, far)] }

/* ---- fire, air and water */
/** The fire: 0 dead, 1 white. The bellows drive it up, and left alone it sinks back to a red bed of coals. */
export const kindle = (fire: number, blowing: boolean, dt: number) => (blowing ? fire + (1 - fire) * (1 - Math.exp(-dt * 0.42)) : fire + (0.3 - fire) * (1 - Math.exp(-dt * 0.2)))
export const fireHeat = (fire: number) => 640 + 830 * fire
const thinness = (q: Iron, k: number) => Math.min(3, Math.pow((SIDE / q.a[k] + SIDE / q.b[k]) / 2, 0.6))
export type Where = 'fire' | 'air' | 'anvil' | 'water'
/** Lets some time pass. `ease` slows the cooling for whoever wants more time. */
export function pass(q: Iron, where: Where, o: { dt: number; fire?: number; far?: boolean; ease?: number }) {
  const { dt, fire = 0, far = false, ease = 1 } = o, hot = fireHeat(fire), old = q.t.slice(), n = q.l.length; let x = 0
  for (let i = 0; i < n; i++) {
    const k = at(i, far, n), up = old[Math.max(0, k - 1)], down = old[Math.min(n - 1, k + 1)], thin = thinness(q, k); x += q.l[k]
    let t = old[k] + (up + down - 2 * old[k]) * Math.min(0.24, dt * 1.5)
    const lose = 5.3 * ((t + 273) / 1000) ** 4 * thin
    if (where === 'fire') {
      const deep = 1 - smooth(64, 128, x); t += (hot - t) * (1 - Math.exp(-dt * 0.23 * thin * deep)) - lose * dt * (1 - deep) * 0.5
      if (t > BURNS) { const w = dt * (t - BURNS) / 90; q.burnt[k] = Math.min(1, q.burnt[k] + w * 0.5); q.a[k] = Math.max(1.6, q.a[k] * (1 - 0.05 * w)); q.b[k] = Math.max(1.6, q.b[k] * (1 - 0.05 * w)) }
      q.scale[k] = Math.max(0.12, q.scale[k] - dt * 0.05 * deep)
    } else if (where === 'water') t += (ROOM - t) * (1 - Math.exp(-dt * 2.6))
    else { t -= (lose + (where === 'anvil' ? 1.5 * smooth(300, 900, t) : 0)) * dt * ease; if (t > 700) q.scale[k] = Math.min(1, q.scale[k] + dt * 0.055 * smooth(700, 1150, t)) }
    q.t[k] = Math.max(ROOM, t)
  }
}
export const hottest = (q: Iron) => { let m = 0; for (const v of q.t) if (v > m) m = v; return m }

/* ---- the hammer */
export const TURN = 200
export const turnOf = (q: Iron) => { let s = 0; for (const v of q.bend) s += v; return s }
/** Parts every slice that has grown too long. */
function part(q: Iron) {
  for (let i = 0; i < q.l.length; i++) while (q.l[i] > SLICE * 1.3 && q.l.length < MOST) {
    q.l[i] /= 2; q.bend[i] /= 2; for (const k of [q.l, q.a, q.b, q.bend, q.t, q.scale, q.burnt]) k.splice(i, 0, k[i]); if (q.hole && q.hole.slice >= i) q.hole.slice++
  }
}
/** No blow makes the iron thinner than this: the point grows from the end backwards, the plate stays thick enough to carry. */
const FOOT = 13, thinnest = (step: Step, x: number) => (step === 'draw' ? 2.4 + x * 0.11 : 3.2)
/** So deep goes the punch from the first side: then it feels the anvil, and the bar has to be turned over. */
export const HALF = 0.6
export const canTurnOver = (q: Iron) => !!q.hole && !q.hole.over && q.hole.depth >= HALF
export function turnOver(q: Iron) { if (canTurnOver(q)) q.hole!.over = true }
/** One blow, `mm` from the worked end. `turned`: the bar lies on its other side. Volume is kept: what is pressed thinner grows longer and wider. */
export function strike(q: Iron, step: Step, mm: number, turned = false): Blow {
  const n = q.l.length, far = farEnd(step), heat = heatAt(q, mm, far), soft = softness(heat), knock = 1 - 0.55 * smooth(0.15, 0.9, soft); let x = 0
  if (step === 'punch') {
    q.hole ??= { slice: sliceAt(q, mm, far), depth: 0, over: false }; if (q.hole.depth >= 1) return { soft, kind: 'done' }; if (canTurnOver(q)) return { soft, kind: 'over' }
    const s = softness(q.t[q.hole.slice]); const end = q.hole.over ? 1 : HALF; q.hole.depth = Math.min(end, q.hole.depth + 0.36 * s * Math.min(1.6, 7 / q.a[q.hole.slice])); if (q.hole.depth > end - 0.015) q.hole.depth = end
    return { soft: s, kind: q.hole.depth >= 1 ? 'done' : canTurnOver(q) ? 'over' : s < 0.12 ? 'cold' : s < 0.45 ? 'stiff' : 'good' }
  }
  if (step === 'bend') {
    if (turnOf(q) >= TURN) return { soft, kind: 'done' }
    const w = new Array<number>(n).fill(0); let all = 0
    for (let i = 0; i < n; i++) { const k = at(i, far, n), d = Math.abs(x + q.l[k] / 2 - mm); x += q.l[k]; w[k] = (1 - smooth(3, 13, d)) * (0.15 + softness(q.t[k])); all += w[k] }
    const more = Math.min(24 * soft, TURN - turnOf(q)); if (all > 0) for (let k = 0; k < n; k++) q.bend[k] += (more * w[k]) / all
    return { soft, kind: soft < 0.12 ? 'cold' : soft < 0.45 ? 'stiff' : 'good' }
  }
  const [h, w] = turned ? [q.b, q.a] : [q.a, q.b], long = step === 'draw' ? 0.9 : 0.34; let thin = 0, under = 0
  for (let i = 0; i < n; i++) {
    const k = at(i, far, n), here = x + q.l[k] / 2, d = step === 'draw' && here < mm && mm < 15 ? 0 : Math.abs(here - mm); x += q.l[k]; if (d >= FOOT) continue // near the end the face covers it whole
    const on = 1 - smooth(6, FOOT, d), low = thinnest(step, here), room = smooth(low, low + 1.8, h[k]), r = 0.165 * on * softness(q.t[k]) * room, s = 1 - r
    h[k] *= s; q.l[k] *= s ** -long; w[k] *= s ** -(1 - long); if (d < 6) { under++; if (room < 0.2) thin++ }
    q.scale[k] *= 1 - 0.6 * on * knock * smooth(600, 900, q.t[k]) - 0.1 * on
  }
  part(q); return { soft, kind: soft < 0.12 ? 'cold' : under && thin / under > 0.6 ? 'thin' : soft < 0.45 ? 'stiff' : 'good' }
}

/* ---- how far a step is, and what came of it */
const TAPER = 64, PLATE = 28, AREA = SIDE * SIDE
/** The mean of something from one end to so many millimetres. */
function along(q: Iron, from: number, to: number, far: boolean, f: (k: number, mm: number) => number) { const n = q.l.length; let x = 0, s = 0, w = 0; for (let i = 0; i < n && x < to; i++) { const k = at(i, far, n), mm = x + q.l[k] / 2; x += q.l[k]; if (mm >= from && mm < to) { s += f(k, mm) * q.l[k]; w += q.l[k] } } return w ? s / w : 0 }
/** How much of the first section is left at the very end, 0 to 1. */
const tipOf = (q: Iron) => along(q, 0, 10, false, (k) => (q.a[k] * q.b[k]) / AREA)
export const plateWidth = (q: Iron) => along(q, 0, PLATE, true, (k) => q.b[k])
/** 0 to 1. From ENOUGH on one may go to the next step, or stay and make it better. */
export const ENOUGH = 0.72
export function progress(q: Iron, step: Step): number {
  if (step === 'draw') return clamp(0.45 * clamp((1 - tipOf(q)) / 0.88) + 0.55 * along(q, 0, TAPER - 10, false, (k, mm) => clamp((1 - (q.a[k] * q.b[k]) / AREA) / (1 - ((0.2 + (0.8 * mm) / TAPER) ** 2)))))
  if (step === 'bend') return clamp(turnOf(q) / 168)
  if (step === 'flatten') return clamp((plateWidth(q) - SIDE) / 11)
  if (step === 'punch') return q.hole?.depth ?? 0
  return step === 'cool' ? clamp(1 - (hottest(q) - ROOM) / 200) : 1
}
export type Finding = 'point.fine' | 'point.blunt' | 'point.flat' | 'point.burnt' | 'curve.round' | 'curve.kink' | 'curve.open' | 'curve.shut' | 'plate.broad' | 'plate.narrow' | 'plate.uneven' | 'hole.middle' | 'hole.edge' | 'heats.few' | 'heats.many' | 'cold.none' | 'cold.some'
export const FEW = 6, OPEN = 140
/** What one's choices did to the hook, a line for each part of it. */
export function judge(q: Iron, n: Tally): Finding[] {
  const tip = tipOf(q), flat = along(q, 0, 40, false, (k) => Math.max(q.a[k] / q.b[k], q.b[k] / q.a[k])), turn = turnOf(q), long = lengthOf(q)
  let steep = 0; for (let x = 0; x < long; x += 4) steep = Math.max(steep, along(q, x, x + 13, false, (k) => q.bend[k] / q.l[k]))
  const h = [0, 7, 14].map((x) => along(q, x, x + 9, true, (k) => q.a[k])), hole = q.hole ? placeOf(q, q.hole.slice, true) : 0
  return [
    q.burnt.some((v) => v > 0.25) ? 'point.burnt' : flat > 2 ? 'point.flat' : tip < 0.25 ? 'point.fine' : 'point.blunt',
    turn < OPEN ? 'curve.open' : steep > 5.2 ? 'curve.kink' : turn > 190 ? 'curve.shut' : 'curve.round',
    plateWidth(q) < 20 ? 'plate.narrow' : Math.max(...h) / Math.min(...h) > 1.6 ? 'plate.uneven' : 'plate.broad',
    hole > 8 && hole < 30 ? 'hole.middle' : 'hole.edge', n.heats <= FEW ? 'heats.few' : 'heats.many', n.cold ? 'cold.some' : 'cold.none',
  ]
}
/** Whether a lantern stays on it. */
export const holds = (q: Iron) => turnOf(q) >= OPEN
/** For the best result: a hundred at most, and under fifty for a hook too open to hold the lantern. */
export const marks = (l: readonly Finding[]) => Math.min(l.includes('curve.open') ? 49 : 100, 40 + 12 * l.filter((f) => /fine|round|broad|middle|few/.test(f)).length - (l.includes('cold.some') ? 6 : 0) - (l.includes('point.burnt') ? 10 : 0))
/** How a blow sounds. 0 cold to 1 like clay: how high it rings (hertz), how long (seconds), how loud the ring and the thud. */
export function toneOf(soft: number, step: Step) { const s = Math.max(0, Math.min(1, soft)), horn = step === 'bend' ? 0.84 : 1; return { ring: (1480 - 260 * s) * horn, long: 1.7 - 1.35 * s, bright: 0.5 - 0.41 * s, thud: 0.3 + 0.5 * s, low: 150 - 40 * s } }
/** The hook as it may become, for the drawing beside the game: made here by the same rules, by blows on iron that stays hot. */
export function model(): Iron {
  const q = fresh(), work = (step: Step, places: number[], full: number) => { for (let i = 0; i < 90 && progress(q, step) < full; i++) { q.t.fill(1130); if (step === 'punch') turnOver(q); strike(q, step, places[(step === 'draw' ? i >> 1 : i) % places.length], step === 'draw' && i % 2 === 1) } }
  work('draw', [5, 13, 22, 31, 40, 49, 8, 17, 26], 0.94); work('bend', [26, 38, 50, 62, 74, 86], 0.86); work('flatten', [6, 18, 30], 0.86); work('punch', [17], 1); q.t.fill(20); return q
}
