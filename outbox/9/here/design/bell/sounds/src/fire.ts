import { blank, finish, hiss, RATE, ring, seeded } from './tone.ts'

export type Hammer = 'smith' | 'light' | 'trip'
export interface Blow { at: number; who: Hammer; hard: number }
export const PLACES: Record<Hammer | 'furnace', [number, number, number]> = { smith: [6.7, -8.1, -11.6], light: [6.7, -8.1, -11.6], trip: [-7.31, -8.1, 17.21], furnace: [-16.53, -7.8, 9.16] }
export const HEAT = { blows: [9, 15], rest: [11, 19], beat: 0.62 } as const
export function blowsBetween(from: number, to: number, seed = 1224): Blow[] {
  const rnd = seeded(seed), out: Blow[] = []; let t = 2 + 3 * rnd()
  while (t < to) {
    const n = Math.round(HEAT.blows[0] + (HEAT.blows[1] - HEAT.blows[0]) * rnd()), trip = rnd() < 0.3
    for (let k = 0; k < n; k++) { const cools = 1 - (0.25 * k) / n; out.push({ at: t, who: trip ? 'trip' : 'smith', hard: (trip ? 0.95 : 0.7 + 0.3 * rnd()) * cools }); if (!trip && k % 3 === 2) out.push({ at: t + HEAT.beat * 0.5, who: 'light', hard: 0.3 + 0.15 * rnd() }); t += trip ? 0.8 : HEAT.beat * (0.96 + 0.08 * rnd()) }
    t += HEAT.rest[0] + (HEAT.rest[1] - HEAT.rest[0]) * rnd()
  }
  return out.filter((b) => b.at >= from && b.at < to).sort((a, b) => a.at - b.at)
}
const ANVIL = [[1, 1, 0.5], [1.52, 0.7, 0.42], [2.31, 0.8, 0.34], [2.9, 0.4, 0.26], [3.73, 0.5, 0.2], [4.6, 0.3, 0.14]] as const
export function blow(who: Hammer, n: number, hard = 1, rate = RATE): Float32Array {
  const rnd = seeded(600 + n * 13 + (who === 'trip' ? 500 : who === 'light' ? 900 : 0)), out = blank(who === 'trip' ? 0.9 : 0.75, rate), trip = who === 'trip', base = (trip ? 520 : 1180) * (0.99 + 0.02 * rnd()), hot = trip ? 0.35 : who === 'light' ? 1 : 0.6
  ring(out, ANVIL.map(([r, g, t]) => ({ hz: base * r, gain: g * hot * 0.5 * (0.6 + 0.4 * hard) * (0.7 + 0.6 * rnd()), t60: t * (trip ? 0.7 : 1) })), 0, rate)
  ring(out, [{ hz: trip ? 58 : 105, gain: (trip ? 1.5 : 0.6) * hard, t60: trip ? 0.32 : 0.12 }, { hz: trip ? 96 : 190, gain: (trip ? 0.8 : 0.4) * hard, t60: trip ? 0.2 : 0.09 }], 0, rate)
  hiss(out, rnd, { gain: 1.2 * hard, rise: 0.0006, fall: trip ? 0.02 : 0.007, low: trip ? 200 : 700, high: trip ? 2600 : 6500 }, rate)
  return finish(out, 0.35 + 0.5 * hard, 0.2, rate)
}
export function furnace(seconds: number, rate = RATE): Float32Array {
  const n = Math.ceil(seconds * rate), f = Math.ceil(0.8 * rate), rnd = seeded(77), raw = new Float32Array(n + f), out = new Float32Array(n); let a = 0, b = 0, c = 0, puff = 1
  for (let i = 0; i < raw.length; i++) { if (i % 600 === 0) puff += 0.08 * (0.55 + 0.9 * rnd() - puff); const w = rnd() * 2 - 1, air = 0.72 + 0.28 * Math.sin((2 * Math.PI * i * Math.round(seconds / 3.4)) / n); a += 0.055 * (w - a); b += 0.055 * (a - b); c += 0.007 * (b - c); raw[i] = (b - c) * puff * air + 0.03 * a * air }
  for (let i = 0; i < n; i++) out[i] = raw[i + f]
  for (let i = 0; i < f; i++) { const u = ((i / f) * Math.PI) / 2; out[n - f + i] = raw[n + i] * Math.cos(u) + raw[i] * Math.sin(u) }
  let m = 0; for (const v of out) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) out[i] *= 0.6 / m
  return out
}
