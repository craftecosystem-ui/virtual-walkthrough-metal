/**
 * What the wax, the clay and the brass do. The bell is cut in thought into slices from its crown (0) to its lip (ROWS), and round about into columns. The wax says how thick each slice is; the metal then has to run into just that space.
 * It is cast with its mouth up: the metal comes in at the lip, falls to the crown and rises again. What freezes on the way stays a gap, and where one stream met another gone stiff there is a seam.
 * No picture and no sound in here: scene.ts draws this and tests/unit/metal-game-pour.test.ts plays it.
 * Lengths in millimetres, heat in degrees Celsius, angles in degrees away from the runner. The heats and speeds are ours, set so that a pour of four to seven seconds fills the bell; no page read gives them.
 */
export const ROWS = 64, COLS = 24, ROOM = 25
export type Step = 'wax' | 'vents' | 'clay' | 'fire' | 'melt' | 'pour' | 'break' | 'cut' | 'ring'
export const STEPS: readonly Step[] = ['wax', 'vents', 'clay', 'fire', 'melt', 'pour', 'break', 'cut', 'ring']
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
/** Runs downwards too, where a is above b. */
export const smooth = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k) }
const TAU = Math.PI * 2

/* ---- the shape of the core: from the crown down to the lip, which lies at height 0 */
const LINE: readonly [r: number, y: number][] = [[0, 75], [6, 74.6], [12, 73], [17.5, 69.6], [21.4, 64.2], [23.8, 57], [25.6, 47], [27.6, 36], [30, 25], [33, 14.5], [36.8, 5], [39.4, 0]]
export interface Ring { r: number; y: number; /** the way out of the skin */ nr: number; ny: number }
/** The core in even steps along its skin, and how long that skin is. */
export const { rings: CORE, long: LONG } = (() => {
  const fine: [number, number][] = [], at = (i: number) => LINE[Math.max(0, Math.min(LINE.length - 1, i))]
  for (let i = 0; i < LINE.length - 1; i++) for (let j = 0; j < 12; j++) { const t = j / 12, [p, a, b, q] = [i ? at(i - 1) : ([-LINE[1][0], LINE[1][1]] as const), at(i), at(i + 1), at(i + 2)], f = (k: 0 | 1) => 0.5 * (2 * a[k] + (b[k] - p[k]) * t + (2 * p[k] - 5 * a[k] + 4 * b[k] - q[k]) * t * t + (3 * a[k] - p[k] - 3 * b[k] + q[k]) * t ** 3); fine.push([Math.max(0, f(0)), f(1)]) }
  fine.push([...LINE[LINE.length - 1]] as [number, number]); const far = [0]; for (let i = 1; i < fine.length; i++) far.push(far[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]))
  const long = far[far.length - 1], rings: Ring[] = []; let i = 1
  for (let k = 0; k < ROWS; k++) { const s = (k / (ROWS - 1)) * long; while (i < far.length - 1 && far[i] < s) i++; const t = (s - far[i - 1]) / (far[i] - far[i - 1]), a = fine[i - 1], b = fine[i], w = Math.hypot(b[0] - a[0], b[1] - a[1]); rings.push({ r: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, nr: -(b[1] - a[1]) / w, ny: (b[0] - a[0]) / w }) }
  rings[0].nr = 0; rings[0].ny = 1; return { rings, long }
})()
const PACE = LONG / (ROWS - 1), mm = (k: number) => k * PACE

