/** The sounds of the mint, made on the spot: shears, the pan of the balance, water, and the blow, which is dull on soft copper and sharp on hard. */
import { air, type Air } from '../kit'

const live = new Set<GainNode>()
function keep(a: Air, g: GainNode, n: AudioScheduledSourceNode) { live.add(g); g.connect(a.c.destination); n.onended = () => live.delete(g) }
function puff(type: BiquadFilterType, f0: number, f1: number, len: number, level: number, rise = 0.004, q = 0.8, at = 0) { const a = air(); if (!a) return; const t = a.c.currentTime + at, n = a.c.createBufferSource(), f = a.c.createBiquadFilter(), g = a.c.createGain(); n.buffer = a.hiss; n.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * a.level, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len); n.connect(f).connect(g); keep(a, g, n); n.start(t, Math.random()); n.stop(t + len + 0.03) }
function tone(f: number, len: number, level: number, at = 0, rise = 0.0015, to = f) { const a = air(); if (!a) return; const t = a.c.currentTime + at, o = a.c.createOscillator(), g = a.c.createGain(); o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len * 0.4); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * a.level, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); keep(a, g, o); o.start(t); o.stop(t + len + 0.02) }
export const noise = {
  snip() { puff('bandpass', 5200, 2600, 0.07, 0.3, 0.004, 1.6); tone(2350, 0.05, 0.06, 0.03); puff('lowpass', 700, 300, 0.05, 0.2, 0.002, 0.8, 0.05); tone(4100, 0.12, 0.05, 0.28); tone(5300, 0.09, 0.03, 0.33) },
  pan() { tone(1720, 0.7, 0.05); tone(2590, 0.45, 0.03); tone(6100, 0.06, 0.03) },
  set() { tone(3100, 0.16, 0.05); tone(4720, 0.1, 0.035); puff('highpass', 4200, 5200, 0.03, 0.05, 0.001) },
  /** The hammer on the head of the die: the ring of the steel, the thud of the block. */
  blow(force: number, soft: number) { const l = 0.35 + 0.65 * force; for (const [f, d, g] of [[1480, 0.34, 0.2], [2310, 0.26, 0.14], [3640, 0.17, 0.1], [5470, 0.1, 0.06]]) tone(f, d * (1.5 - 0.8 * soft), g * l * (1.25 - 0.55 * soft)); tone(150, 0.17, 0.75 * l, 0, 0.001, 74); puff('lowpass', 1500, 240, 0.08, 0.55 * l, 0.001) },
  lift: () => puff('lowpass', 340, 520, 0.2, 0.05, 0.08),
  turn: () => { tone(3900, 0.5, 0.04); tone(6240, 0.3, 0.025) },
  hush() { for (const g of live) try { g.disconnect() } catch { /* gone already */ } live.clear() },
}
