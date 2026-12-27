/** The sounds at the drawplate, made on the spot: the file, the wire that sings in its hole and rises before it breaks, the flame, the small hammer. */
import { air } from '../kit'

const live = new Set<AudioScheduledSourceNode>()
function hiss(type: BiquadFilterType, f0: number, f1: number, len: number, level: number, rise = 0.01, q = 0.9, at = 0) { const a = air(); if (!a) return; const t = a.c.currentTime + at, n = a.c.createBufferSource(), f = a.c.createBiquadFilter(), g = a.c.createGain(); n.buffer = a.hiss; n.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * a.level, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len); n.connect(f).connect(g).connect(a.c.destination); n.start(t, Math.random()); n.stop(t + len + 0.03); live.add(n); n.onended = () => live.delete(n) }
function ring(f: number, len: number, level: number, at = 0) { const a = air(); if (!a) return; for (const [m, l] of [[1, 1], [2.76, 0.4], [5.4, 0.16]]) { const t = a.c.currentTime + at, o = a.c.createOscillator(), g = a.c.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level * l * a.level * 0.3, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + len / m ** 0.5); o.connect(g).connect(a.c.destination); o.start(t); o.stop(t + len + 0.05); live.add(o); o.onended = () => live.delete(o) } }
/** A sound that goes on while something goes on, and follows it. */
class Long { private n: AudioBufferSourceNode | null = null; private f: BiquadFilterNode | null = null; private g: GainNode | null = null
  constructor(private q: number) {}
  set(level: number, hertz: number) { const a = level > 0 ? air() : null; if (!a) { if (this.n && this.g) { this.g.gain.setTargetAtTime(0, this.g.context.currentTime, 0.04); this.n.stop(this.g.context.currentTime + 0.25); this.n = this.g = this.f = null } return }
    if (!this.n) { this.n = a.c.createBufferSource(); this.n.buffer = a.hiss; this.n.loop = true; this.f = a.c.createBiquadFilter(); this.f.type = 'bandpass'; this.f.Q.value = this.q; this.g = a.c.createGain(); this.g.gain.value = 0; this.n.connect(this.f).connect(this.g).connect(a.c.destination); this.n.start() }
    this.f!.frequency.setTargetAtTime(hertz, a.c.currentTime, 0.05); this.g!.gain.setTargetAtTime(level * a.level, a.c.currentTime, 0.05) } }
const run = new Long(9), burn = new Long(0.6)
export const noise = {
  file: () => { hiss('bandpass', 2600, 4200, 0.24, 0.26, 0.05, 1.6) },
  tap: () => ring(2100, 0.12, 0.12),
  wax: () => hiss('lowpass', 700, 420, 0.6, 0.12, 0.2),
  /** `speed` how fast the wire runs, `near` how near it is to breaking. */
  wire: (speed: number, near: number) => run.set(speed > 0 ? 0.1 + 0.16 * speed : near > 0.35 ? 0.02 : 0, 900 + 1900 * near * near),
  snap() { run.set(0, 0); ring(3300, 0.16, 0.5); hiss('highpass', 5200, 1800, 0.09, 0.5, 0.002); ring(620, 0.3, 0.2, 0.02) },
  through() { run.set(0, 0); ring(1760, 0.35, 0.16) },
  flame: (on: boolean) => burn.set(on ? 0.22 : 0, 620),
  quench() { hiss('highpass', 3000, 1000, 0.8, 0.3, 0.02); hiss('lowpass', 500, 180, 0.5, 0.2, 0.02) },
  twist: (t: number) => ring(420 + 900 * t, 0.05, 0.06),
  hammer: () => { ring(1240 + Math.random() * 60, 0.32, 0.3); hiss('lowpass', 900, 200, 0.05, 0.4, 0.002) },
  wind: (v: number) => ring(1500 + 700 * v, 0.03, 0.03), flow: () => ring(2640, 0.5, 0.1), done() { ring(1320, 1, 0.2); ring(1980, 1.4, 0.13, 0.16) },
  hush() { run.set(0, 0); burn.set(0, 0); for (const n of live) try { n.stop() } catch { /* over already */ } live.clear() },
}