export interface Metal { t: number; /** 1 whole lumps, 0 all run together */ solid: number; /** what too great a heat did to it */ gas: number }
export interface Fill { level: number[]; front: number[]; frozen: boolean[]; seam: Float32Array; air: Float32Array; used: number; /** the stream now, 0 to 1 */ flow: number; time: number; over: boolean; /** cut short by a halt */ spilt: number }
export interface Bell {
  wax: number[]; vents: number[]; clay: number[]
  mould: { t: number; wax: number }; metal: Metal; fill: Fill
  /** Pieces of the burnt clay still on the bell. */ shell: boolean[]
  /** How far the runner and each vent are sawn through. */ sawn: number[]; bright: number
}
export const BANDS = 4, ROUND = 7
const still = (): Fill => ({ level: new Array<number>(COLS).fill(0), front: new Array<number>(COLS).fill(0), frozen: new Array<boolean>(COLS).fill(false), seam: new Float32Array(ROWS * COLS), air: new Float32Array(ROWS * COLS), used: 0, flow: 0, time: 0, over: false, spilt: 0 })
export const fresh = (): Bell => ({ wax: new Array<number>(ROWS).fill(0), vents: [], clay: new Array<number>(ROWS).fill(0), mould: { t: ROOM, wax: 1 }, metal: { t: ROOM, solid: 1, gas: 0 }, fill: still(), shell: new Array<boolean>(BANDS * ROUND).fill(true), sawn: [0], bright: 0 })

/* ---- wax and clay: laid on where the hand is, while the core turns */
export const GOOD: readonly [number, number] = [2.2, 4.2], MOST = 6
/** One thread of wax after another beside the last. Over a wall that is thick enough it goes on more slowly. `off` takes wax away. */
export function wind(q: Bell, at: number, dt: number, off = false) { for (let k = 0; k < ROWS; k++) { const d = Math.abs(mm(k) - at * LONG), g = 1 - smooth(2.5, 7.5, d); if (g > 0) q.wax[k] = clamp(q.wax[k] + (off ? -3.2 : 4 * (1 - 0.8 * smooth(2.6, 3.9, q.wax[k]))) * g * dt, 0, MOST) } }
export const COAT = 9
export function smear(q: Bell, at: number, dt: number) { for (let k = 0; k < ROWS; k++) { const d = Math.abs(mm(k) - at * LONG), g = 1 - smooth(6, 15, d); if (g > 0) q.clay[k] = Math.min(12, q.clay[k] + 15 * (1 - 0.85 * smooth(8, 11, q.clay[k])) * g * dt) } }

/* ---- vents */
export const TOP_VENTS = 3
export const apart = (a: number, b: number) => { const d = Math.abs((((a - b) % 360) + 540) % 360 - 180); return d }
/** Sets a rod of wax there, or takes away the one that stands there. None stands on the runner. */
export function vent(q: Bell, at: number): boolean { const a = ((at % 360) + 360) % 360, i = q.vents.findIndex((v) => apart(v, a) < 20); if (i >= 0) q.vents.splice(i, 1); else if (apart(a, 0) < 25 || q.vents.length >= TOP_VENTS) return false; else q.vents.push(a); q.sawn = new Array<number>(q.vents.length + 1).fill(0); return true }
/** How much of the wall, from the lip down, keeps its air because no way out is near. */
export const pocket = (vents: readonly number[], at: number) => 0.25 * smooth(110, 200, Math.min(apart(at, 0) + 40, ...vents.map((v) => apart(at, v))))

/* ---- fire */
/** The bed of coals: 0 dead, 1 white. Left alone it sinks to a red glow. */
export const kindle = (fire: number, blowing: boolean, dt: number) => (blowing ? fire + (1 - fire) * (1 - Math.exp(-dt * 0.5)) : fire + (0.3 - fire) * (1 - Math.exp(-dt * 0.22)))
export const fireHeat = (fire: number) => 640 + 830 * fire
export function bake(q: Bell, fire: number, dt: number) { const m = q.mould; m.t = Math.min(860, m.t + (fireHeat(fire) - 220 - m.t) * (1 - Math.exp(-dt * 0.17))); m.wax = Math.max(0, m.wax - dt * 0.2 * smooth(80, 330, m.t)) }
export const MELTS = 930, READY = 1015, FLARES = 1150
export type Heat = 'solid' | 'thick' | 'ready' | 'flare'
export const heatOf = (m: Metal): Heat => (m.solid > 0 ? 'solid' : m.t < READY ? 'thick' : m.t < FLARES ? 'ready' : 'flare')
export function melt(q: Bell, fire: number, dt: number) {
  const m = q.metal, hot = fireHeat(fire); if (m.solid > 0 && m.t >= MELTS && hot > MELTS) { m.solid = Math.max(0, m.solid - (dt * 0.2 * (hot - MELTS)) / 330); m.t = MELTS } else { m.t += (hot - m.t) * (1 - Math.exp(-dt * (m.solid > 0 ? 0.34 : 0.2))); if (m.solid > 0) m.t = Math.min(m.t, MELTS); else if (m.t < MELTS) m.t = MELTS }
  if (m.t > FLARES) m.gas = Math.min(1, m.gas + (dt * (m.t - FLARES)) / 420)
}

