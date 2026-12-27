/**
 * What the wire does. A rod 200 mm long and 2 mm thick goes through twelve holes; its volume is kept, so its length follows from its thickness and from nothing else.
 * Drawing hardens it, the flame softens it, too much of either spoils it. Nothing ends the game: what is broken off is lost, and the rest is pointed again.
 * No picture and no sound in here: scene.ts draws this and tests/unit/metal-game-wire.test.ts plays it.
 * Millimetres, degrees Celsius, seconds. Forces are parts of what soft wire can bear. What is ours and what was read stands in sources.md.
 */
export type Metal = 'silver' | 'gold'
export type Step = 'point' | 'draw' | 'twist' | 'flatten' | 'fill' | 'solder'
export const STEPS: readonly Step[] = ['point', 'draw', 'twist', 'flatten', 'fill', 'solder']
export const ROD = { d: 2, l: 200 } as const
/** The holes of the plate. Each takes a little less than a quarter off the section. */
export const HOLES = [1.75, 1.53, 1.33, 1.16, 1.01, 0.88, 0.77, 0.67, 0.585, 0.51, 0.445, 0.39] as const
/** `strain` is how far it was drawn since it was last soft, as a logarithm; `limit` how far that may go: silver bears 70 parts in a hundred less section, yellow gold 60. */
export const LIMIT: Record<Metal, number> = { silver: -Math.log(0.3), gold: -Math.log(0.4) }
export interface Wire { metal: Metal; d: number; l: number; /** thickness of the filed point */ tip: number; faces: number[]; strain: number; wax: number; /** what was cut off for the frame of the leaf */ frame: { d: number; l: number } | null; /** mm³ broken off or melted away */ lost: number }
export interface Tally { snaps: number; stops: number; heats: number; melts: number }
export const none = (): Tally => ({ snaps: 0, stops: 0, heats: 0, melts: 0 })
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const smooth = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k) }
export const fresh = (metal: Metal = 'silver'): Wire => ({ metal, d: ROD.d, l: ROD.l, tip: ROD.d, faces: [0, 0, 0, 0], strain: 0, wax: 0, frame: null, lost: 0 })
export const area = (d: number) => (Math.PI * d * d) / 4
/** All the metal there is, mm³: in the wire, in the piece for the frame, and what was lost. It never changes. */
export const metalIn = (w: Wire) => area(w.d) * w.l + (w.frame ? area(w.frame.d) * w.frame.l : 0) + w.lost
/** How long a wire becomes when it is drawn thinner: the volume stays. */
export const longer = (l: number, from: number, to: number) => l * (from / to) ** 2

/* ---- the point */
/** One stroke of the file on one of the four sides. */
export function file(w: Wire, side: number): 'good' | 'turn' | 'done' {
  if (w.faces.every((v) => v >= 1)) return 'done'
  if (w.faces[side] >= 1) return 'turn'
  w.faces[side] = Math.min(1, w.faces[side] + 0.5); w.tip = w.d * (1 - 0.45 * (w.faces.reduce((s, v) => s + v, 0) / 4)); return 'good'
}
/** Between two holes the hand knows how: a new point at once. */
export function point(w: Wire) { w.faces = [1, 1, 1, 1]; w.tip = w.d * 0.55 }
export const pointed = (w: Wire) => w.faces.reduce((s, v) => s + v, 0) / 4

