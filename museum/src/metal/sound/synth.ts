import { BANDS, BIN, type Answer } from './rooms'
import { SA } from './tuning'

export const rest = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r() }; c.port2.postMessage(0) })
const off = (ch: number, n: number, rate: number) => new OfflineAudioContext(ch, Math.max(1, Math.ceil(n)), rate)
const R = Math.random, between = (a: number, b: number) => a + (b - a) * R()

async function noise(rate: number, seconds: number, ch = 1): Promise<AudioBuffer> {
  const b = new AudioBuffer({ numberOfChannels: ch, length: Math.ceil(seconds * rate), sampleRate: rate })
  for (let c = 0; c < ch; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i += 65536) { const e = Math.min(d.length, i + 65536); for (let k = i; k < e; k++) d[k] = R() * 2 - 1; await rest() } }
  return b
}
type Filt = [BiquadFilterType, number, number?, number?]
const chain = (c: BaseAudioContext, from: AudioNode, f: Filt[]) => { let n = from; for (const [type, hz, q, gain] of f) { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = Math.min(hz, c.sampleRate * 0.45); if (q !== undefined) b.Q.value = q; if (gain !== undefined) b.gain.value = gain; n.connect(b); n = b } return n }

export async function impulse(a: Answer, rate: number): Promise<AudioBuffer> {
  const long = Math.max(0.25, a.seconds * 0.75), len = Math.ceil((long + 0.05) * rate), c = off(2, len, rate), src = await noise(rate, long + 0.05, 2), bins = Math.min(a.late[0].length, Math.ceil(long / BIN))
  const first = new AudioBuffer({ numberOfChannels: 2, length: Math.min(len, Math.ceil(rate * 0.9)), sampleRate: rate })
  BANDS.forEach((f, b) => {
    const s = c.createBufferSource(); s.buffer = src
    const g = c.createGain(), curve = new Float32Array(bins + 1)
    const lo = b === 0 ? 20 : f / Math.SQRT2, hi = b === 5 ? Math.min(12000, rate / 2) : f * Math.SQRT2
    for (let i = 0; i < bins; i++) curve[i] = Math.sqrt((3 * a.late[b][i]) / (rate * BIN)) * (i > bins - 12 ? (bins - i) / 12 : 1)
    curve[bins] = 0
    g.gain.setValueCurveAtTime(curve, 0, bins * BIN)
    chain(c, s, [['highpass', lo, -5.33], ['highpass', lo, 2.32], ['lowpass', hi, -5.33], ['lowpass', hi, 2.32]]).connect(g).connect(c.destination); s.start()
  })
  const L = first.getChannelData(0), Rr = first.getChannelData(1)
  for (const e of a.early) {
    const side = e.dir[0], g = Math.min(...e.gain), bright = e.gain[5] / (e.gain[1] || 1)
    for (const [d, s] of [[L, -side], [Rr, side]] as const) { const at = (e.t - s * 0.00031) * rate, amp = g * (0.75 + 0.25 * s), n = 26; let y = 0; for (let k = 0; k < n; k++) { const i = Math.round(at) + k; if (i < 0 || i >= d.length) continue; const x = k === 0 ? 0.8 : (R() - 0.5) * 0.7 * Math.exp(-k / 7); y += (x - y) * (0.35 + 0.6 * bright); d[i] += y * amp } }
  }
  const s = c.createBufferSource(); s.buffer = first; s.connect(c.destination); s.start()
  return c.startRendering()
}

export function slices(b: AudioBuffer, seconds = 1.7): AudioBuffer[] {
  const n = Math.round(seconds * b.sampleRate), out: AudioBuffer[] = []
  for (let i = 0; i < b.length; i += n) { const m = Math.min(n, b.length - i), q = new AudioBuffer({ numberOfChannels: 2, length: m, sampleRate: b.sampleRate }); for (let c = 0; c < 2; c++) q.copyToChannel(b.getChannelData(c).subarray(i, i + m), c); out.push(q) }
  return out
}

