import type { Moment, Surface } from '../engine/events'
import { setting, settingsTurn } from '../sutradhar/lines'
import { FLOORS, PLAN, SLOTS, THE_GONG, type Vec3, type ZoneId } from '../world/plan'
import { CARILLON, middleOf, OCTAVE, VOICES } from '../world/carillon'
import { RUNS, SANDS } from '../world/figures'
import { rustle } from './rustle'
import { CRICKETS, FAR, SHY, singing, STILL, swell, type Cricket } from './crickets'
import { answersAfter, arrives, otherOf, SHEAVES, SOUNDERS } from '../world/voice'
import { AIR, ECHOES, echoOf, hear, HEARTHS, LOW, roomAt, trace, type EchoId, type RoomId } from './rooms'
import { Shelf, type Name, type Take } from './recorded'
import { sounding } from './things'
import { breath, impulse, LOOPS, rest, slices } from './synth'
import { lend, holdEcho, stopEcho } from './echo'
import { leafGoes, leafRests } from './leaf'
import { LEAF } from '../world/gates'
import { after, aside, blown, driven, FALLS, over, RAIN, STORM, through, type Flash } from './storm'
import { answers, centreOf, isBell, noteAt, RISE, SA, type BellId } from './tuning'
import { Weather } from './weather'

export { NARRATION, Narrator } from './narration'
export { answers, NOTE } from './tuning'
export type Work = 'chisel'
export const WORK: readonly Work[] = []
export type Cue = 'lamp-on' | 'lamp-off' | 'inspect-open' | 'inspect-close' | 'hour' | 'select' | 'seal' | 'gong'
export interface Listener { x: number; y: number; z: number; yaw: number; zone: ZoneId; hour: 'day' | 'gold' | 'night'; speed: number; dt: number; /** how hard it rains, 0 to 1 */ rain?: number; /** a storm, 0 to 1, and how hard its gust blows just now */ storm?: number; gust?: number; /** rain has been chosen, though no drop may fall yet */ chosen?: boolean }
export interface Options { quality?: 'low' | 'high'; context?: BaseAudioContext }
interface Bed { src: AudioBufferSourceNode; g: GainNode; f: BiquadFilterNode }
interface Wet { room: EchoId; input: GainNode; nodes: AudioNode[]; out: GainNode; until: number }
interface Flame { at: Vec3; room: RoomId; far: number; loud: number; src: AudioBufferSourceNode; g: GainNode; pan: PannerNode; on: boolean }
interface Singer { of: Cricket; src: AudioBufferSourceNode; g: GainNode; f: BiquadFilterNode; pan: PannerNode; on: boolean; still: number }
interface Shot { at?: Vec3; home?: RoomId; gain: number; wet?: number; wide?: number; rate?: number; rise?: number; after?: number; dark?: number; reach?: number; whole?: boolean }

/** As the recorded sounds have it: enough for a heavy gate, and half the work. */
const LEAF_RATE = 24000
const db = (d: number) => 10 ** (d / 20)
const WIND: Partial<Record<EchoId, number>> = { open: 1, hollow: 0.42, pierced: 0.12, bell: 0.05, round: 0.05, dancer: 0.02 }
const HUM: Partial<Record<EchoId, [gain: number, bright: number]>> = { round: [0.5, 5200], bell: [0.2, 900], pierced: [0.24, 1500], shaft: [0.4, 2400], way: [0.24, 340], hollow: [0.2, 700], hall: [0.05, 420] }
const FIRST: Name[] = ['great', 'step-link', 'step-plate', 'links', 'small'], NEXT: Name[] = ['hum', 'gong', 'note', 'step-gong', 'bell-copper', 'bell-gold', 'bell-iron', 'bell-thread', 'bell-bronze', 'bell-brass', 'bell-bidri', 'bell-silver', 'cymbals', 'ghanta', 'horn-soft', 'horn-great']
const MID: Vec3 = [0, 40, 0], GATE: Vec3 = [0, 5, PLAN.gate.z], CROWN: Vec3 = [0, FLOORS.crown + 12, 0]
/** The melt under the floor and the furnace are heard further than a lamp. */
const FORGES: { at: Vec3; room: RoomId; far: number; loud: number }[] = LOW ? [{ at: [0, -10.6, 0], room: 'fire', far: 24, loud: 2 }, { at: [-9.8, -7.6, -18.3], room: 'ironworks', far: 14, loud: 1.2 }] : []
const FLAMES: { at: Vec3; room: RoomId; far?: number; loud?: number }[] = SLOTS.filter((s) => s.zone === 'lamps' || s.zone === 'images').filter((_, i) => i % 3 === 0).map((s) => ({ at: [s.x, s.y + 0.4, s.z] as Vec3, room: s.zone as RoomId, far: 9, loud: 0.5 })).concat(FORGES)

/** The five sheaves of horns, from north to south: Sa, Re, Ga, Pa, Dha. */
const STEPS = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3]

