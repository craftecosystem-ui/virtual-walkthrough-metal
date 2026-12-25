import { widthFor } from './metals.ts'
import { blank, finish, hiss, RATE, ring, seeded, type Partial } from './tone.ts'

export const SA = 132
const STEPS = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8], NAMES = ['sa', 're', 'ga', 'ma', 'pa', 'dha', 'ni'] as const
export type Step = (typeof NAMES)[number]
export interface Hung { n: number; step: Step; octave: 1 | 2 | 3; hz: number; width: number; az: number; at: [number, number, number] }

export const LIP = { y: 15.4, from: 59.6, to: 64.8 }, ROUND = 63.2, HANGS = 2.3, FIRST = 72, LAST = 108
export const CARILLON: readonly Hung[] = Array.from({ length: 15 }, (_, n) => {
  const octave = (1 + Math.floor(n / 7)) as 1 | 2 | 3, hz = SA * 2 ** octave * STEPS[n % 7], az = FIRST + ((LAST - FIRST) * n) / 14, a = (az * Math.PI) / 180
  return { n, step: NAMES[n % 7], octave, hz, width: widthFor(hz), az, at: [ROUND * Math.sin(a), LIP.y + HANGS, -ROUND * Math.cos(a)] }
})

export const TUNED: readonly [name: string, ratio: number, gain: number, stays: number][] = [
  ['hum', 0.5, 0.42, 1], ['prime', 1, 0.62, 0.62], ['tierce', 1.2, 0.7, 0.55], ['quint', 1.5, 0.2, 0.3], ['nominal', 2, 1, 0.34],
  ['tenth', 2.5, 0.3, 0.17], ['eleventh', 2.67, 0.24, 0.15], ['twelfth', 3, 0.5, 0.17], ['double', 4, 0.34, 0.11], ['upper', 5.05, 0.2, 0.075], ['top', 6.2, 0.13, 0.055],
]
export const HUM_STAYS = 2640
export function partialsOf(b: Hung, hard = 1): Partial[] {
  const rnd = seeded(7001 + b.n), long = Math.min(20, HUM_STAYS / (b.hz * 0.5)), soft = 1 - Math.min(1, Math.max(0, hard))
  return TUNED.flatMap(([, ratio, gain, stays]) => {
    const hz = b.hz * ratio, g = gain * 10 ** ((-soft * 9 * Math.log2(Math.max(1, ratio))) / 20), apart = 0.12 + 0.28 * rnd(), share = 0.62 + 0.2 * rnd(), t60 = long * stays
    return [{ hz: hz - apart * (1 - share), gain: g * share, t60 }, { hz: hz + apart * share, gain: g * (1 - share), t60: t60 * 0.94 }]
  })
}
export const secondsOf = (b: Hung) => Math.min(9, 2.5 + 1.1 * (HUM_STAYS / b.hz) * 0.5)
export function strike(b: Hung, hard = 1, rate = RATE): Float32Array {
  const out = ring(blank(secondsOf(b), rate), partialsOf(b, hard), 0, rate)
  hiss(out, seeded(9100 + b.n), { gain: 1.3 * hard, rise: 0.0006, fall: 0.006, low: b.hz * 2, high: Math.min(8500, b.hz * 9) }, rate)
  return finish(out, 0.35 + 0.5 * hard, 1.2, rate)
}

export interface Played { n: number; at: number; hard: number }
export const REST = 0.18
export function mayPlay(last: Readonly<Record<number, number>>, n: number, now: number): boolean { return n >= 0 && n < CARILLON.length && now - (last[n] ?? -Infinity) >= REST }
