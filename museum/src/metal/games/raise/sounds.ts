/** The sounds of the workshop, made on the spot: a soft sheet answers short and dull, a hard one rings. */
import { air } from '../kit'
import { toneOf, type Step } from './rules'

const live = new Set<GainNode>(), MODES = [[1, 1, 1], [1.59, 0.55, 0.7], [2.41, 0.5, 0.55], [3.37, 0.28, 0.4], [4.72, 0.16, 0.28]] as const
/** Small sounds that follow a moment later; none of them begins once the game is left. */
let late: ReturnType<typeof setTimeout>[] = []
function then(f: () => void, ms: number) { const id = setTimeout(() => { late = late.filter((k) => k !== id); f() }, ms); late.push(id) }
function ring(f: number, long: number, level: number, at = 0) { const a = air(); if (!a) return; const t = a.c.currentTime + at; for (const [m, l, d] of MODES) { const o = a.c.createOscillator(), g = a.c.createGain(), len = long * d + 0.015; o.frequency.value = f * m * (1 + (Math.random() - 0.5) * 0.012); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * l * a.level * 0.2, t + 0.0012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(a.c.destination); o.start(t); o.stop(t + len + 0.02) } }
function puff(type: BiquadFilterType, f0: number, f1: number, len: number, level: number, rise = 0.004, q = 0.8) { const a = air(); if (!a) return; const t = a.c.currentTime, n = a.c.createBufferSource(), f = a.c.createBiquadFilter(), g = a.c.createGain(); n.buffer = a.hiss; n.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * a.level, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len); n.connect(f).connect(g).connect(a.c.destination); n.start(t, Math.random()); n.stop(t + len + 0.03); live.add(g); n.onended = () => live.delete(g) }
let breath = 0, scrub = 0
export const noise = {
  blow(hard: number, step: Step) { const k = toneOf(hard, step); ring(k.ring, k.long, k.bright); puff('lowpass', 420, k.low, 0.06, k.thud, 0.002, 0.7); puff('bandpass', 3600, 1500, 0.025, 0.12, 0.001) },
  crack() { puff('bandpass', 2400, 700, 0.12, 0.5, 0.001, 1.4); ring(1720, 0.12, 0.3) },
  bellows() { const t = performance.now(); if (t - breath < 1050) return; breath = t; puff('lowpass', 240, 820, 0.95, 0.3, 0.36); puff('bandpass', 650, 1400, 0.85, 0.06, 0.4) },
  crackle: (level: number) => puff('bandpass', 1400 + Math.random() * 3000, 900, 0.02 + Math.random() * 0.03, level, 0.001, 2),
  quench(heat: number) { const k = Math.min(1, Math.max(0, (heat - 90) / 700)); if (k > 0) then(() => { puff('highpass', 2600, 900, 0.6 + 0.9 * k, 0.1 + 0.26 * k, 0.04); puff('lowpass', 520, 160, 0.5 + 0.7 * k, 0.26 * k, 0.03) }, 520) },
  snip: () => { puff('bandpass', 2900, 1200, 0.09, 0.2, 0.02, 1.2); ring(2300, 0.05, 0.07, 0.05) },
  rub() { const t = performance.now(); if (t - scrub < 260) return; scrub = t; puff('bandpass', 1900 + Math.random() * 700, 2600, 0.27, 0.11, 0.09, 0.6) },
  /** Set down, and filled. */
  bowl() { ring(910, 1.5, 0.3); for (let i = 0; i < 7; i++) then(() => puff('bandpass', 500 + i * 90, 900 + i * 140, 0.3, 0.09, 0.08, 1.6), 260 + i * 150) },
  hush() { late.forEach(clearTimeout); late = []; for (const g of live) try { g.disconnect() } catch { /* gone already */ } live.clear() },
}