/* ---- the pour */
const PER = CORE.map((c) => (TAU * Math.max(c.r, 4) * PACE) / COLS)
export const wallAt = (q: Bell, k: number) => Math.max(0.5, q.wax[Math.max(0, Math.min(ROWS - 1, Math.round(k)))])
export const needed = (q: Bell) => { let s = 0; for (let k = 0; k < ROWS; k++) s += PER[k] * COLS * wallAt(q, k); return s }
/** What the crucible holds, in bells. The emptier it is, the further it has to be tipped. */
export const HOLDS = 1.4
export const streamOf = (tilt: number, used: number) => clamp((tilt - 0.14 - (0.5 * used) / HOLDS) / 0.36)
export type Stream = 'none' | 'slow' | 'steady' | 'fast'
export const SLOW = 0.3, FAST = 0.76
export const streamIs = (flow: number): Stream => (flow <= 0.01 ? 'none' : flow < SLOW ? 'slow' : flow <= FAST ? 'steady' : 'fast')
/** The front of the metal is stiff below the first and stands still below the second. */
export const STIFF = 932, SET = 896
const lean = Array.from({ length: COLS }, (_, c) => 1.7 * Math.cos((c / COLS) * TAU) + 0.7 * Math.sin(c * 2.4) + 0.4 * Math.sin(c * 5.1 + 1))
export const angleOf = (c: number) => (c / COLS) * 360
/** Lets some of the pour pass. `ease` keeps the heat longer for whoever wants more time. */
export function pour(q: Bell, tilt: number, dt: number, ease = 1) {
  const f = q.fill, m = q.metal; if (f.over) { f.flow = 0; return } if (f.time === 0 && streamOf(tilt, 0) <= 0) return
  const all = needed(q), flow = (f.flow = f.used >= HOLDS ? 0 : streamOf(tilt, f.used)); f.time += dt; m.t -= 7 * dt * ease; f.used += (flow * dt) / 2.7
  const top = f.level.map((_, c) => (ROWS - 1) * (1 - pocket(q.vents, angleOf(c)))), open = f.level.map((v, c) => !f.frozen[c] && v < top[c]); let low = ROWS, share = 0
  for (let c = 0; c < COLS; c++) if (open[c]) low = Math.min(low, f.level[c] - lean[c]); const w = f.level.map((v, c) => (open[c] ? Math.exp(-(v - lean[c] - low) * 0.55) : 0)); for (const v of w) share += v
  const rough = smooth(FAST - 0.04, 1, flow), blows = q.vents.length ? 0 : 0.35 * smooth(0.45, 0.9, f.used)
  for (let c = 0; c < COLS; c++) {
    if (!open[c]) continue; const k = Math.min(ROWS - 1, Math.floor(f.level[c])), wall = wallAt(q, k), far = (1 - Math.cos((c / COLS) * TAU)) / 2, come = m.t - 26 * far
    if (f.front[c] === 0) f.front[c] = come - 10
    f.front[c] += (come - f.front[c]) * (1 - Math.exp(-4 * flow * dt)) - ((1.5 * ease * (0.55 + 0.45 * smooth(0, 0.3, flow)) * (f.front[c] - q.mould.t)) / wall) * dt
    let v = share ? ((flow * dt) / 2.7) * all * (w[c] / share) : 0; const cell = k * COLS + c
    if (f.front[c] < STIFF) f.seam[cell] = Math.min(1, f.seam[cell] + dt * 2.2 * smooth(STIFF, SET, f.front[c]))
    if (flow <= 0.01) f.seam[cell] = Math.min(1, f.seam[cell] + dt * 1.6 * smooth(1010, 930, f.front[c])) // a stream that stops leaves a skin
    f.air[cell] = Math.min(1, f.air[cell] + dt * (flow > 0.01 ? 2.6 * rough + 2.5 * m.gas + blows : 0))
    if (f.front[c] < SET) { f.frozen[c] = true; continue }
    while (v > 0 && f.level[c] < top[c]) { const j = Math.min(ROWS - 1, Math.floor(f.level[c])), room = PER[j] * wallAt(q, j) * (Math.min(j + 1, top[c]) - f.level[c]); if (v < room) { f.level[c] += v / (PER[j] * wallAt(q, j)); v = 0 } else { v -= room; f.level[c] = Math.min(j + 1, top[c]) } }
    if (f.level[c] >= top[c] - 1e-6) f.level[c] = top[c]
  }
  if (f.level.every((v, c) => f.frozen[c] || v >= top[c] - 1e-6) || (f.used >= HOLDS && f.front.every((t, c) => !open[c] || t < SET))) { f.over = true; f.flow = 0 }
}
/** How far the wall is whole at some angle from the runner, in slices. */
export function reach(q: Bell, at: number) { const x = ((((at % 360) + 360) % 360) / 360) * COLS, a = Math.floor(x) % COLS, k = x - Math.floor(x), s = k * k * (3 - 2 * k); return q.fill.level[a] * (1 - s) + q.fill.level[(a + 1) % COLS] * s }

