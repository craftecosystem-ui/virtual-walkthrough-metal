import { Catcher } from './catch'
import { SA } from './tuning'

/**
 * The voice in the gong. A visitor may switch the microphone on, says something, and the great bell gives it back.
 * What the microphone hears never goes to the loudspeaker by itself: a phrase is caught in memory, made into an echo, played once and forgotten.
 * Nothing here keeps a sound or sends one: no recorder, no stream to anywhere else, no request. tests/unit/metal-echo.test.ts holds this file to it.
 */
export type EchoState = 'off' | 'asking' | 'listening' | 'hearing' | 'answering' | /** the gong itself sounds or goes */ 'waiting'
/** Why there is no echo: refused, no microphone, taken by something else or lost, or a browser or page that cannot. */
export type EchoWhy = 'denied' | 'none' | 'lost' | 'cannot'
export interface EchoNow { ready: boolean; state: EchoState; why: EchoWhy | null }
/** What the museum's sound lends to it. */
export interface Hall { ctx: AudioContext; /** how the inside of the gong's shaft answers */ answer(): Promise<AudioBuffer[]>; /** plays it in the hall, and gives back how to end it early */ play(b: AudioBuffer): () => void }

/** Seconds: from the last word to the first answer, between the answers, the longest ringing, and how long after its end the microphone stays shut. */
export const ECHO = { first: 0.08, again: 0.55, ring: 3.2, after: 0.4, times: [1, 0.42, 0.18], /** the highest point of what is played, whatever was said */ top: 0.55 } as const
const PIECE = 1024
const LISTENER = `registerProcessor('gong-ear', class extends AudioWorkletProcessor { constructor() { super(); this.b = new Float32Array(${PIECE}); this.n = 0 } process(i) { const c = i[0]; if (c && c.length) { const x = c[0]; for (let k = 0; k < x.length; k++) { this.b[this.n++] = x[k]; if (this.n === ${PIECE}) { this.port.postMessage(this.b); this.n = 0 } } } return true } })`

let now: EchoNow = { ready: false, state: 'off', why: null }, hall: Hall | null = null, turn = 0, end: (() => void) | null = null
const subs = new Set<() => void>()
const put = (p: Partial<EchoNow>) => { now = { ...now, ...p }; subs.forEach((f) => f()) }
export const getEcho = () => now
export const onEcho = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

/** Safari, and every browser on an iPhone: the sound there changes its way when a microphone opens, and nobody has tried this with one. */
const untried = (n: Navigator) => /iPhone|iPad|iPod/.test(n.userAgent) || (/AppleWebKit/.test(n.userAgent) && !/Chrome|Chromium|Edg|Android/.test(n.userAgent))
export const canEcho = () => typeof navigator !== 'undefined' && globalThis.isSecureContext && !!navigator.mediaDevices?.getUserMedia && typeof AudioWorkletNode !== 'undefined' && !untried(navigator)
const whyNot = (x: unknown): EchoWhy => { const n = (x as { name?: string } | null)?.name ?? ''; return n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'none' : n === 'NotReadableError' || n === 'AbortError' ? 'lost' : 'cannot' }

/** The museum's sound is there, or goes. */
export function lend(h: Hall | null) { if (!h || (hall && h !== hall)) stopEcho(); hall = h; put({ ready: !!h }) }

