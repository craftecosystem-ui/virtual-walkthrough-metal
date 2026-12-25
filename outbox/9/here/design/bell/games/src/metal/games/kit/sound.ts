import { getPrefs } from '../../ui/prefs'
let ctx: AudioContext | null = null, out: GainNode | null = null
const playing = new Set<{ stop: () => void }>()
function ready(): { c: AudioContext; to: GainNode } | null {
  if (!getPrefs().sound || typeof AudioContext === 'undefined') return null
  if (!ctx) { ctx = new AudioContext(); const lim = ctx.createDynamicsCompressor(); out = ctx.createGain(); lim.threshold.value = -12; lim.ratio.value = 8; out.connect(lim).connect(ctx.destination) }
  void ctx.resume().catch(() => {}); out!.gain.value = 0.5 * getPrefs().volume; return { c: ctx, to: out! }
}
export function quiet() { for (const p of [...playing]) p.stop(); playing.clear() }
export function close() { quiet(); void ctx?.close().catch(() => {}); ctx = out = null }
function hold(nodes: OscillatorNode[], g: GainNode, c: AudioContext) {
  const me = { stop: () => { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, 0.03); for (const n of nodes) n.stop(c.currentTime + 0.2); playing.delete(me) } }
  playing.add(me); nodes[nodes.length - 1].onended = () => { playing.delete(me); g.disconnect() }
}
export function bell(hz: readonly number[]) {
  const a = ready(); if (!a) return; quiet(); const { c, to } = a, t = c.currentTime + 0.02, all = c.createGain(), nodes: OscillatorNode[] = [], LOUD = [0.3, 0.22, 0.26, 0.1, 0.3], LONG = [7, 3.6, 3, 1.6, 1.3]; all.connect(to)
  const add = (f: number, loud: number, long: number) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.006); g.gain.setTargetAtTime(0, t + 0.006, long / 3); o.connect(g).connect(all); o.start(t); o.stop(t + long * 2); nodes.push(o) }
  for (const [k, m] of [[1.5, 0.12], [2.08, 0.1], [2.72, 0.06]] as const) add(hz[4] * k, m, 0.7)
  hz.forEach((f, i) => { if (i) add(f, LOUD[i], LONG[i]) }); add(hz[0], LOUD[0], LONG[0]); hold(nodes, all, c)
}
export function pair(a0: number, b0: number, seconds = 5) {
  const a = ready(); if (!a) return; quiet(); const { c, to } = a, t = c.currentTime + 0.02, g = c.createGain(); g.connect(to); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.15); g.gain.setValueAtTime(0.2, t + seconds - 0.5); g.gain.linearRampToValueAtTime(0, t + seconds)
  hold([a0, b0].map((f) => { const o = c.createOscillator(); o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + seconds + 0.05); return o }), g, c)
}
export function rush(seconds: number, from: number, to0: number, loud: number) {
  const a = ready(); if (!a) return; const { c, to } = a, t = c.currentTime + 0.01, b = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to0, t + seconds); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.05); g.gain.setTargetAtTime(0, t + 0.1, seconds / 4); s.connect(f).connect(g).connect(to); s.onended = () => { g.disconnect() }; s.start(t)
}
