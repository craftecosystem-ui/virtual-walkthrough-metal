/** The sounds of the smithy, made on the spot. How a blow sounds follows the iron: soft and hot it is dull and short, cold it rings long and clear. */
import { air } from '../kit'
import type { Step } from './rules'

/** 0 cold to 1 like clay: how high it rings (hertz), how long (seconds), how loud the ring and the thud. */
export function toneOf(soft: number, step: Step) { const s = Math.max(0, Math.min(1, soft)), horn = step === 'bend' ? 0.84 : 1; return { ring: (1480 - 260 * s) * horn, long: 1.7 - 1.35 * s, bright: 0.5 - 0.41 * s, thud: 0.3 + 0.5 * s, low: 150 - 40 * s } }
const MODES = [[1, 1, 1], [1.52, 0.5, 0.8], [2.31, 0.62, 0.62], [3.47, 0.34, 0.42], [4.83, 0.2, 0.3]] as const
function hit(f: number, long: number, level: number, at = 0) { const a = air(); if (!a) return; const t = a.c.currentTime + at; for (const [m, l, d] of MODES) { const o = a.c.createOscillator(), g = a.c.createGain(), len = long * d + 0.02; o.frequency.value = f * m * (1 + (Math.random() - 0.5) * 0.004); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * l * a.level * 0.24, t + 0.0015); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(a.c.destination); o.start(t); o.stop(t + len + 0.02) } }
function puff(type: BiquadFilterType, f0: number, f1: number, len: number, level: number, rise = 0.004, q = 0.8) { const a = air(); if (!a) return; const t = a.c.currentTime, n = a.c.createBufferSource(), f = a.c.createBiquadFilter(), g = a.c.createGain(); n.buffer = a.hiss; n.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * a.level, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len); n.connect(f).connect(g).connect(a.c.destination); n.start(t, Math.random()); n.stop(t + len + 0.03); live.add(g); n.onended = () => live.delete(g) }
const live = new Set<GainNode>()
function drum(f: number, level: number) { const a = air(); if (!a) return; const t = a.c.currentTime, o = a.c.createOscillator(), g = a.c.createGain(); o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); g.gain.setValueAtTime(level * a.level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(g).connect(a.c.destination); o.start(t); o.stop(t + 0.2) }
let breath = 0
export const noise = {
  anvil(soft: number, step: Step) { const k = toneOf(soft, step); hit(k.ring, k.long, k.bright); drum(k.low, k.thud); puff('bandpass', 3400 - 1900 * soft, 900, 0.05, 0.4) },
  tap: () => hit(1900, 0.25, 0.12),
  /** One breath of the bellows; a new one begins only when the last is over. */
  bellows() { const t = performance.now(); if (t - breath < 1150) return; breath = t; puff('lowpass', 260, 900, 1.05, 0.34, 0.4); puff('bandpass', 700, 1500, 0.95, 0.07, 0.45) },
  crackle: (level: number) => puff('bandpass', 1500 + Math.random() * 3200, 900, 0.02 + Math.random() * 0.03, level, 0.001, 2),
  /** The hotter the iron, the longer it hisses. */
  quench(heat: number) { const k = Math.min(1, Math.max(0, (heat - 90) / 900)); if (k > 0) setTimeout(() => { puff('highpass', 2600, 900, 0.9 + 2.2 * k, 0.12 + 0.3 * k, 0.05); puff('lowpass', 520, 160, 0.8 + 1.4 * k, 0.3 * k, 0.03) }, 820) },
  hang() { hit(1240, 0.7, 0.3); hit(1660, 1.1, 0.16, 0.2) },
  hush() { for (const g of live) try { g.disconnect() } catch { /* gone already */ } live.clear() },
}