/** Only ever called by a press on the button: here, and nowhere else, the browser asks for the microphone. */
export async function startEcho(): Promise<void> {
  const h = hall; if (!h || now.state !== 'off') return
  if (!canEcho()) return put({ why: 'cannot' })
  const mine = ++turn, over = () => mine !== turn; let stream: MediaStream | null = null, src: MediaStreamAudioSourceNode | null = null, ear: AudioWorkletNode | null = null, hush: (() => void) | null = null
  const release = () => { for (const t of stream?.getTracks() ?? []) { t.onended = null; t.stop() } if (ear) { ear.port.onmessage = null; ear.port.close() } src?.disconnect(); ear?.disconnect(); hush?.(); hush = null; document.removeEventListener('visibilitychange', away); removeEventListener('pagehide', stopEcho) }
  const away = () => { if (document.hidden) stopEcho() }
  end = release; put({ state: 'asking', why: null })
  try {
    // the page stays seen while the browser asks; if it does not, this has been switched off
    document.addEventListener('visibilitychange', away); addEventListener('pagehide', stopEcho)
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false, channelCount: 1 }, video: false }); if (over()) return release()
    for (const t of stream.getTracks()) t.onended = () => { if (!over()) { stopEcho(); put({ why: 'lost' }) } }
    const url = URL.createObjectURL(new Blob([LISTENER], { type: 'text/javascript' })); try { if (!eared.has(h.ctx)) await h.ctx.audioWorklet.addModule(url); eared.add(h.ctx) } finally { URL.revokeObjectURL(url) } if (over()) return release()
    const shaft = await h.answer(); if (over()) return release()
    const c = h.ctx, gate = new Catcher(c.sampleRate); src = c.createMediaStreamSource(stream); ear = new AudioWorkletNode(c, 'gong-ear', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' })
    let rings = 0 // until then the answer sounds
    hold = (s) => { if (!gate.closed) gate.close(s) }
    ear.port.onmessage = (e: MessageEvent<Float32Array>) => {
      if (over() || c.state !== 'running') return
      const said = gate.feed(e.data); if (!said) { const s: EchoState = gate.closed ? (c.currentTime < rings ? 'answering' : 'waiting') : gate.open ? 'hearing' : 'listening'; if (s !== now.state) put({ state: s }); return }
      rings = Infinity; put({ state: 'answering' }); void ringing(said, c.sampleRate, shaft).then((b) => { if (over()) return; const long = b.duration + ECHO.after + (c.outputLatency || 0.05); rings = c.currentTime + long; gate.until(long); hush = h.play(b) }).catch(() => { if (!over()) { rings = 0; gate.until(1) } })
    }
    src.connect(ear); put({ state: 'listening' })
  } catch (x) { if (over()) return release(); stopEcho(); put({ why: whyNot(x) }) }
}
/** A sound engine learns the listener once. */
const eared = new WeakSet<BaseAudioContext>()
let hold: ((seconds: number) => void) | null = null
/** The museum itself is loud for so long, a gong is struck: that is no voice. */
export const holdEcho = (seconds: number) => hold?.(seconds)
/** The microphone is let go at once, also while the browser still asks. */
export function stopEcho() { turn++; const f = end; end = null; hold = null; f?.(); if (now.state !== 'off') put({ state: 'off' }) }

/** What the bell makes of a phrase: three answers, each softer and darker, in the ringing of the shaft, with the tones of the house in it. It is reckoned whole before it sounds, so that its loudest point and its end are known. */
export async function ringing(said: Float32Array<ArrayBuffer>, rate: number, shaft: AudioBuffer[]): Promise<AudioBuffer> {
  const long = said.length / rate, /* the words of one answer lie clear of the next, as long as the phrase is short */ gap = Math.min(2.4, Math.max(ECHO.again, long * 0.8 + 0.25)), all = ECHO.first + (ECHO.times.length - 1) * gap + long + ECHO.ring, c = new OfflineAudioContext(2, Math.ceil(all * rate), rate), one = c.createBuffer(1, said.length, rate); one.copyToChannel(said, 0)
  const dry = c.createGain(), wet = c.createGain(); dry.gain.value = 0.8; dry.connect(c.destination)
  // one's own words stand in front of the ringing, whatever the shaft was reckoned to be: who cannot make them out does not know their own voice
  let power = 0; for (const b of shaft) for (let k = 0; k < b.numberOfChannels; k++) for (const v of b.getChannelData(k)) power += (v * v) / b.numberOfChannels; wet.gain.value = 0.45 / Math.sqrt(power || 1)
  ECHO.times.forEach((loud, k) => {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = one; f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = [9500, 2800, 1500][k]; g.gain.value = loud; p.pan.value = [0, -0.45, 0.45][k]
    s.connect(f).connect(g).connect(p).connect(dry); g.connect(wet); s.start(ECHO.first + k * gap)
  })
  // the metal takes up what is near its own tones
  const body = c.createGain(); body.gain.value = 1; wet.connect(body); for (const [k, q, a] of [[2, 60, 3.2], [2.4, 60, 2.2], [3, 70, 2.4], [4, 80, 2], [5.33, 80, 1.2]] as const) { const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.value = SA * k; f.Q.value = q; g.gain.value = a; wet.connect(f).connect(g).connect(body) }
  const over = c.createGain(); over.gain.value = 1; let at = 0; for (const b of shaft) { if (at >= ECHO.ring) break; const v = c.createConvolver(), d = c.createDelay(Math.max(1, ECHO.ring + 1)); v.normalize = false; v.buffer = b; d.delayTime.value = at; body.connect(d).connect(v).connect(over); at += b.duration }
  over.connect(c.destination); return bounded(await c.startRendering())
}
/** Its highest point is always the same or lower, and it ends in full silence. */
function bounded(b: AudioBuffer): AudioBuffer {
  let top = 0; for (let k = 0; k < b.numberOfChannels; k++) for (const v of b.getChannelData(k)) top = Math.max(top, Math.abs(v)); const g = top > 0 && Number.isFinite(top) ? ECHO.top / top : 0, n = b.length, out = Math.floor(ECHO.ring * 0.55 * b.sampleRate)
  for (let k = 0; k < b.numberOfChannels; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) { const e = Math.min(1, (n - 1 - i) / out); d[i] *= g * e * e } } return b
}
