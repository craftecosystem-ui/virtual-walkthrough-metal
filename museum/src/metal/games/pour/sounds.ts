/** The sounds of the yard, made on the spot: the rush of the metal and of the air it drives out, clay that breaks, the saw, and the voice of the bell, which follows what became of it. */
import { air, type Air } from '../kit'
import type { Bell } from './rules'
import { voice } from './rules'

const live = new Set<GainNode>()
/** Small sounds that follow a moment later; none of them begins once the game is left. */
let late: ReturnType<typeof setTimeout>[] = []
function then(f: () => void, ms: number) { const id = setTimeout(() => { late = late.filter((k) => k !== id); f() }, ms); late.push(id) }
function keep(a: Air, g: GainNode, n: AudioScheduledSourceNode) { live.add(g); g.connect(a.c.destination); n.onended = () => live.delete(g) }
function puff(type: BiquadFilterType, f0: number, f1: number, len: number, level: number, rise = 0.004, q = 0.8) { const a = air(); if (!a) return; const t = a.c.currentTime, n = a.c.createBufferSource(), f = a.c.createBiquadFilter(), g = a.c.createGain(); n.buffer = a.hiss; n.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * a.level, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len); n.connect(f).connect(g); keep(a, g, n); n.start(t, Math.random()); n.stop(t + len + 0.03) }
function tone(f: number, len: number, level: number, at = 0, rise = 0.0015) { const a = air(); if (!a) return; const t = a.c.currentTime + at, o = a.c.createOscillator(), g = a.c.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * a.level, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); keep(a, g, o); o.start(t); o.stop(t + len + 0.02) }
/** The partials of a small bell: how high above the first, how loud, how long. */
const MODES = [[1, 1, 1], [2.02, 0.42, 0.72], [2.71, 0.5, 0.52], [3.93, 0.26, 0.36], [5.21, 0.17, 0.22], [6.9, 0.1, 0.13]] as const
let rush: { a: Air; g: GainNode; f: BiquadFilterNode; n: AudioBufferSourceNode } | null = null, last = 0
export const noise = {
  lay: () => puff('lowpass', 420, 240, 0.12, 0.05, 0.03), clay: () => puff('lowpass', 300, 160, 0.16, 0.12, 0.03), set: () => { puff('lowpass', 900, 300, 0.05, 0.2); tone(190, 0.06, 0.12) },
  /** The stream: a rushing and hissing of metal and air. 0 ends it. */
  stream(flow: number) {
    if (flow <= 0.01) { if (rush) { const { a, g, n } = rush, t = a.c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, 0.08); n.stop(t + 0.5); rush = null } return }
    if (!rush) { const a = air(); if (!a) return; const n = a.c.createBufferSource(), f = a.c.createBiquadFilter(), g = a.c.createGain(); n.buffer = a.hiss; n.loop = true; f.type = 'bandpass'; f.Q.value = 0.7; g.gain.value = 0.0001; n.connect(f).connect(g); keep(a, g, n); n.start(0, Math.random()); rush = { a, g, f, n } }
    const { a, g, f } = rush, t = a.c.currentTime; g.gain.setTargetAtTime((0.05 + 0.2 * flow) * a.level, t, 0.06); f.frequency.setTargetAtTime(700 + 1500 * flow, t, 0.08)
  },
  /** Air that finds no way out bubbles up through the metal. */
  gurgle() { const t = performance.now(); if (t - last < 90) return; last = t; tone(90 + Math.random() * 130, 0.09, 0.28, 0, 0.012); puff('lowpass', 500, 160, 0.09, 0.18, 0.01) },
  crack() { puff('lowpass', 1500, 260, 0.11, 0.6, 0.001); tone(150 + Math.random() * 50, 0.08, 0.3); for (let i = 0; i < 4; i++) then(() => puff('bandpass', 1500 + Math.random() * 1500, 700, 0.03, 0.12, 0.001, 1.6), 120 + i * 70 + Math.random() * 50) },
  saw(on: number) { const t = performance.now(); if (t - last < 170) return; last = t; puff('bandpass', on ? 3100 : 2100, on ? 4200 : 3000, 0.15, on ? 0.12 : 0.17, 0.03, 1.4) },
  /** The bell itself. A whole one sings on, one with a gap or a seam only clanks. */
  ring(q: Bell, force = 1) {
    const v = voice(q), off = v.rattle; MODES.forEach(([m, l, d], i) => { const f = v.high * m * (1 + off * 0.05 * Math.sin(i * 2.3 + 1)), len = Math.max(0.12, v.long * d * (1 - 0.5 * v.dull * Math.min(1, i / 2))), a = 0.17 * l * force * (1 - 0.6 * v.dull * Math.min(1, i / 3)); tone(f, len, a); tone(f * (1.0021 + 0.02 * off), len * 0.9, a * 0.55) })
    puff('bandpass', 5200, 3800, 0.02, 0.16 * force, 0.001, 1); if (off > 0.1) { tone(v.high * 0.41, 0.16, 0.3 * off * force); for (let i = 0; i < 5; i++) then(() => puff('bandpass', 2300 + 500 * Math.random(), 1600, 0.02, 0.2 * off * force * (1 - i / 6), 0.001, 3), 18 + i * 24) }
  },
  hush() { rush = null; late.forEach(clearTimeout); late = []; for (const g of live) try { g.disconnect() } catch { /* gone already */ } live.clear() },
}
