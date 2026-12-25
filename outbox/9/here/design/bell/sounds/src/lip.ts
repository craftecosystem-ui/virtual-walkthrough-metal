import { blank, finish, RATE, seeded } from './tone.ts'

export const STROUHAL = 0.2
export const EDGES = [{ name: 'rail wires', thick: 0.006, gain: 0.5 }, { name: 'petal edges', thick: 0.011, gain: 0.8 }, { name: 'rods of the small bells', thick: 0.02, gain: 1 }] as const
export interface Blow { speed: number; gain: number; cut: number; tones: { hz: number; gain: number }[] }
export const CALM = 2.5, FRESH = 11
export function blowing(gust: number, lee = 0): Blow {
  const g = Math.min(1, Math.max(0, gust)), speed = (CALM + (FRESH - CALM) * g) * (1 - 0.8 * Math.min(1, Math.max(0, lee))), force = (speed / FRESH) ** 2
  return { speed, gain: 0.02 + 0.3 * force, cut: 220 + 1100 * (speed / FRESH) ** 1.5, tones: EDGES.map((e) => ({ hz: (STROUHAL * speed) / e.thick, gain: speed < 4 ? 0 : 0.05 * e.gain * force * Math.min(1, (speed - 4) / 3) })) }
}
export function gustAt(t: number): number {
  const slow = 0.5 + 0.5 * Math.sin(t * 0.21 + 1.7 * Math.sin(t * 0.083)) * Math.sin(t * 0.047 + 1), quick = 0.12 * Math.sin(t * 0.9 + 2 * Math.sin(t * 0.31))
  return Math.min(1, Math.max(0, slow * 0.9 + 0.05 + quick * slow))
}
export function windAt(seconds: number, from = 0, side: 0 | 1 = 0, rate = RATE): Float32Array {
  const out = blank(seconds, rate), rnd = seeded(41 + side), ph = EDGES.map(() => rnd() * 6.28), wob = EDGES.map(() => 0); let a = 0, b = 0, deep = 0, blow = blowing(gustAt(from))
  for (let i = 0; i < out.length; i++) {
    const t = from + i / rate + side * 0.4; if (i % 240 === 0) { blow = blowing(gustAt(t)); EDGES.forEach((_, k) => { wob[k] += 0.12 * ((rnd() * 2 - 1) - wob[k]) }) }
    const k = 1 - Math.exp((-2 * Math.PI * blow.cut) / rate), n = rnd() * 2 - 1; a += k * (n - a); b += k * (a - b); deep += 0.004 * (b - deep)
    let v = (b - deep) * blow.gain * 3; EDGES.forEach((_, q) => { const w = blow.tones[q]; ph[q] += (2 * Math.PI * w.hz * (1 + 0.05 * wob[q])) / rate; v += Math.sin(ph[q]) * w.gain * (0.6 + 1.4 * Math.abs(wob[q])) }); out[i] = v
  }
  return finish(out, 0.6, 0.4, rate)
}
