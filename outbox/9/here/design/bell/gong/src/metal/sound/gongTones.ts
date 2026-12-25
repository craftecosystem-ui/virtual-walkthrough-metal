import type { Blow } from '../world/gong'
import { SA } from './tuning'

export type Voice = 'first' | 'second' | 'sway' | 'pairs' | 'three' | 'twice' | 'sum' | 'less' | 'thrice' | 'veil' | 'knock'
interface Partial_ { hz: number; ring: number }
interface Sound { of: 'measured' | 'made'; parts: Partial_[]; gain: number }
export const LOW = 61.75, HIGH = 121.25, PITCH = SA / 2 / LOW
export const VOICES: Record<Voice, Sound> = {
  first: { of: 'measured', gain: 1, parts: [{ hz: LOW, ring: 15 }] },
  second: { of: 'measured', gain: 0.62, parts: [{ hz: HIGH, ring: 11 }] },
  sway: { of: 'measured', gain: 0.5, parts: [{ hz: 92, ring: 8 }, { hz: 101, ring: 8 }] },
  pairs: { of: 'measured', gain: 0.34, parts: [{ hz: 150.25, ring: 7 }, { hz: 153.25, ring: 7 }, { hz: 160, ring: 6.5 }, { hz: 162.5, ring: 6.5 }] },
  three: { of: 'measured', gain: 0.4, parts: [{ hz: 236, ring: 5 }] },
  twice: { of: 'measured', gain: 1, parts: [{ hz: 2 * LOW, ring: 7.5 }] },
  sum: { of: 'measured', gain: 1, parts: [{ hz: LOW + HIGH, ring: 6.3 }] },
  less: { of: 'measured', gain: 1, parts: [{ hz: HIGH - LOW, ring: 6.3 }] },
  thrice: { of: 'measured', gain: 1, parts: [{ hz: 3 * LOW, ring: 5 }] },
  veil: { of: 'made', gain: 0.22, parts: [309, 353, 402, 447, 521, 588, 655, 742, 838, 951, 1087, 1240].map((hz) => ({ hz, ring: 3.2 * (309 / hz) ** 0.5 })) },
  knock: { of: 'made', gain: 0.3, parts: [{ hz: 74, ring: 0.16 }, { hz: 171, ring: 0.1 }, { hz: 390, ring: 0.05 }] },
}
export const NAMES = Object.keys(VOICES) as Voice[]
export const SECONDS = 13, RATE = 8000

const hump = (u: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, u)))
const cap = (u: number, zero: number) => Math.cos((Math.PI / 2) * (u / zero))
export const SHAPE = {
  first: (u: number) => (u < 0.82 ? cap(u, 0.82) : -0.18 * hump((u - 0.82) / 0.18)),
  second: (u: number) => (u < 0.42 ? cap(u, 0.42) : -0.75 * hump((u - 0.42) / 0.58)),
  sway: (u: number) => hump(u),
  pairs: (u: number) => 0.25 + 0.75 * hump(u),
  three: (u: number) => hump(u) ** 1.5,
}
const touch = (hard: number) => 0.0065 * (Math.max(0.08, hard) / 0.55) ** -0.2
export function pulse(hz: number, seconds: number) { const q = 2 * hz * seconds, d = 1 - q * q; return Math.abs(d) < 1e-3 ? Math.PI / 4 : Math.abs(Math.cos((Math.PI * q) / 2) / d) }

export function voicing({ hard, place }: Blow): Record<Voice, number> {
  const h = Math.min(1, Math.max(0, hard)), u = Math.min(1, Math.max(0, place)), force = 0.12 + 0.88 * h, long = touch(h), plain = (v: keyof typeof SHAPE) => VOICES[v].gain * force * Math.abs(SHAPE[v](u)) * pulse(VOICES[v].parts[0].hz * PITCH, long)
  const first = plain('first'), second = plain('second')
  return {
    first, second, sway: plain('sway'), pairs: plain('pairs'), three: plain('three'),
    twice: BEND * first * first, sum: 1.1 * BEND * first * second, less: 0.6 * BEND * first * second, thrice: 0.7 * (BEND * first) ** 2 * first,
    veil: VOICES.veil.gain * Math.max(0, h - 0.6) ** 1.5 * 4, knock: VOICES.knock.gain * force * (0.7 + 0.6 * u),
  }
}
const FAIR = 0.7
const BEND = (() => { const long = touch(FAIR), force = 0.12 + 0.88 * FAIR, a = force * pulse(LOW * PITCH, long), b = VOICES.second.gain * force * pulse(HIGH * PITCH, long); return b / (a * a) })()

export function sing(voice: Voice, rate = RATE, seconds = SECONDS): Float32Array {
  const out = new Float32Array(Math.ceil(rate * seconds)), s = VOICES[voice], late = voice === 'veil' ? 0.45 : 0.0035
  s.parts.forEach((p, i) => {
    const w = (2 * Math.PI * p.hz * PITCH) / rate; if (w >= Math.PI * 0.95) return
    const r = 10 ** (-3 / (p.ring * rate)), c = 2 * r * Math.cos(w), rr = r * r, g = 1 / Math.sqrt(s.parts.length); let a = 0, b = Math.sin(w) * r
    if (i % 2) { b = Math.sin(w + 1.1) * r; a = Math.sin(1.1) }
    for (let n = 0; n < out.length; n++) { out[n] += a * g; const next = c * b - rr * a; a = b; b = next }
  })
  const end = Math.round(rate * 0.5); for (let n = 0; n < out.length; n++) out[n] *= (1 - Math.exp(-n / (late * rate))) * Math.min(1, (out.length - n) / end)
  return out
}
export function stroke(blow: Blow, sung: Record<Voice, Float32Array>): Float32Array {
  const g = voicing(blow), out = new Float32Array(sung.first.length); for (const v of NAMES) { const a = g[v], q = sung[v]; if (a > 1e-4) for (let n = 0; n < out.length; n++) out[n] += a * q[n] }
  return out
}
export const toneAt = (blow: Blow, seconds: number): { hz: number; push: number }[] => { const g = voicing(blow); return NAMES.filter((v) => VOICES[v].of === 'measured').flatMap((v) => VOICES[v].parts.map((p) => ({ hz: p.hz * PITCH, push: g[v] * (p.hz / LOW) ** 2 * 10 ** ((-3 * seconds) / p.ring) }))) }
export const loudest = (blow: Blow, seconds: number) => toneAt(blow, seconds).reduce((a, b) => (b.push > a.push ? b : a))