async function loop(rate: number, seconds: number, draw: (c: OfflineAudioContext, noise: AudioBufferSourceNode) => AudioNode, fade = 0.6): Promise<AudioBuffer> {
  const n = Math.ceil(seconds * rate), f = Math.ceil(fade * rate), lead = Math.ceil(0.3 * rate), c = off(1, n + f + lead, rate), s = c.createBufferSource(); s.buffer = await noise(rate, seconds + fade + 0.4)
  draw(c, s).connect(c.destination); s.start(); const d = (await c.startRendering()).getChannelData(0), out = new AudioBuffer({ numberOfChannels: 1, length: n, sampleRate: rate }), o = out.getChannelData(0)
  o.set(d.subarray(lead, lead + n)); for (let i = 0; i < f; i++) { const u = ((i / f) * Math.PI) / 2; o[i] = d[lead + i] * Math.sin(u) + d[lead + n + i] * Math.cos(u) }
  return level(out, 0.1)
}
function level(b: AudioBuffer, rms: number, peak = 0.95): AudioBuffer {
  let s = 0, p = 0; for (let c = 0; c < b.numberOfChannels; c++) for (const v of b.getChannelData(c)) { s += v * v; p = Math.max(p, Math.abs(v)) }
  const k = Math.min(rms / Math.sqrt(s / (b.length * b.numberOfChannels) || 1), peak / (p || 1)); for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= k }
  return b
}
function wander(param: AudioParam, seconds: number, mid: number, depth: number, turns: number[]) {
  const n = 256, v = new Float32Array(n), ph = turns.map(() => R() * 6.28); for (let i = 0; i < n; i++) v[i] = mid * (1 + (depth * turns.reduce((s, k, j) => s + Math.sin((i / (n - 1)) * 6.2832 * k + ph[j]), 0)) / turns.length); param.setValueCurveAtTime(v, 0, seconds)
}
const TAIL = 0.95
export const LOOPS = {
  wind: (r: number) => loop(r, 13.1, (c, s) => { const g = c.createGain(); wander(g.gain, 13.1 + TAIL, 1, 0.3, [2, 5, 9]); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8; wander(f.frequency, 13.1 + TAIL, 330, 0.35, [3, 7]); s.connect(f); const l = chain(c, s, [['lowpass', 200, 0.5], ['highpass', 80, 0.6]]), k = c.createGain(), m = c.createGain(); k.gain.value = 0.6; m.gain.value = 0.55; f.connect(k).connect(g); l.connect(m).connect(g); return g }, 0.9),
  sing: (r: number) => loop(r, 17.3, (c, s) => { const all = c.createGain(); [[3, 1, [2, 5]], [4, 0.7, [3, 7]], [4.5, 0.45, [1, 6]], [6, 0.35, [4, 9]]].forEach(([k, a, w]) => { const g = c.createGain(); wander(g.gain, 17.3 + TAIL, a as number, 0.95, w as number[]); chain(c, s, [['bandpass', SA * (k as number), 34], ['bandpass', SA * (k as number), 20]]).connect(g).connect(all) }); return all }, 0.9),
  flame: async (r: number) => { const b = await loop(r, 8.9, (c, s) => { const g = c.createGain(); wander(g.gain, 8.9 + TAIL, 1, 0.6, [23, 41, 67]); chain(c, s, [['lowpass', 380, 0.5], ['highpass', 70, 0.7]]).connect(g); return g }), d = b.getChannelData(0); for (let k = 0; k < 16; k++) { const at = Math.floor(R() * d.length), a = between(0.03, 0.16), w = between(0.0006, 0.003) * r; for (let i = 0; i < w * 6; i++) d[(at + i) % d.length] += (R() * 2 - 1) * a * Math.exp(-i / w) } return level(b, 0.07) },
  // field crickets: three or four wing strokes to a chirp, near 4.5 kHz, several insects not quite together
  crickets: async (r: number) => {
    const T = 8.4, n = Math.ceil(T * r), b = new AudioBuffer({ numberOfChannels: 1, length: n, sampleRate: r }), d = b.getChannelData(0)
    for (let q = 0; q < 4; q++) { const f = between(4150, 4900), N = Math.round(T * between(1.9, 2.6)), amp = between(0.25, 1), st = R() < 0.5 ? 3 : 4; for (let k = 0; k < N; k++) for (let p = 0; p < st; p++) { const at = Math.floor(((k + between(-0.03, 0.03)) / N) * n + p * 0.036 * r + q * 9000), m = Math.floor(0.021 * r); for (let i = 0; i < m; i++) { const u = i / m; d[(((at + i) % n) + n) % n] += Math.sin((6.28318 * f * i) / r) * Math.sin(Math.PI * u) ** 1.3 * amp * (0.6 + 0.2 * p) } } await rest() }
    return level(b, 0.05)
  },
  // one field cricket by itself: three to five strokes of the wings to a chirp, each a clear tone that sinks a little; bouts of chirps with rests between them, never quite even
  chirps: async (r: number) => {
    const T = 19.7, n = Math.ceil(T * r), b = new AudioBuffer({ numberOfChannels: 1, length: n, sampleRate: r }), d = b.getChannelData(0), f = 4550; let at = 0.4, left = 7
    while (at < T - 0.6) {
      const st = R() < 0.6 ? 4 : R() < 0.5 ? 3 : 5, loud = between(0.75, 1), tone = f * between(0.992, 1.008)
      for (let p = 0; p < st; p++) { const o = Math.floor((at + p * between(0.0345, 0.0365)) * r), m = Math.floor(between(0.017, 0.021) * r), a = loud * (0.45 + 0.55 * Math.min(1, (p + 1) / 3)); let ph = 0; for (let i = 0; i < m && o + i < n; i++) { const u = i / m; ph += (6.28318 * tone * (1.018 - 0.045 * u)) / r; d[o + i] += (Math.sin(ph) + 0.09 * Math.sin(2 * ph)) * Math.sin(Math.PI * u ** 0.7) ** 1.4 * a } }
      at += between(0.4, 0.52); if (--left <= 0) { left = Math.round(between(4, 13)); at += between(1.1, 3.4) } await rest()
    }
    return level(b, 0.05)
  },
} satisfies Record<string, (rate: number) => Promise<AudioBuffer>>
export type LoopId = keyof typeof LOOPS

export function breath(rate: number, on: boolean): AudioBuffer {
  const b = new AudioBuffer({ numberOfChannels: 1, length: Math.ceil((on ? 1.3 : 0.6) * rate), sampleRate: rate }), d = b.getChannelData(0); let lp = 0
  for (let i = 0; i < d.length; i++) { const t = i / rate; lp += (R() * 2 - 1 - lp) * 0.09; d[i] = lp * (on ? Math.min(1, Math.max(0, t - 0.1) * 9) * Math.exp(-Math.max(0, t - 0.2) * 3.4) : Math.exp(-t * 11) * Math.min(1, t * 80)) * 0.9 * Math.min(1, (d.length - i) / (0.05 * rate)) }
  return level(b, 1, 0.45)
}