/* ---- the plate */
/** The first hole that the wire itself does not pass. */
export const nextHole = (w: Wire) => { const k = HOLES.findIndex((h) => h < w.d - 1e-9); return k < 0 ? HOLES.length - 1 : k }
export const last = (w: Wire) => w.d <= HOLES[HOLES.length - 1] + 1e-9
/** Fine enough for the leaf from here on; finer is better. */
export const ENOUGH = 9
export const fine = (w: Wire) => w.d <= HOLES[ENOUGH] + 1e-9
export type Fit = 'fits' | 'wide' | 'blunt'
export const fits = (w: Wire, hole: number): Fit => (HOLES[hole] >= w.d - 1e-9 ? 'wide' : w.tip > HOLES[hole] * 0.98 ? 'blunt' : 'fits')
/** The pull at which the wire begins to run through a hole. */
export const needs = (w: Wire, hole: number) => (0.42 * 2 * Math.log(w.d / HOLES[hole]) / 0.268) * (1 + 0.55 * (1 - w.wax)) * (1 + 0.28 * (w.strain / LIMIT[w.metal]))
/** The pull at which it breaks. */
export const bears = (w: Wire, ease = false) => (1 - 0.68 * smooth(0.6, 1.5, w.strain / LIMIT[w.metal])) * (ease ? 1.22 : 1)
export const hardness = (w: Wire) => clamp(w.strain / LIMIT[w.metal], 0, 1.5)
export type Feel = 'soft' | 'firm' | 'hard'
export const feelOf = (w: Wire): Feel => (hardness(w) < 0.4 ? 'soft' : hardness(w) < 0.8 ? 'firm' : 'hard')
/** One pull: `f` the force in the wire, `v` how fast it changes, `s` how much has come through. */
export interface Pull { f: number; v: number; s: number; want: number; /** seconds it has stood still since it last ran */ idle: number; stops: number }
export const grip = (): Pull => ({ f: 0, v: 0, s: 0, want: 0, idle: 9, stops: 0 })
/** How fast the force grows while a key is held, and falls when it is let go. */
export const HOLD = 0.33, LET = 0.75
/** Lets some time pass. The wire is a spring between the hand and the plate: a hand that moves evenly is followed, a jerk swings beyond itself. */
export function tug(p: Pull, w: Wire, hole: number, o: { dt: number; hand: number | 'hold' | 'let'; ease?: boolean }): 'runs' | 'still' | 'snap' | 'through' {
  const need = needs(w, hole), most = bears(w, o.ease); let n = Math.max(1, Math.ceil(o.dt / 0.004)); const dt = o.dt / n; let runs = false
  while (n-- > 0) {
    if (o.hand === 'hold') p.want = Math.max(p.want, need * 0.6) + HOLD * dt; else if (o.hand === 'let') p.want = Math.max(0, p.want - LET * dt); else p.want = o.hand
    p.v += ((p.want - p.f) * 260 - p.v * 7) * dt; p.f = Math.max(0, p.f + p.v * dt)
    if (p.f > most) return 'snap'
    const speed = Math.min(0.85, 2.9 * (p.f - need)); runs = speed > 0
    if (runs) { p.s += speed * dt; p.idle = 0 } else if (p.idle < 0.35) { p.idle += dt; if (p.idle >= 0.35) p.stops++ }
    if (p.s >= 1) { p.s = 1; return 'through' }
  }
  return runs ? 'runs' : 'still'
}
/** For the frame of the leaf a thicker piece is cut off, as soon as the wire is thin enough for it. */
export const FRAME = { hole: 4, l: 325 } as const
/** The wire has come through: thinner, longer by just as much, harder. */
export function through(w: Wire, hole: number): 'frame' | null {
  const to = HOLES[hole]; w.strain += 2 * Math.log(w.d / to); w.l = longer(w.l, w.d, to); w.d = to; w.wax = Math.max(0, w.wax - 0.42); w.tip = Math.min(w.tip, to)
  if (w.frame || hole < FRAME.hole) return null
  const l = Math.min(longer(FRAME.l, HOLES[FRAME.hole], to), w.l * 0.42); w.frame = { d: to, l }; w.l -= l; return 'frame'
}
const lose = (w: Wire, l: number) => { w.l -= l; w.lost += area(w.d) * l }
/** It broke: the point is gone, and the rest wants a new one. */
export function snap(w: Wire) { lose(w, Math.min(12, w.l * 0.06)); w.tip = w.d; w.faces = [0, 0, 0, 0] }
export const rub = (w: Wire) => { w.wax = 1 }

