/** The sounds of the bench, made on the spot: a soft sheet on giving pitch answers dull, a hard one clicks. */
import { air } from '../kit'
import type { Tool } from './rules'

const live = new Set<GainNode>()
function ring(f: number, long: number, level: number) { const a = air(); if (!a) return; const t = a.c.currentTime; for (const [m, l, d] of [[1, 1, 1], [2.32, 0.5, 0.6], [4.1, 0.24, 0.35]] as const) { const o = a.c.createOscillator(), g = a.c.createGain(), len = long * d + 0.012; o.frequency.value = f * m * (1 + (Math.random() - 0.5) * 0.02); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * l * a.level * 0.16, t + 0.001); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(a.c.destination); o.start(t); o.stop(t + len + 0.02) } }
function puff(type: BiquadFilterType, f0: number, f1: number, len: number, level: number, rise = 0.003, q = 0.8) { const a = air(); if (!a) return; const t = a.c.currentTime, n = a.c.createBufferSource(), f = a.c.createBiquadFilter(), g = a.c.createGain(); n.buffer = a.hiss; n.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * a.level, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len); n.connect(f).connect(g).connect(a.c.destination); n.start(t, Math.random()); n.stop(t + len + 0.03); live.add(g); n.onended = () => live.delete(g) }
let breath = 0
export const noise = {
  tap(hard: number, tool: Tool, give: number) { ring((tool === 'tracer' ? 2900 : tool === 'small' ? 2300 : 1750) * (1 + 0.3 * hard), 0.03 + 0.11 * hard + 0.05 * (1 - give), 0.3 + 0.25 * hard); puff('lowpass', 700, 220, 0.04, 0.26 * give + 0.08, 0.001); puff('bandpass', 4200, 2400, 0.014, 0.09, 0.001) },
  tear() { puff('bandpass', 3000, 900, 0.16, 0.42, 0.002, 1.6) },
  hiss() { const t = performance.now(); if (t - breath < 330) return; breath = t; puff('bandpass', 900 + Math.random() * 200, 760, 0.48, 0.1, 0.12, 0.5); puff('highpass', 3200, 2800, 0.46, 0.022, 0.12) },
  quench() { puff('highpass', 2600, 900, 1, 0.24, 0.03); puff('lowpass', 520, 160, 0.8, 0.18, 0.03) },
  /** Laid down on the pitch, or on the table. */
  set() { puff('lowpass', 380, 140, 0.1, 0.4, 0.002); ring(1240, 0.24, 0.14) },
  hush() { for (const g of live) try { g.disconnect() } catch { /* gone already */ } live.clear() },
}