export class Soundscape {
  private ctx: BaseAudioContext | null = null
  private master!: GainNode
  private soft!: GainNode
  private dry!: GainNode
  private bus!: GainNode
  private shelf!: Shelf
  private takes = new Map<Name, Take>()
  private wind: Bed[] = []
  private hum: Bed[] = []
  private sing: Bed | null = null
  private sa: { g: GainNode; all: OscillatorNode[] } | null = null
  private flames: Flame[] = []
  /** Made when the first night comes, and not before. */
  private singers: Singer[] | null = null
  /** Real rain and thunder, once somebody has chosen them. */
  private weather: Weather | null = null
  private pours: { open: Bed; within: Bed } | null = null
  private boom!: GainNode
  private claps = new Set<{ g: GainNode; f: BiquadFilterNode; e: GainNode; p: PannerNode; loud: number; over: number; yaw: number; wide: number; from: number }>()
  private note: { src: AudioBufferSourceNode; g: GainNode; send: GainNode; f: BiquadFilterNode; pan: PannerNode } | null = null
  private wets = new Map<EchoId, Promise<AudioBuffer[]>>()
  private want: EchoId | null = null
  private wet: Wet | null = null
  private old: Wet[] = []
  private breaths: Record<'on' | 'off', AudioBuffer> | null = null
  /** The gates of the gong, each way: how it runs, and how it comes to rest. */
  private gates: Record<'go' | 'end', [shuts: AudioBuffer, opens: AudioBuffer]> | null = null
  private last: Listener | null = null
  private lastTake: Record<string, number> = {}
  private struckAt: Record<string, number> = {}
  private echoed = 1
  private wait = 0
  private gust = 0.4
  private clock = 0
  private next = { link: 3, small: 5, one: 14, far: -1 }
  private due = 0
  private things = new Map<Name, number>()
  private zone: ZoneId | null = null
  private ride = { y: THE_GONG.y, state: THE_GONG.state as string }
  private vol = 0.8
  private quiet = false
  private dead = false
  private stopTimer: ReturnType<typeof setTimeout> | 0 = 0
  ready: Promise<void> = Promise.resolve()