/* ---- the flame, for the coil and for the leaf: a ring of places, each with its own heat */
export interface Heat { t: number[]; soft: boolean[]; gone: boolean[] }
export const ROOM = 20, heatOf = (n: number): Heat => ({ t: new Array<number>(n).fill(ROOM), soft: new Array<boolean>(n).fill(false), gone: new Array<boolean>(n).fill(false) })
/** Dull red, where the metal has become soft; and where it begins to run. */
export const RED: Record<Metal, number> = { silver: 593, gold: 640 }, MELTS: Record<Metal, number> = { silver: 900, gold: 960 }
/** `near` says for each place how much of the flame it gets, 0 to 1. Returns the places that melted just now. */
export function warm(h: Heat, metal: Metal, near: ((k: number) => number) | null, dt: number, ring = true): number[] {
  const n = h.t.length, old = h.t.slice(), gone: number[] = []
  for (let k = 0; k < n; k++) {
    const a = old[ring ? (k + n - 1) % n : Math.max(0, k - 1)], b = old[ring ? (k + 1) % n : Math.min(n - 1, k + 1)]
    let t = old[k] + (a + b - 2 * old[k]) * Math.min(0.3, dt * 2.2); if (near) t += (1500 - t) * (1 - Math.exp(-dt * 0.62 * near(k))); t -= (t - ROOM) * (1 - Math.exp(-dt * (near ? 0.1 : 0.34)))
    h.t[k] = t; if (t >= RED[metal]) h.soft[k] = true
    if (t >= MELTS[metal] && !h.gone[k]) { h.gone[k] = true; gone.push(k) }
  }
  return gone
}
export const softShare = (h: Heat) => h.soft.filter(Boolean).length / h.soft.length
export const hottest = (h: Heat) => Math.max(...h.t)
export type Glow = 'cool' | 'dark' | 'red' | 'bright' | 'melting'
export const glowOf = (t: number, metal: Metal): Glow => (t < 180 ? 'cool' : t < RED[metal] - 25 ? 'dark' : t < 735 ? 'red' : t < MELTS[metal] ? 'bright' : 'melting')
/** Out of the flame and into the water: soft where it glowed. The wax is burnt off. */
export function quench(w: Wire, h: Heat) { w.strain *= 1 - softShare(h) ** 2; w.wax = 0; const n = h.gone.filter(Boolean).length; if (n) { lose(w, (w.l * 0.5 * n) / h.gone.length); w.tip = w.d; w.faces = [0, 0, 0, 0] } }

/* ---- twisted and beaten flat */
/** The wire is laid double and twisted. 1 is tight; hard wire breaks sooner. */
export const TIGHT = 0.8, twistBears = (w: Wire) => 1.3 - 0.8 * Math.min(1, w.strain / LIMIT[w.metal])
export const twistBreaks = (w: Wire) => lose(w, w.l * 0.05)
export const twistDone = (w: Wire) => { w.strain = Math.max(w.strain, LIMIT[w.metal] * 0.7) }
/** The double thread is as long as this: half, and a sixth less for the twisting. */
export const cordOf = (w: Wire) => (w.l / 2) * (40 / 48)
export const PLACES = 8, FLAT = 0.64
export const flatOf = () => new Array<number>(PLACES).fill(1)
export function beat(f: number[], k: number): 'good' | 'thin' { if (f[k] < 0.4) return 'thin'; f.forEach((_, i) => { const d = Math.abs(i - k); if (d < 2) f[i] *= d ? 0.94 : 0.8 }); return 'good' }
export const meanOf = (f: readonly number[]) => f.reduce((s, v) => s + v, 0) / f.length
export const flatEnough = (f: readonly number[]) => Math.max(...f) <= FLAT + 0.08 && meanOf(f) <= FLAT
export const uneven = (f: readonly number[]) => Math.max(...f) / Math.min(...f) > 1.45

/* ---- the scrolls: how full each opening of the leaf is; 1 touches the frame all round */
export const FULL = [0.88, 1.06] as const, MOST = 1.3, SOME = 0.5
export type Lie = 'empty' | 'loose' | 'full' | 'crowded'
export const lieOf = (v: number): Lie => (v < 0.02 ? 'empty' : v < FULL[0] ? 'loose' : v <= FULL[1] ? 'full' : 'crowded')

/* ---- what came of it */
export type Finding = 'thread.fine' | 'thread.stout' | 'snaps.none' | 'snaps.some' | 'pull.even' | 'pull.stops' | 'fire.good' | 'fire.melted' | 'twist.tight' | 'twist.loose' | 'flat.even' | 'flat.uneven' | 'fill.full' | 'fill.loose' | 'fill.crowded'
export function judge(w: Wire, n: Tally, twist: number, flat: readonly number[], fill: readonly number[]): Finding[] {
  const lies = fill.map(lieOf), loose = lies.filter((l) => l === 'loose' || l === 'empty').length, tight = lies.filter((l) => l === 'crowded').length
  return [last(w) ? 'thread.fine' : 'thread.stout', n.snaps ? 'snaps.some' : 'snaps.none', n.stops > 1 ? 'pull.stops' : 'pull.even', n.melts ? 'fire.melted' : 'fire.good', twist >= TIGHT ? 'twist.tight' : 'twist.loose', uneven(flat) ? 'flat.uneven' : 'flat.even', loose + tight <= 1 ? 'fill.full' : loose >= tight ? 'fill.loose' : 'fill.crowded']
}
export const GOOD = /fine|none|pull\.even|good|tight|flat\.even|full/
export const marks = (l: readonly Finding[]) => 30 + 10 * l.filter((f) => GOOD.test(f)).length
