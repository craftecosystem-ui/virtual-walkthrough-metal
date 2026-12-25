export const TONES = ['hum', 'prime', 'tierce', 'quint', 'nominal'] as const
export type Tone = (typeof TONES)[number]
export const STROKES = ['whole', 'lip', 'lower', 'upper'] as const
export type Stroke = (typeof STROKES)[number]
type Five = readonly [number, number, number, number, number]
export const MEASURED: Record<Stroke, Five> = { whole: [18, 6, 10, 19, 8], lip: [2, 5, 2, 3, 4], lower: [4, 2, 2, 2, 2], upper: [0, 16, 1, 4, 0] }
export const SHARE = 0.25, FULL = 2, THIN = 1
export const SPAN: Record<Stroke, readonly [number, number]> = { whole: [0.15, 1], lip: [0.15, 0.3], lower: [0.2, 0.35], upper: [0.8, 0.95] }
export const WANTED: Five = [-2400, -1200, -900, -500, 0]
export const TRUE = 3
export const WALL = 24
export const NOMINAL = 932

export interface Bell { off: Five; taken: Record<Stroke, number> }
const NONE = { whole: 0, lip: 0, lower: 0, upper: 0 }
const five = (f: (i: number) => number): Five => [f(0), f(1), f(2), f(3), f(4)]
export const cast = (extra: Record<Stroke, number>): Bell => ({ off: five((i) => STROKES.reduce((s, k) => s + extra[k] * MEASURED[k][i] * SHARE, 0)), taken: NONE })
export const BELLS: readonly Record<Stroke, number>[] = [
  { whole: 4, lip: 0, lower: 0, upper: 4 }, { whole: 2, lip: 0, lower: 18, upper: 6 }, { whole: 4, lip: 14, lower: 0, upper: 4 }, { whole: 4, lip: 20, lower: 10, upper: 6 },
]
export const canCut = (b: Bell, k: Stroke, much = THIN) => b.taken[k] + much <= WALL
export function cut(b: Bell, k: Stroke, much = THIN): Bell {
  if (!canCut(b, k, much)) return b
  return { off: five((i) => b.off[i] - MEASURED[k][i] * SHARE * much), taken: { ...b.taken, [k]: b.taken[k] + much } }
}
export const apart = (b: Bell): Five => five((i) => b.off[i] - b.off[4])
export const worst = (b: Bell) => Math.max(...apart(b).map(Math.abs))
export const inTune = (b: Bell) => worst(b) <= TRUE + 1e-9
export const hertz = (b: Bell, i: number) => NOMINAL * 2 ** ((WANTED[i] + b.off[i]) / 1200)
export const wantedHertz = (b: Bell, i: number) => NOMINAL * 2 ** ((WANTED[i] + b.off[4]) / 1200)
export const beats = (b: Bell, i: number) => Math.abs(hertz(b, i) - wantedHertz(b, i))
export const GRAMS: Record<Stroke, number> = { whole: 750, lip: 170, lower: 170, upper: 170 }
export const shavings = (b: Bell) => STROKES.reduce((s, k) => s + b.taken[k] * GRAMS[k], 0)
export function way(b: Bell): Record<Stroke, number> | null {
  let best: Record<Stroke, number> | null = null, least = Infinity; const room = STROKES.map((k) => WALL - b.taken[k]), rel = STROKES.map((k) => five((i) => (MEASURED[k][i] - MEASURED[k][4]) * SHARE)), d = apart(b)
  for (let w = 0; w <= room[0] && w < least; w++) for (let l = 0; l <= room[1] && w + l < least; l++) for (let m = 0; m <= room[2] && w + l + m < least; m++) for (let u = 0; u <= room[3]; u++) {
    const n = w + l + m + u; if (n >= least) break
    let ok = true; for (let i = 0; i < 4 && ok; i++) ok = Math.abs(d[i] - w * rel[0][i] - l * rel[1][i] - m * rel[2][i] - u * rel[3][i]) <= TRUE + 1e-9
    if (ok) { least = n; best = { whole: w, lip: l, lower: m, upper: u } }
  }
  return best
}
export type State = 'tune' | 'true' | 'thin'
export const stateOf = (b: Bell): State => (inTune(b) ? 'true' : way(b) ? 'tune' : 'thin')
export function hint(b: Bell): Stroke | null { const w = inTune(b) ? null : way(b); return w && STROKES.reduce((m, k) => (w[k] > w[m] ? k : m)) }
