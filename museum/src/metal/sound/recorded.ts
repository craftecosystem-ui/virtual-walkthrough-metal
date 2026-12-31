import { bytes, json, Lost } from '../engine/again'
import { RANK } from '../engine/line'
import { get } from '../engine/state'
export type Name = 'great' | 'gong' | 'note' | 'hum' | 'cymbals' | 'links' | 'small' | 'ghanta' | 'step-plate' | 'step-link' | 'step-gong' | 'lid' | 'ladle' | 'coins' | 'anklets' | 'clockwork' | 'market' | 'hammer' | 'horn-great' | 'horn-soft' | `bell-${string}`
interface Entry { kind: 'cut' | 'loop' | 'one'; long: number; first: number; v: string; at?: [number, number][]; loop?: [number, number] }
export interface Take { all: AudioBuffer[]; loop?: [number, number] }

function part(c: BaseAudioContext, b: AudioBuffer, from: number, to: number): AudioBuffer {
  const r = b.sampleRate, o = Math.max(0, Math.min(b.length - 1, Math.floor(from * r))), n = Math.max(1, Math.min(b.length, Math.ceil(to * r)) - o), q = c.createBuffer(1, n, r), d = q.getChannelData(0)
  d.set(b.getChannelData(0).subarray(o, o + n)); const i0 = Math.min(n, Math.round(r * 0.002)), i1 = Math.min(n, Math.round(r * 0.02)); for (let i = 0; i < i0; i++) d[i] *= i / i0; for (let i = 0; i < i1; i++) d[n - 1 - i] *= i / i1
  return q
}
function firstOf(b: AudioBuffer): number { const d = b.getChannelData(0); let top = 0; for (const v of d) top = Math.max(top, Math.abs(v)); let i = 0; while (i < d.length && Math.abs(d[i]) <= top * 0.05) i++; return i / b.sampleRate }

/** What was only lost on the way is asked for again when the sound is wanted the next time. */
const later = (x: unknown) => x instanceof Lost && x.passing

export class Shelf {
  private list: Promise<Record<string, Entry>> | null = null
  private got = new Map<string, Promise<Take | null>>()
  constructor(private c: BaseAudioContext, private base = '/sound/') {}
  private index(): Promise<Record<string, Entry>> { return (this.list ??= json<Record<string, Entry>>(this.base + 'index.json').catch((x) => { if (later(x)) this.list = null; return {} })) }
  get(name: Name): Promise<Take | null> { let p = this.got.get(name); if (!p) this.got.set(name, (p = this.load(name).catch((x) => { if (later(x)) this.got.delete(name); return null }))); return p }
  private async load(name: Name): Promise<Take | null> {
    const e = (await this.index())[name]; if (!e) { if (!this.list) this.got.delete(name); return null }
    const b = await this.c.decodeAudioData(await bytes(`${this.base}${name}.mp3?v=${e.v}`, { rank: () => (get().eager ? RANK.later /* the hall first */ : RANK.soon) })); if (e.kind === 'loop') return { all: [b], loop: e.loop }
    const late = Math.min(0.15, Math.max(-0.02, firstOf(b) - e.first)); if (e.kind === 'one') return { all: [part(this.c, b, late, late + e.long)] }
    const at: [number, number][] = e.at ?? [[0, e.long]]; return { all: at.map(([a, z]) => part(this.c, b, Math.max(0, a + late - 0.003), z + late)) }
  }
}
