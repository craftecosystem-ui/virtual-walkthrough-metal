/** Runs in a browser and never in the museum: draws the gate and the echo as sound files, and tries the microphone with the real sound engine (scripts/sound/hear.mjs). */
import { Soundscape } from '../../src/metal/sound'
import { Catcher } from '../../src/metal/sound/catch'
import { getEcho, onEcho, ringing, startEcho, stopEcho } from '../../src/metal/sound/echo'
import { leafGoes, leafRests } from '../../src/metal/sound/leaf'
import { ECHOES, trace } from '../../src/metal/sound/rooms'
import { impulse, slices } from '../../src/metal/sound/synth'

const R = 48000, both = (b: AudioBuffer) => [0, 1].map((k) => [...b.getChannelData(Math.min(k, b.numberOfChannels - 1))].map((v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767)))
/** The whole sound of the museum on one floor while the gate opens, then closes, with the visitor so many metres from it. */
async function gate(z: number, zone: 'round' | 'gong') {
  const c = new OfflineAudioContext(2, 9 * R, R), s = new Soundscape({ context: c }), l = { x: 1, y: 1.62, z, yaw: Math.PI, zone, hour: 'gold' as const, speed: 0, dt: 0.1 }
  s.update(l); await s.start(); await s.ready; s.update(l)
  for (const [t, open, part] of [[1, true, 'go'], [2.4, true, 'end'], [5, false, 'go'], [6.4, false, 'end']] as const) void c.suspend(t).then(() => { s.update({ ...l, dt: 1 }); s.moment({ k: 'gate', open, part, y: 0 }); void c.resume() })
  return both(await c.startRendering())
}
/** What is said, and what the gong makes of it, as one hears both. */
async function echo(url: string) {
  const say = await new OfflineAudioContext(1, 1, R).decodeAudioData(await (await fetch(url)).arrayBuffer()), x = say.getChannelData(0), ear = new Catcher(R), shaft = slices(await impulse(await trace(ECHOES.find((e) => e.id === 'shaft')!, 6, 1200), R)), c = new OfflineAudioContext(2, 16 * R, R), g = c.createGain(); g.gain.value = 0.35; g.connect(c.destination)
  const own = c.createBufferSource(); own.buffer = say; own.connect(g); own.start(); const tops: number[] = [], at: number[] = []
  for (let i = 0; i + 1024 <= x.length && i < 12 * R; i += 1024) { const said = ear.feed(x.subarray(i, i + 1024)); if (!said) continue; const b = await ringing(said, R, shaft), s = c.createBufferSource(), t = i / R + 0.2; let top = 0; for (let k = 0; k < 2; k++) for (const v of b.getChannelData(k)) top = Math.max(top, Math.abs(v)); tops.push(top); at.push(t); ear.until(b.duration + 0.45); s.buffer = b; s.connect(c.destination); s.start(t) }
  return { tops, at, sound: both(await c.startRendering()) }
}
/** The real way: the microphone of this browser, the engine of the museum, and a gauge at its end. */
async function live(seconds: number) {
  const s = new Soundscape({}), l = { x: 1, y: 1.62, z: 4, yaw: 0, zone: 'gong' as const, hour: 'gold' as const, speed: 0, dt: 0.05 }, log: [number, string][] = [], t0 = performance.now(), now = () => Math.round(performance.now() - t0) / 1000, off = onEcho(() => log.push([now(), getEcho().state + (getEcho().why ?? '')]))
  s.update(l); await s.start(); await s.ready; const k = setInterval(() => s.update(l), 50); await startEcho(); await new Promise((f) => setTimeout(f, seconds * 1000)); const on = getEcho().state; stopEcho(); const after = getEcho().state
  const again = startEcho(); stopEcho(); await again; await new Promise((f) => setTimeout(f, 500)); const raced = getEcho().state; await startEcho(); await new Promise((f) => setTimeout(f, 300)); const third = getEcho().state; s.mute(true); const muted = getEcho().state; s.mute(false); await startEcho(); await new Promise((f) => setTimeout(f, 300)); s.dispose(); clearInterval(k); off()
  return { log, on, after, raced, third, muted, disposed: getEcho() }
}
/** How long the page stands still for one of the gate's sounds: milliseconds. */
const cost = () => [true, false].flatMap((open) => [() => leafGoes(24000, open, 1.4), () => leafRests(24000, open)].map((f) => { const t = performance.now(); f(); return Math.round(performance.now() - t) }))
Object.assign(window, { hear: { cost, gate, echo, live } })