/* ---- out of the clay */
export const pieceAt = (row: number, at: number) => { const a = (((at % 360) + 360) % 360) / 360; return clamp(Math.floor((row / ROWS) * BANDS), 0, BANDS - 1) * ROUND + (Math.floor(a * ROUND) % ROUND) }
/** One tap: the piece under the hammer comes off, and a neighbour that has lost its hold with it. */
export function crack(q: Bell, i: number): number[] {
  const off: number[] = [], take = (k: number) => { if (q.shell[k]) { q.shell[k] = false; off.push(k) } }, b = Math.floor(i / ROUND), r = i % ROUND; take(i)
  for (const [y, x] of [[b, r + 1], [b, r - 1], [b + 1, r], [b - 1, r]]) { if (y < 0 || y >= BANDS) continue; const k = y * ROUND + ((x + ROUND) % ROUND), left = [[y, x + 1], [y, x - 1], [y + 1, x], [y - 1, x]].filter(([v, u]) => v >= 0 && v < BANDS && q.shell[v * ROUND + ((u + 2 * ROUND) % ROUND)]).length; if (left <= 1) take(k) }
  return off
}
/** The saw goes through the runner first, then through each vent; after that the file and the brush make the brass bright. */
export function saw(q: Bell, dt: number): 'saw' | 'file' | 'done' { const i = q.sawn.findIndex((v) => v < 1); if (i >= 0) { q.sawn[i] = Math.min(1, q.sawn[i] + dt * (i ? 1.1 : 0.62)); return 'saw' } if (q.bright >= 1) return 'done'; q.bright = Math.min(1, q.bright + dt * 0.3); return 'file' }