  constructor(private o: Options = {}) { if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.seen) }
  get running() { return this.ctx?.state === 'running' }

  async start(): Promise<void> {
    if (this.dead) return
    if (!this.ctx) {
      const AC = typeof AudioContext !== 'undefined' ? AudioContext : (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      try { this.ctx = this.o.context ?? (AC ? new AC({ latencyHint: 'interactive' }) : null) } catch { this.ctx = null }
      if (!this.ctx) return
      this.build(this.ctx); this.ready = this.prepare().catch(() => {})
    }
    if (!this.o.context && !this.quiet) await (this.ctx as AudioContext).resume().catch(() => {})
  }
  private build(c: BaseAudioContext) {
    this.master = c.createGain(); this.soft = c.createGain(); this.dry = c.createGain(); this.bus = c.createGain(); this.shelf = new Shelf(c)
    this.master.gain.value = 0; this.master.gain.setTargetAtTime(this.quiet ? 0 : this.loud, c.currentTime, 0.4)
    const lim = c.createDynamicsCompressor(), trim = c.createGain(); lim.threshold.value = -10; lim.knee.value = 8; lim.ratio.value = 10; lim.attack.value = 0.004; lim.release.value = 0.35; trim.gain.value = 0.9
    this.dry.connect(this.soft); this.soft.connect(this.master).connect(lim).connect(trim).connect(c.destination)
    // thunder goes past the limiter, which would press the rain and the clap down together; its own only keeps it from being cut off
    this.boom = c.createGain(); this.boom.gain.value = this.quiet ? 0 : 1; const end = c.createDynamicsCompressor(); end.threshold.value = -3; end.knee.value = 0; end.ratio.value = 20; end.attack.value = 0.002; end.release.value = 0.15; this.boom.connect(end).connect(c.destination)
    if (!this.o.context) lend({ ctx: c as AudioContext, answer: () => this.answer('shaft'), play: (b) => this.giveBack(b) })
  }

  /** How loud the curators want a kind of sound, where the visitor is now. */
  private wish: { turn: number; room: string; k: { own: number; wind: number; bells: number; steps: number; echo: number; crickets: number; rain: number; thunder: number; work: number } } | null = null
  private set(l: Listener) {
    const w = this.wish; if (w && w.turn === settingsTurn() && w.room === l.zone) return w.k
    const at = { room: l.zone }, own = setting('rooms', 'sounds', at), k = { own, wind: own * setting('sound', 'wind', at), bells: setting('sound', 'bells', at), steps: setting('sound', 'steps', at), echo: setting('rooms', 'echo', at), crickets: own * setting('sound', 'crickets', at), rain: own * setting('sound', 'rain', at), thunder: own * setting('sound', 'thunder', at), work: setting('sound', 'work', at) }
    this.wish = { turn: settingsTurn(), room: l.zone, k }; return k
  }
  private get loud() { return Math.min(1.25, this.vol * setting('sound', 'all')) }

  private bed(buffer: AudioBuffer, pan: number, offset: number, loop?: [number, number]): Bed {
    const c = this.ctx!, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner()
    src.buffer = buffer; src.loop = true; if (loop) { src.loopStart = loop[0]; src.loopEnd = loop[1] } f.type = 'lowpass'; f.frequency.value = 500; f.Q.value = 0.3; f.frequency.automationRate = 'k-rate'; g.gain.value = 0; p.pan.value = pan
    src.connect(f).connect(g).connect(p).connect(this.dry); src.start(0, (loop?.[0] ?? 0) + offset); return { src, f, g }
  }
  private async take(names: Name[]) { await Promise.all(names.map(async (n) => { const t = await this.shelf.get(n); if (t && !this.dead) this.takes.set(n, t) })) }
  private async prepare() {
    const c = this.ctx!, l = this.last, room = echoOf(l ? roomAt(l.zone, l.z) : 'open'), gone = () => this.dead, high = this.o.quality !== 'low'
    const near = this.take(FIRST), wind = LOOPS.wind(c.sampleRate); await this.enter(room)
    { const b = await wind; if (gone()) return; this.wind = [this.bed(b, -0.75, 0), this.bed(b, 0.75, 5)]; this.wind[1].src.playbackRate.value = 0.93 }
    await near; if (gone()) return
    this.breaths = { on: breath(c.sampleRate, true), off: breath(c.sampleRate, false) }
    const own = (d: Float32Array<ArrayBuffer>) => { const b = c.createBuffer(1, d.length, LEAF_RATE); b.copyToChannel(d, 0); return b }, both = async (f: (open: boolean) => Float32Array<ArrayBuffer>): Promise<[AudioBuffer, AudioBuffer]> => { const a = own(f(false)); await rest(); const b = own(f(true)); await rest(); return [a, b] }
    await rest(); const go = await both((open) => leafGoes(LEAF_RATE, open, LEAF.moves)), end = await both((open) => leafRests(LEAF_RATE, open)); if (gone()) return; this.gates = { go, end }
    for (const n of NEXT) { await this.take([n]); if (gone()) return; if (n === 'hum') this.openHum(); if (n === 'note') this.openNote() }
    { const b = await LOOPS.sing(c.sampleRate); if (gone()) return; this.sing = this.bed(b, 0, 0); this.sing.f.frequency.value = 3000 }
    { const b = await LOOPS.flame(c.sampleRate); if (gone()) return; this.flames = FLAMES.map(({ at, room, far = 9, loud = 0.5 }) => { const src = c.createBufferSource(), g = c.createGain(), pan = this.panner(false); src.buffer = b; src.loop = true; src.playbackRate.value = 0.9 + 0.2 * Math.random(); g.gain.value = 0; g.connect(pan); src.start(0, Math.random() * b.duration); return { at, room, far, loud, src, g, pan, on: false } }) }
    for (const e of ECHOES) { await this.answer(e.id); if (gone()) return; if (!high) await rest() }
  }
  private openHum() { const t = this.takes.get('hum'); if (t) { this.hum = [this.bed(t.all[0], -0.55, 0, t.loop), this.bed(t.all[0], 0.55, 11.3, t.loop)] } }
  private openNote() {
    const t = this.takes.get('note'), c = this.ctx!; if (!t) return
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), send = c.createGain(), pan = this.panner(true); src.buffer = t.all[0]; src.loop = true; src.loopStart = t.loop![0]; src.loopEnd = t.loop![1]; src.playbackRate.value = noteAt(THE_GONG.y); f.type = 'lowpass'; f.frequency.value = 500; f.Q.value = 0.3; g.gain.value = 0; send.gain.value = 0
    src.connect(f); f.connect(g).connect(pan).connect(this.dry); f.connect(send).connect(this.bus); src.start(0, t.loop![0]); this.note = { src, g, send, f, pan }
  }
  private panner(wide: boolean) { const p = this.ctx!.createPanner(); p.panningModel = wide || this.o.quality === 'low' ? 'equalpower' : 'HRTF'; p.rolloffFactor = 0; for (const q of [p.positionX, p.positionY, p.positionZ]) if (q) q.automationRate = 'k-rate'; return p }
  private answer(id: EchoId) { let p = this.wets.get(id); if (!p) { const low = this.o.quality === 'low'; this.wets.set(id, (p = trace(ECHOES.find((e) => e.id === id)!, low ? 2.4 : 6, low ? 600 : 1200, rest).then((a) => impulse(a, this.ctx!.sampleRate)).then((b) => slices(b)))) } return p }

  private async enter(room: EchoId) {
    if (this.want === room) return
    this.want = room; const c = this.ctx!, parts = await this.answer(room), stale = () => this.dead || this.want !== room, nodes: AudioNode[] = [], input = c.createGain(), out = c.createGain(), undo = () => { for (const n of [input, ...nodes, out]) n.disconnect() }
    for (let k = 0; k < parts.length; k++) {
      if (stale()) return undo()
      const conv = c.createConvolver(); conv.normalize = false; conv.buffer = parts[k]
      if (k) { const d = c.createDelay(12); d.delayTime.value = (k * parts[0].length) / c.sampleRate; input.connect(d).connect(conv); nodes.push(d) } else input.connect(conv)
      conv.connect(out); nodes.push(conv); if (!this.o.context) await rest()
    }
    if (stale()) return undo()
    const t = c.currentTime; input.gain.value = 0; input.gain.setTargetAtTime(1, t, 0.25); this.bus.connect(input); out.connect(this.soft)
    if (this.wet) { const e = this.wet; e.input.gain.cancelScheduledValues(t); e.input.gain.setTargetAtTime(0, t, 0.25); e.out.gain.setTargetAtTime(0, t + 1.5, 1.4); e.until = t + 8; this.old.push(e) }
    if (this.last) out.gain.value = this.echoed = this.set(this.last).echo
    this.wet = { room, input, nodes, out, until: Infinity }
  }

  update(l: Listener) {
    this.last = { ...l }; const c = this.ctx; if (!c || this.dead || this.quiet) return
    this.clock += l.dt; this.wait -= l.dt; if (this.wait > 0) return; this.wait = 0.05
    const t = c.currentTime, room = roomAt(l.zone, l.z), echo = echoOf(room); if (this.want && this.want !== echo) void this.enter(echo)
    this.old = this.old.filter((e) => { if (t < e.until) return true; this.bus.disconnect(e.input); e.input.disconnect(); for (const n of e.nodes) n.disconnect(); e.out.disconnect(); return false })
    { const k = this.set(l).echo; if (k !== this.echoed && this.wet) { this.echoed = k; this.wet.out.gain.setTargetAtTime(k, t, 0.5) } }
    this.beds(l, room, echo, t); this.rise(l, room, t); this.fires(l, room, t); this.night(l, room, t); this.pour(l, room, t); this.chance(l, room, echo, t)
    if (this.zone !== l.zone) { this.zone = l.zone; if (l.zone === 'link' && t > this.next.far) { this.next.far = t + 60; this.due = t + 0.7 } }
    if (this.due && t >= this.due && this.takes.has('great')) { this.due = 0; if (room === 'open') this.any('great', { at: MID, home: 'open', gain: 1.05 * this.set(l).bells, wide: 90, wet: 0.2, dark: 9 }) }
  }
  private beds(l: Listener, room: RoomId, echo: EchoId, t: number) {
    const k = this.clock, wave = 0.5 + 0.5 * Math.sin(k * 0.21 + 1.7 * Math.sin(k * 0.083)) * Math.sin(k * 0.047 + 1); this.gust += (wave - this.gust) * 0.05
    const lee = room === 'hollow' ? Math.max(0, Math.min(1, (l.z - 44) / 18)) : 1, w = (WIND[echo] ?? 0.015) * (0.4 + 0.6 * lee) * (1 + 0.35 * Math.min(1, Math.max(0, l.y - 4) / 60)) * (0.35 + 0.9 * this.gust)
    const own = this.set(l), push = l.storm ? blown(l.storm, l.gust ?? 0) : 1; this.wind.forEach((q, i) => { q.g.gain.setTargetAtTime(0.27 * w * push * own.wind * (i ? 0.92 : 1), t, l.storm ? 0.3 : 0.6); q.f.frequency.setTargetAtTime(240 + 900 * w * Math.min(2, push), t, 0.6) })
    this.sing?.g.gain.setTargetAtTime(room === 'open' ? 0.16 * own.wind * Math.max(0, this.gust - 0.35) * Math.min(1, Math.max(0, 1 - (l.y - 6) / 20)) : 0, t, 1.2)
    const [h, bright] = HUM[echo] ?? [0, 400], up = echo === 'shaft' ? 1 / (1 + Math.max(0, l.y - 4) / 14) : echo === 'way' ? 1 / (1 + Math.max(0, l.y - 2) / 12) : 1, still = THE_GONG.state === 'moving' && echo === 'shaft' ? 0.35 : 1
    this.hum.forEach((q) => { q.g.gain.setTargetAtTime(h * up * still * own.own, t, 0.8); q.f.frequency.setTargetAtTime(bright, t, 0.6) })
  }
  private rise(l: Listener, room: RoomId, t: number) {
    if (THE_GONG.state !== 'open') holdEcho(1.2)
    const g = THE_GONG, was = this.ride; if (g.state === 'closing' && was.state !== 'closing' && was.state !== 'moving') this.strike(l)
    if (Math.abs(g.y - was.y) < 6) for (const r of RISE) { const up = was.y < r.y && g.y >= r.y, down = was.y > r.y && g.y <= r.y; if (up || down) this.ring(r.bell, r.y, Math.abs(g.v) < 0.8) }
    this.ride = { y: g.y, state: g.state }; const n = this.note; if (!n) return
    const fast = Math.min(1, Math.abs(g.v) / 1.6), h = fast > 0 || n.g.gain.value > 1e-4 ? hear([l.x, l.y, l.z], room, [0, g.y, 0], 'gong') : null, a = h ? 1.15 * Math.sqrt(fast) * db(-h.low) * this.set(l).bells : 0, near = h ? 9 / Math.hypot(h.dist, 9) : 0
    n.src.playbackRate.setTargetAtTime(noteAt(g.y), t, 0.05); n.g.gain.setTargetAtTime(a * near, t, fast > 0.02 ? 0.7 : 1.5); n.send.gain.setTargetAtTime(a * (h?.send ?? 0) * 0.9, t, fast > 0.02 ? 0.9 : 0.6); n.f.frequency.setTargetAtTime(h ? Math.max(260, (800 + 1200 * fast + 2400 * fast * Math.max(0, Math.min(1, g.y / FLOORS.lamp))) * db(-(h.high - h.low) * 0.6)) : 300, t, 0.6)
    if (h) this.place(n.pan, h.at, l, 0.1)
  }
  private fires(l: Listener, room: RoomId, t: number) {
    for (const q of this.flames) {
      const d = Math.hypot(q.at[0] - l.x, q.at[1] - l.y, q.at[2] - l.z), low = HEARTHS.includes(q.room as ZoneId), near = (low ? HEARTHS.includes(room as ZoneId) : room === 'lamps' || room === 'images') && d < q.far
      if (near !== q.on) { q.on = near; if (near) { q.src.connect(q.g); q.pan.connect(this.dry) } else { q.src.disconnect(); q.pan.disconnect(); q.g.gain.cancelScheduledValues(t); q.g.gain.value = 0 } }
      if (near) { q.g.gain.setTargetAtTime(((q.loud * this.set(l).own * (low ? this.set(l).work : 1)) / Math.hypot(d, 0.8)) * Math.min(1, (q.far - d) / 3), t, 0.2); this.place(q.pan, q.at, l, 0.09) }
    }
  }
  private gather_() { if (!this.weather && this.ctx && !this.dead) this.weather = new Weather(this.ctx) }
  /** The rain, straight and through the metal. It is heard from afar before the first drop falls. */
  private pour(l: Listener, room: RoomId, t: number) {
    const rain = Math.max(l.rain ?? 0, l.chosen ? 0.3 : 0); if (rain > 0) this.gather_(); const got = this.weather?.rain
    if (!this.pours) { const a = got?.['rain-stone'], b = got?.['rain-within']; if (rain <= 0 || !a || !b) return; this.pours = { open: this.bed(a, 0, Math.random() * a.duration), within: this.bed(b, 0, Math.random() * b.duration) } }
    let k = rain * driven(l.storm ?? 0, l.gust ?? 0) * RAIN * this.set(l).rain; for (const q of this.claps) k *= aside(t - q.from, q.over * through(room)[0])
    const [open, within] = FALLS(room), tau = this.claps.size ? 0.15 : 0.6; this.pours.open.g.gain.setTargetAtTime(k * open, t, tau); this.pours.open.f.frequency.setTargetAtTime(1200 + 15000 * open * (0.4 + 0.6 * rain), t, 0.4); this.pours.within.g.gain.setTargetAtTime(k * within, t, tau); this.pours.within.f.frequency.setTargetAtTime(2400, t, 0.4)
    for (const q of this.claps) this.roll(q, l, room, 0.12)
  }
  /** Thunder after its flash: a recorded clap, unpacked while the sound is on its way; whoever has gone inside by then hears it from there. */
  private async thunder(q: Flash) {
    this.gather_(); const c = this.ctx!, due = c.currentTime + after(q.away), got = await this.weather?.clap(q.away); if (!got || this.dead || this.quiet || !this.last) return
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), e = c.createGain(), p = c.createPanner(), more = over(q.away, q.power), it = { g, f, e, p, loud: db(STORM + more - got.loud) / 0.8, over: more, yaw: q.yaw, wide: Math.min(1, q.away / 1500), from: Math.max(due, c.currentTime) }
    src.buffer = got.sound; f.type = 'lowpass'; f.Q.value = 0.4; g.gain.value = 0; e.gain.value = 0; p.panningModel = 'equalpower'; p.rolloffFactor = 0; src.connect(f).connect(g).connect(p).connect(this.boom); f.connect(e).connect(this.bus)
    this.claps.add(it); this.roll(it, this.last, roomAt(this.last.zone, this.last.z), 0.001); src.onended = () => { this.claps.delete(it); for (const n of [src, f, g, e, p]) n.disconnect() }; src.start(it.from)
  }
  private roll(q: { g: GainNode; f: BiquadFilterNode; e: GainNode; p: PannerNode; loud: number; yaw: number; wide: number }, l: Listener, room: RoomId, tau: number) {
    const [part, hertz] = through(room), t = this.ctx!.currentTime, a = q.loud * part * this.set(l).thunder, d = 1.4 - 0.7 * q.wide // the farther, the wider it lies along the sky
    q.g.gain.setTargetAtTime(a * this.loud, t, tau); q.e.gain.setTargetAtTime(a * 0.3, t, tau); q.f.frequency.setTargetAtTime(hertz, t, tau); this.place(q.p, [l.x + Math.sin(q.yaw) * d, l.y + 0.4 * d, l.z - Math.cos(q.yaw) * d], l, tau)
  }
  private night(l: Listener, room: RoomId, t: number) {
    const all = singing(l.hour, l.rain); if (!this.singers) { if (!all) return; this.singers = []; void this.gather().catch(() => {}); return }
    const own = this.set(l).crickets; this.singers.forEach((q, k) => {
      const [x, y, z] = q.of.at, d = Math.hypot(x - l.x, y - l.y, z - l.z), on = d < FAR && (all > 0 || q.g.gain.value > 1e-4)
      if (on !== q.on) { q.on = on; if (on) { q.src.connect(q.g); q.pan.connect(this.dry) } else { q.src.disconnect(); q.pan.disconnect(); q.g.gain.cancelScheduledValues(t); q.g.gain.value = 0 } }
      if (!on) return
      if (d < SHY && l.speed > 0.3) q.still = t + STILL
      const h = hear([l.x, l.y, l.z], room, q.of.at, q.of.room), a = h ? (q.of.level * all * own * swell(k, this.clock) * db(-h.low) * Math.min(1, (FAR - d) / 12)) / Math.max(1, h.dist) ** 0.8 : 0, hush = t < q.still
      q.g.gain.setTargetAtTime(hush ? 0 : a, t, hush ? 0.08 : 0.9); if (h) { q.f.frequency.setTargetAtTime(Math.max(900, 9000 * db(-(h.high - h.low) * 0.6)), t, 0.4); this.place(q.pan, h.at, l, 0.1) }
    })
  }
  private async gather() {
    const c = this.ctx!, one = await LOOPS.chirps(c.sampleRate), many = await LOOPS.crickets(c.sampleRate); if (this.dead) return
    this.singers = CRICKETS.map((of) => { const src = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), pan = this.panner(of.loop === 'crickets'); src.buffer = of.loop === 'chirps' ? one : many; src.loop = true; src.playbackRate.value = of.rate; f.type = 'lowpass'; f.frequency.value = 9000; f.Q.value = 0.3; g.gain.value = 0; g.connect(f).connect(pan); src.start(0, Math.random() * src.buffer.duration); return { of, src, g, f, pan, on: false, still: 0 } })
  }
  private chance(l: Listener, room: RoomId, echo: EchoId, t: number) {
    const n = this.next, R = Math.random, own = this.set(l), small = own.own * own.bells, out = room === 'open' || room === 'hollow'
    if (t > n.link) { n.link = t + 2.5 + R() * 6 * (1.4 - this.gust); if (out && l.y < 12 && l.z > PLAN.chain.from - 6) { const z = Math.min(PLAN.chain.to, Math.max(PLAN.chain.from, l.z + (R() - 0.5) * 44)); this.any('links', { at: [(R() < 0.5 ? -1 : 1) * 1.7, 0.2 + R() * 2.4, z], home: 'open', gain: (0.8 + 0.7 * R()) * own.own, wide: 4, rate: 0.62 + 0.5 * R(), dark: 3 }) } }
    if (t > n.small) {
      n.small = t + 3 + R() * 8 * (1.3 - this.gust)
      if (room === 'hollow' || (room === 'open' && l.z < 122) || echo === 'bell' || echo === 'pierced') { const az = Math.atan2(l.x, -l.z) + (R() - 0.5) * 1.5, many = 2 + Math.floor(R() * 4 * (0.5 + this.gust)); let after = 0; for (let i = 0; i < many; i++) { const a = az + (R() - 0.5) * 0.35; this.any('small', { at: [66 * Math.sin(a), 16.8, -66 * Math.cos(a)], home: 'hollow', gain: (0.3 + 0.35 * R()) * small, wide: 16, wet: 0.5, rate: R() < 0.4 ? 0.5 : 1, after }); after += 0.09 + R() * 0.4 } }
    }
    if (t > n.one) { n.one = t + 22 + R() * 26; if (room === 'lamps' || room === 'images' || room === 'steps') this.any('ghanta', { at: [0, FLOORS.lamp + 3, l.z > 0 ? -17 : 17], home: 'lamps', gain: 4.6 * small, wide: 9, wet: 0.8 }) }
    for (const s of sounding(l.zone, [l.x, l.y, l.z], t, this.things)) if (!this.any(s.name, { ...s, gain: s.gain * own.own * (s.name === 'hammer' ? own.work : 1) })) void this.take([s.name])
  }

  private place(p: PannerNode, at: Vec3, l: Listener, tau: number) {
    const dx = at[0] - l.x, dy = at[1] - l.y, dz = at[2] - l.z, s = Math.sin(l.yaw), k = Math.cos(l.yaw), r = dx * k + dz * s, f = dx * s - dz * k, d = Math.hypot(r, f, dy) || 1, c = Math.min(1, d / 1.5), t = this.ctx!.currentTime
    const x = (r / d) * c, y = (dy / d) * c, z = -(f / d) * c - (1 - c)
    if (p.positionX) { if (tau) { p.positionX.setTargetAtTime(x, t, tau * 0.5); p.positionY.setTargetAtTime(y, t, tau * 0.5); p.positionZ.setTargetAtTime(z, t, tau * 0.5) } else { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z } } else (p as unknown as { setPosition(x: number, y: number, z: number): void }).setPosition(x, y, z)
  }
  private any(name: Name, s: Shot) { if (!s.gain) return false; const set = this.takes.get(name)?.all; if (!set?.length) return false; let n = Math.floor(Math.random() * Math.max(1, set.length - 1)); if (n >= (this.lastTake[name] ?? -1)) n++; n %= set.length; this.lastTake[name] = n; this.play(set[n], s); return true }
  private play(b: AudioBuffer, s: Shot) {
    const c = this.ctx!, l = this.last; if (!l || this.quiet || this.dead) return
    const room = roomAt(l.zone, l.z), h = s.at ? hear([l.x, l.y, l.z], room, s.at, s.home ?? room) : { at: null, dist: 0, low: 0, high: 0, send: 1 }; if (!h || h.dist > (s.reach ?? 260)) return
    const t0 = c.currentTime + (s.after ?? 0) + Math.min(0.5, h.dist / 343), wide = s.wide ?? 1.5, a = s.gain * (s.whole ? 1 : db(-h.low)), g = c.createGain(), e = c.createGain(), src = c.createBufferSource(), f = c.createBiquadFilter(), d = (s.dark ?? 0) + Math.min(40, h.high - h.low + 4.34 * AIR[5] * h.dist)
    src.buffer = b; src.playbackRate.value = s.rate ?? 1; f.type = 'highshelf'; f.frequency.value = 1100; f.gain.value = -d; src.connect(f)
    const loud = (a * wide) / Math.hypot(h.dist, wide), wash = a * (s.whole ? Math.max(0.35, h.send) : h.send) * (s.wet ?? 0.6), rise = s.rise ?? 0; g.gain.setValueAtTime(rise ? 0 : loud, c.currentTime); if (rise) g.gain.setTargetAtTime(loud, t0, rise); e.gain.setValueAtTime(rise ? 0 : wash, c.currentTime); if (rise) e.gain.setTargetAtTime(wash, t0, rise)
    f.connect(e).connect(this.bus); f.connect(g); let p: PannerNode | null = null; if (h.at) { p = this.panner(wide > 3); this.place(p, h.at, l, 0); g.connect(p).connect(this.dry) } else g.connect(this.dry)
    src.onended = () => { for (const n of [src, f, g, e, p]) n?.disconnect() }; src.start(t0)
  }
  private again(key: string, secs: number) { const t = this.ctx!.currentTime; if (t < (this.struckAt[key] ?? -1) + secs) return false; this.struckAt[key] = t; return true }

  /** The nearer of the two gates of this floor, straight from its place in the wall of the shaft. */
  private leaf(open: boolean, part: 'go' | 'end', y: number) { const l = this.last!, b = this.gates?.[part][open ? 1 : 0]; if (b) this.play(b, { at: [0, y + 1, l.z < 0 ? -LEAF.r : LEAF.r], gain: 1.5 * this.set(l).own, wide: 3.5, wet: 0.5, reach: 40 }) }
  /** The visitor's own words, as the gong gives them back. */
  private giveBack(b: AudioBuffer): () => void {
    const c = this.ctx; if (!c || this.quiet || this.dead) return () => {}
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = b; src.connect(g).connect(this.soft); src.onended = () => { src.disconnect(); g.disconnect() }; src.start(); return () => { g.gain.setTargetAtTime(0, c.currentTime, 0.08); try { src.stop(c.currentTime + 0.5) } catch { } }
  }
  private strike(l: Listener) { if (this.again('gong', 1)) this.any('gong', { at: [0, THE_GONG.y + 1, 0], home: 'gong', gain: 0.8 * this.set(l).bells, wide: 9, wet: 0.7 }) }
  private ring(id: BellId, y: number, stop: boolean) { if (this.again('ring-' + id, 2)) this.any(`bell-${id}`, { at: [0, y + 2, 0], home: 'gong', gain: (stop ? 1 : 0.6) * setting('sound', 'bells'), wide: 10, wet: 0.9, dark: stop ? 0 : 3, rise: stop ? 0 : 0.03 }) }
  private bell(id: BellId, hard: number) {
    const k = 0.35 + 0.65 * Math.min(1, Math.max(0, hard)), own = setting('sound', 'bells'); if (!this.again('bell-' + id, 0.25)) return
    this.any(`bell-${id}`, { at: centreOf(id), home: id, gain: 1.35 * k * own, wide: 11, wet: 0.5, dark: 7 * (1 - k) })
    for (const [i, o] of answers(id).entries()) this.any(`bell-${o}`, { at: centreOf(o), home: o, gain: 0.62 * k * own, wide: 300, wet: 0.5, rise: 0.8, after: 0.5 + 0.45 * i, whole: true })
  }
  /** A bell of the carillon: the voice of a great bell, an octave up. Each stroke rings out on its own, so several sound together. */
  private chime(i: number) { if (CARILLON[i] && this.again('chime-' + i, 0.06)) this.any(`bell-${VOICES[i]}`, { at: middleOf(i), gain: 0.95 * this.set(this.last!).bells, wide: 5, wet: 0.5, rate: OCTAVE }) }
  /** A gong or a great horn of the Voice: the sheaves of horns answer softly as the wave passes them, and its fellow last. */
  private sounder(i: number) {
    const s = SOUNDERS[i]; if (!s || !this.again('sounder-' + i, 0.3)) return
    const k = this.set(this.last!).bells, side = s.half === 'struck' ? 1 : -1, own = (n: number, gain: number, after: number) => { const q = { at: SOUNDERS[n].at, gain: gain * k, wide: 6, wet: 0.6, after, rate: n & 1 ? 9 / 8 : 1 }; if (s.half === 'struck') this.any('gong', q); else this.any('horn-great', q) }
    own(i, 0.8, 0); own(otherOf(i), 0.34, answersAfter(i))
    SHEAVES.forEach((h, n) => this.any('horn-soft', { at: [side * h.at[0], h.at[1], h.at[2]], gain: 0.17 * k, wide: 4, wet: 0.7, after: 0.25 + arrives(i, h.way), rate: STEPS[n] }))
  }
  /** The plate of sand in a bell, quietly: the voice of its bell an octave up, and for the second figure as much higher as that tone of the plate lies. */
  private sand(id: string, i: number, still = false) { const s = SANDS[id]; if (!s || !isBell(id) || !this.again('sand-' + id, 0.3)) return; this.any(`bell-${id}`, { at: [s.at[0], s.y + 0.1, s.at[1]], home: id, gain: 0.38 * this.set(this.last!).bells, wide: 4, wet: 0.4, rate: (OCTAVE * s.figures[i].tone) / s.figures[0].tone })
    if (still) return; if (!this.grains) { const c = this.ctx!, d = rustle(c.sampleRate, RUNS); this.grains = c.createBuffer(1, d.length, c.sampleRate); this.grains.copyToChannel(d, 0) } this.play(this.grains, { at: [s.at[0], s.y + 0.05, s.at[1]], home: id, gain: 0.55 * this.set(this.last!).bells, wide: 4, wet: 0.2, reach: 16 })
  }
  private grains: AudioBuffer | null = null
  /** One soft tone that follows a loudness told to it from picture to picture, and is let go when it is silent. */
  private hush(loud: number) {
    const c = this.ctx; if (!c) return
    if (loud <= 0) { const w = this.sa; this.sa = null; if (w) { w.g.gain.setTargetAtTime(0, c.currentTime, 0.1); for (const o of w.all) o.stop(c.currentTime + 1) } return }
    if (!this.sa) { const g = c.createGain(); g.gain.value = 0; g.connect(this.soft); this.sa = { g, all: [[2, 1], [4, 0.22], [6, 0.06]].map(([k, v]) => { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = SA * k; a.gain.value = v; o.connect(a); a.connect(g); o.start(); return o }) } }
    this.sa.g.gain.setTargetAtTime(loud, c.currentTime, 0.08)
  }
  moment(m: Moment) {
    const l = this.last; if (!l || !this.ctx || this.quiet || this.dead) return
    const side = (d: number): Vec3 => [l.x + Math.cos(l.yaw) * d, l.y - 1.6, l.z + Math.sin(l.yaw) * d], hush = l.zone === 'dancer' ? 0.7 : 1, foot = (g: Surface, a: number, d: number, rate = 1) => this.any(`step-${g}`, { at: side(d), gain: a * hush * this.set(l).steps, wide: 2.2, wet: 1.1, rate: rate * (0.94 + 0.12 * Math.random()) })
    if (m.k === 'flash') { void this.thunder(m); return }
    if (m.k === 'step') foot(m.surface, 0.34 * Math.min(1.5, 0.65 + m.speed * 0.13) * (0.85 + 0.3 * Math.random()), m.foot ? 0.16 : -0.16)
    else if (m.k === 'jump') foot(m.surface, 0.2, 0, 1.12)
    else if (m.k === 'land') { const a = Math.min(0.95, 0.2 + m.speed * 0.05); foot(m.surface, a, -0.14, 0.84); foot(m.surface, a * 0.8, 0.14, 0.78) }
    else if (m.k === 'bell') { if (isBell(m.id)) this.bell(m.id, m.hard) }
    else if (m.k === 'chime') this.chime(m.n - 1)
    else if (m.k === 'sounder') this.sounder(m.i)
    else if (m.k === 'sand') this.sand(m.id, m.i, m.still)
    else if (m.k === 'struck') this.strike(l)
    else if (m.k === 'cymbals') { if (this.again('cymbals', 0.4)) this.any('cymbals', { at: GATE, home: 'hollow', gain: 0.75 * this.set(l).bells, wide: 9, wet: 0.5 }) }
    else if (m.k === 'gate') this.leaf(m.open, m.part, m.y)
    else if (m.k === 'wake') this.hush(m.loud)
    else if (m.k === 'leaves') { if (m.open && this.again('great', 4)) this.any('great', { at: CROWN, home: 'dancer', gain: this.set(l).bells, wide: 16, wet: 0.6 }) }
  }
  cue(name: Cue) {
    const l = this.last; if (!l || !this.ctx || this.quiet || this.dead) return
    if (name === 'gong') return
    if (name === 'lamp-on' || name === 'lamp-off') { const b = this.breaths?.[name === 'lamp-on' ? 'on' : 'off']; if (b) this.play(b, { gain: 0.2, wet: 0.3 }); return }
    if (name === 'inspect-open' || name === 'inspect-close') { this.any('ghanta', { gain: 0.16, wet: 0.5, rate: name === 'inspect-open' ? 0.5 : 0.375, dark: 6 }); return }
    const n = name === 'seal' ? 3 : 1; for (let i = 0; i < n; i++) this.any('small', { gain: name === 'select' ? 0.12 : 0.3, wet: 0.5, rate: 0.5 * (1 + 0.25 * i), after: 0.13 * i })
  }
  work(w: Work, at: Vec3) { void w; void at }

  setVolume(v: number) { this.vol = Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0)); if (this.ctx && !this.quiet) this.master.gain.setTargetAtTime(this.loud, this.ctx.currentTime, 0.08) }
  duck(on: boolean) { if (this.ctx) this.soft.gain.setTargetAtTime(on ? Math.max(0, 1 - 0.58 * setting('sound', 'hush')) : 1, this.ctx.currentTime, on ? 0.15 : 0.6) }
  mute(on = true) {
    if (on) stopEcho()
    this.quiet = on; const c = this.ctx; if (!c) return; if (this.stopTimer) clearTimeout(this.stopTimer); this.stopTimer = 0
    this.boom.gain.setTargetAtTime(on ? 0 : 1, c.currentTime, 0.12)
    if (on) { this.master.gain.setTargetAtTime(0, c.currentTime, 0.12); this.stopTimer = setTimeout(() => this.sleep(), 900) } else { this.wake(); this.master.gain.setTargetAtTime(this.loud, c.currentTime, 0.25) }
  }
  private sleep() { const c = this.ctx as AudioContext | null; if (c && !this.o.context && c.state === 'running') void c.suspend().catch(() => {}) }
  private wake() { const c = this.ctx as AudioContext | null; if (c && !this.o.context && !this.quiet && !this.dead && c.state !== 'closed' && !document.hidden) void c.resume().catch(() => {}) }
  private seen = () => { if (document.hidden) this.sleep(); else this.wake() }
  dispose() {
    if (this.ctx && !this.o.context) lend(null)
    this.dead = true; if (this.stopTimer) clearTimeout(this.stopTimer); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.seen)
    for (const q of [...this.wind, ...this.hum, ...this.flames, ...(this.singers ?? []), ...(this.pours ? [this.pours.open, this.pours.within] : []), ...(this.sing ? [this.sing] : []), ...(this.note ? [this.note] : [])]) { try { q.src.stop() } catch { } q.src.disconnect() }
    const c = this.ctx as AudioContext | null; if (c && !this.o.context && c.state !== 'closed') void c.close().catch(() => {}); this.ctx = null; this.wind = []; this.hum = []; this.flames = []; this.singers = null; this.pours = null; this.weather = null; this.claps.clear(); this.sing = null; this.sa = null; this.note = null; this.takes.clear(); this.wets.clear()
  }
}
