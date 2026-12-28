/** The sounds of the bench, made on the spot: steel in soft alloy, a light hammer on silver, a file, a rag, wet earth, water. */
import { air } from '../kit'

const live = new Set<GainNode>()
/** Small sounds that follow a moment later; none of them begins once the game is left. */
let late: ReturnType<typeof setTimeout>[] = []
function then(f: () => void, ms: number) { const id = setTimeout(() => { late = late.filter((k) => k !== id); f() }, ms); late.push(id) }
function puff(type: BiquadFilterType, f0: number, f1: number, len: number, level: number, rise = 0.004, q = 0.8) { const a = air(); if (!a) return; const t = a.c.currentTime, n = a.c.createBufferSource(), f = a.c.createBiquadFilter(), g = a.c.createGain(); n.buffer = a.hiss; n.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * a.level, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len); n.connect(f).connect(g).connect(a.c.destination); n.start(t, Math.random()); n.stop(t + len + 0.03); live.add(g); n.onended = () => live.delete(g) }
function ring(f: number, long: number, level: number) { const a = air(); if (!a) return; const t = a.c.currentTime; for (const [m, l, d] of [[1, 1, 1], [2.4, 0.4, 0.5], [4.7, 0.2, 0.3]]) { const o = a.c.createOscillator(), g = a.c.createGain(), len = long * d + 0.02; o.frequency.value = f * m; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * l * a.level * 0.2, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(a.c.destination); o.start(t); o.stop(t + len + 0.02) } }
const last: Record<string, number> = {}, every = (k: string, ms: number) => { const t = performance.now(); if (t - (last[k] ?? -1e4) < ms) return false; last[k] = t; return true }
export const noise = {
  /** The deeper the groove, the duller the blow. */
  chisel(deep: number) { ring(2300 - 900 * deep + Math.random() * 120, 0.05, 0.5); puff('bandpass', 3400 - 1500 * deep, 1200, 0.035, 0.22, 0.001, 1.4) },
  tap() { ring(1500 + Math.random() * 160, 0.05, 0.35); puff('lowpass', 900, 300, 0.04, 0.22, 0.001) },
  spring: () => ring(3300 + Math.random() * 500, 0.22, 0.3),
  lay() { if (every('lay', 130)) puff('bandpass', 5200, 4200, 0.09, 0.05, 0.03, 2) },
  file() { if (every('file', 210)) puff('bandpass', 2100 + Math.random() * 500, 3100, 0.2, 0.2, 0.05, 1.5) },
  rag() { if (every('rag', 240)) puff('bandpass', 1100 + Math.random() * 400, 700, 0.24, 0.11, 0.09, 0.9) },
  mud() { if (every('mud', 230)) puff('lowpass', 700 + Math.random() * 300, 280, 0.22, 0.22, 0.07, 1.1) },
  water() { puff('bandpass', 900, 2200, 1.7, 0.2, 0.25, 0.6); for (let i = 0; i < 9; i++) then(() => ring(500 + Math.random() * 900, 0.05, 0.16), 150 + i * 150) },
  shut() { ring(620, 0.2, 0.5); puff('lowpass', 420, 140, 0.09, 0.4) },
  hush() { late.forEach(clearTimeout); late = []; for (const g of live) try { g.disconnect() } catch { /* gone already */ } live.clear() },
}