/* ---- how far a step is, and what came of it */
const mean = (l: ArrayLike<number>) => { let s = 0; for (let i = 0; i < l.length; i++) s += l[i]; return s / l.length }
export function progress(q: Bell, step: Step): number {
  if (step === 'wax') return mean(q.wax.map((v) => clamp(v / GOOD[0]))); if (step === 'vents') return q.vents.length ? Math.min(1, 0.5 + q.vents.length / 4) : 0
  if (step === 'clay') return mean(q.clay.map((v) => clamp(v / COAT))); if (step === 'fire') return 1 - q.mould.wax
  if (step === 'melt') return clamp((1 - q.metal.solid) * 0.7 + 0.3 * clamp((q.metal.t - MELTS) / (READY - MELTS))); if (step === 'pour') return q.fill.over ? 1 : Math.min(0.99, mean(q.fill.level) / (ROWS - 1))
  if (step === 'break') return q.shell.filter((v) => !v).length / q.shell.length; if (step === 'cut') return 0.7 * mean(q.sawn) + 0.3 * q.bright; return 1
}
/** From here on one may go to the next step, or stay and make it better. A thin wall, a bell without vents or a cold melt may go on too: the metal will show it. */
export function enough(q: Bell, step: Step): boolean {
  if (step === 'wax') return Math.min(...q.wax) >= 0.9; if (step === 'vents') return true; if (step === 'clay') return Math.min(...q.clay) >= COAT * 0.6
  if (step === 'fire') return q.mould.wax <= 0; if (step === 'melt') return q.metal.solid <= 0; if (step === 'cut') return q.sawn.every((v) => v >= 1); return progress(q, step) >= 1
}
export type Finding = 'wall.even' | 'wall.uneven' | 'wall.thin' | 'lip.whole' | 'lip.gap' | 'skin.sound' | 'skin.pores' | 'skin.seam'
/** Without the last slices at both ends, where the hand hardly reaches. */
const body = (q: Bell) => q.wax.slice(3, -2)
export const gapOf = (q: Bell) => 1 - Math.min(...q.fill.level) / (ROWS - 1), poresOf = (q: Bell) => mean(q.fill.air), seamOf = (q: Bell) => mean(q.fill.seam) * 6
export function judge(q: Bell): Finding[] {
  const w = body(q), lo = Math.min(...w), hi = Math.max(...w), l: Finding[] = [lo < 1.6 ? 'wall.thin' : hi / lo > 1.75 ? 'wall.uneven' : 'wall.even', gapOf(q) > 0.012 ? 'lip.gap' : 'lip.whole']
  if (poresOf(q) > 0.07) l.push('skin.pores'); if (seamOf(q) > 0.06) l.push('skin.seam'); if (l.length === 2 && l[1] === 'lip.whole') l.push('skin.sound'); return l
}
export const whole = (q: Bell) => gapOf(q) <= 0.012 && poresOf(q) <= 0.07 && seamOf(q) <= 0.06
/** For the best result: a hundred at most, and under fifty for a bell with a gap. */
export function marks(q: Bell) { const l = judge(q), wall = l[0] === 'wall.even' ? 0 : l[0] === 'wall.uneven' ? 12 : 18, lost = wall + 260 * Math.max(0, gapOf(q) - 0.012) + 420 * Math.max(0, poresOf(q) - 0.02) + 200 * Math.max(0, Math.min(0.4, seamOf(q)) - 0.02); return Math.round(clamp(100 - lost, 5, l.includes('lip.gap') ? 49 : 100)) }
/** The voice of the bell: how high (hertz), how long (seconds), how much it rattles and how dull it is (0 to 1). A whole one sings, a gap, a seam or many pores choke it. */
export function voice(q: Bell) { const bad = clamp(6 * gapOf(q) + 3 * Math.max(0, poresOf(q) - 0.02) + 5 * Math.max(0, seamOf(q) - 0.03)); return { high: 1180 * (0.72 + 0.09 * mean(q.wax)), long: 5.2 * (1 - bad) ** 2 + 0.22, rattle: bad, dull: clamp(bad * 0.9) } }
/** The same wax and the same vents once more, with the metal of the bell that failed. */
export function again(q: Bell) { q.mould = { t: 560, wax: 0 }; q.metal = { t: ROOM, solid: 1, gas: 0 }; q.fill = still(); q.shell.fill(true); q.sawn.fill(0); q.bright = 0 }
