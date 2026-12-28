/** The sounds of the yard, made on the spot: soft wax, wet clay, bellows and fire, a mould that cracks, brass that rings, rice that patters. */
import { air } from '../kit'

const live = new Set<GainNode>()
/** Small sounds that follow a moment later; none of them begins once the game is left. */
let late: ReturnType<typeof setTimeout>[] = []
function then(f: () => void, ms: number) { const id = setTimeout(() => { late = late.filter((k) => k !== id); f() }, ms); late.push(id) }
function puff(type: BiquadFilterType, f0: number, f1: number, len: number, level: number, rise = 0.004, q = 0.8) { const a = air(); if (!a) return; const t = a.c.currentTime, n = a.c.createBufferSource(), f = a.c.createBiquadFilter(), g = a.c.createGain(); n.buffer = a.hiss; n.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * a.level, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len); n.connect(f).connect(g).connect(a.c.destination); n.start(t, Math.random()); n.stop(t + len + 0.03); live.add(g); n.onended = () => live.delete(g) }
function ring(f: number, long: number, level: number) { const a = air(); if (!a) return; const t = a.c.currentTime; for (const [m, l, d] of [[1, 1, 1], [2.76, 0.5, 0.55], [5.4, 0.25, 0.3], [8.9, 0.12, 0.2]]) { const o = a.c.createOscillator(), g = a.c.createGain(), len = long * d + 0.02; o.frequency.value = f * m; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * l * a.level * 0.2, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(a.c.destination); o.start(t); o.stop(t + len + 0.02) } }
const last: Record<string, number> = {}, every = (k: string, ms: number) => { const t = performance.now(); if (t - (last[k] ?? -1e4) < ms) return false; last[k] = t; return true }
export const noise = {
  wax() { if (every('wax', 170)) puff('bandpass', 420 + Math.random() * 160, 260, 0.2, 0.09, 0.07, 1.6) },
  press: () => puff('lowpass', 700, 180, 0.09, 0.25),
  slip() { if (every('slip', 210)) puff('bandpass', 950 + Math.random() * 500, 520, 0.24, 0.13, 0.08, 0.9) },
  slap: () => puff('lowpass', 420, 110, 0.13, 0.55),
  bellows() { if (every('bellows', 1150)) { puff('lowpass', 260, 900, 1.05, 0.34, 0.4); puff('bandpass', 700, 1500, 0.95, 0.07, 0.45) } },
  crackle: (level: number) => puff('bandpass', 1500 + Math.random() * 3200, 900, 0.02 + Math.random() * 0.03, level, 0.001, 2),
  /** The mould is shaken: a hard piece knocks, a liquid one slaps. */
  shake(runs: number) { for (let i = 0; i < 3; i++) then(() => { if (runs < 0.5) ring(520 + 90 * i, 0.06, 0.5); else puff('lowpass', 520, 160, 0.17, 0.4, 0.03) }, 330 + i * 190) },
  flow: () => { puff('lowpass', 240, 620, 1.5, 0.4, 0.3); puff('bandpass', 900, 500, 1.2, 0.08, 0.2) },
  crack() { puff('bandpass', 2300 + Math.random() * 900, 600, 0.05, 0.5, 0.001); puff('lowpass', 500, 120, 0.12, 0.45, 0.002) },
  brass: (level = 0.35) => ring(1180 + Math.random() * 30, 1.5, level),
  rub() { if (every('rub', 230)) puff('bandpass', 3100 + Math.random() * 900, 2300, 0.24, 0.1, 0.09, 1.1) },
  rice() { if (every('rice', 45)) puff('bandpass', 4200 + Math.random() * 2600, 3000, 0.03, 0.09, 0.001, 2.5) },
  hush() { late.forEach(clearTimeout); late = []; for (const g of live) try { g.disconnect() } catch { /* gone already */ } live.clear() },
}
