import * as THREE from 'three'
import { hear } from './again'
import { homes } from './direct'
import { line } from './line'

export interface Files { w: number; h: number; steps?: [level: number, file: string][]; small?: string; fine?: string }
export const stepsOf = (f: Files): [level: number, file: string][] => f.steps ?? (f.fine ? [[1, f.small!], [0, f.fine]] : [[0, f.small!]])
interface Level { data: Uint8Array; width: number; height: number }
interface Made { kind: string; levels: Level[]; took: [number, number] }
interface Answer extends Partial<Made> { /** Bytes of a file are coming in. */ heard?: boolean; /** So many of them. */ came?: number; /** Of each picture on its way, how much of its files is here, 0 to 1. */ parts?: [n: number, here: number][]; /** And from the store. */ far?: boolean; /** The store did not give a file, or nothing has come from there for a while. */ doubt?: boolean; /** For so long, ms. */ still?: number; up?: boolean; can?: boolean; n?: number; bad?: string }
interface Job { n: number; files: string[]; /** No size wider than this is made. */ most?: number; /** Only to make room: every picture that somebody waits for goes before it. */ later?: boolean; /** The smallest goes first, asked when a helper is free: the visitor has walked on meanwhile. */ rank?: () => number; /** Told how much of its files is here. */ tell?: (here: number) => void; ok: (m: Made) => void; no: (e: Error) => void }
/** Why a picture did not come that nobody wants any more. */
const CUT = 'broken off'
interface Helper { worker: Worker | null; jobs: { job: Job; bell: ReturnType<typeof setTimeout> }[]; up: boolean }

const START = '/helpers/skin.js', PATIENCE = 5000
/** So long one picture may take, its way through the network included, and so many helpers are begun anew before the museum does without them. */
const LONG = 180000, ANEW = 4
/** A helper makes one picture and fetches the next meanwhile. */
export const AHEAD = 2
/** So many skins on a slow line, together with the six of `line` no more than eight files. */
export const BESIDE = 2
/** Beside the picture on the screen half of the machine is left alone. While nothing is seen, or somebody stands before a closed gate, all but one of its parts may help: on a large machine six of sixteen parts made the pictures, the others looked on, and the gong was waited for a minute. */
export const crewOf = (parts: number, small: boolean) => { const calm = Math.max(1, Math.min(4, Math.floor(parts / 2) - 1)); return { calm, all: Math.max(calm, Math.min(small ? 3 : Math.min(10, Math.max(6, Math.floor(parts * 0.6))), parts - 1)) } }

export class Helpers {
  private all: Helper[] = []
  private line: Job[] = []
  private count = 0
  private anew = 0
  /** Nothing is seen just now: all may help. */
  private hurried = true
  /** Pictures made, ms of fetching and of making, added up over all helpers. */
  readonly took = { n: 0, fetch: 0, make: 0 }
  readonly up: Promise<boolean>

  static can(gl: THREE.WebGLRenderer) {
    const c = gl.getContext(); return typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && Boolean(c.getExtension('EXT_texture_compression_bptc')) && Boolean(c.getExtension('EXT_texture_compression_rgtc'))
  }

  constructor(readonly crew = crewOf(navigator.hardwareConcurrency || 4, ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4)) {
    const count = crew.all
    this.up = new Promise((done) => {
      const late = setTimeout(() => { console.error(`helpers: ${this.all.filter((h) => !h.up).length} of ${count} did not answer within ${PATIENCE / 1000} seconds`); done(false) }, PATIENCE)
      homes.left.add(this.turn); const all = () => { if (this.all.every((x) => x.up)) { clearTimeout(late); done(true) } }; for (let i = 0; i < count; i++) this.all.push({ worker: null, jobs: [], up: false }); this.all.forEach((h, i) => this.begin(h, i + 1, all))
    })
  }

  private begin(h: Helper, i: number, up: () => void = () => {}) {
    const worker = (h.worker = new Worker(START, { name: `skin ${i}` }))
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      if (data.heard) { for (const q of h.jobs) { clearTimeout(q.bell); q.bell = this.ring(h, q.job) } for (const [n, k] of data.parts ?? []) h.jobs.find((q) => q.job.n === n)?.job.tell?.(k); hear(); line.add(data.came ?? 0); if (data.far) homes.heard(); return }
      /* it waits and says so: it has not died */ if (data.doubt) { for (const q of h.jobs) { clearTimeout(q.bell); q.bell = this.ring(h, q.job) } void homes.doubt(); if (homes.stuck(data.still ?? 0)) worker.postMessage({ turn: true }); return }
      if (data.up) { h.up = Boolean(data.can); up(); this.next(h); return }
      const at = h.jobs.findIndex((q) => q.job.n === data.n), j = at < 0 ? null : h.jobs[at].job; if (at >= 0) { clearTimeout(h.jobs[at].bell); h.jobs.splice(at, 1) } if (j) { if (data.bad || !data.levels) j.no(new Error(data.bad ?? 'nothing came back')); else j.ok({ kind: data.kind!, levels: data.levels, took: data.took! }) } this.next(h); if (!line.slow) this.share() /* those that stood by while the line was slow */
    }
    worker.onerror = (e) => this.fail(h, i, e.message || 'a helper broke')
    worker.postMessage({ ask: true })
  }
  /** One that broke, or says nothing for too long, lets go of its picture, and another begins in its place. When none is left nobody waits in the line. */
  private fail(h: Helper, i: number, why: string) {
    const had = h.jobs; h.jobs = []; h.up = false; h.worker?.terminate(); h.worker = null; for (const { job, bell } of had) { clearTimeout(bell); job.no(new Error(why)) }
    if (this.anew++ < ANEW) this.begin(h, i); else if (this.all.every((x) => !x.worker)) { for (const q of this.line) q.no(new Error(why)); this.line = [] }
  }
  /** A helper of which nothing is heard for so long has died. On a slow line a skin may take longer than that, and each byte of it begins the time anew. */
  private ring(h: Helper, j: Job) { return setTimeout(() => this.fail(h, this.all.indexOf(h) + 1, `${j.files[0]} took too long`), LONG) }
  /** The store does not answer: what is still asked for there is asked for at the site. */
  private turn = () => { for (const h of this.all) h.worker?.postMessage({ turn: true }) }
  /** How many may work now. */
  set hurry(on: boolean) { if (on === this.hurried) return; this.hurried = on; if (on) this.share() }
  /** Something beside the visitor is too coarse for the eye: one more helps for these seconds. */
  set pressed(on: boolean) { if (on === this.pressed_) return; this.pressed_ = on; if (on) this.share() }
  private pressed_ = false
  private get now() { return this.hurried ? this.crew.all : Math.min(this.crew.all, this.crew.calm + (this.pressed_ ? 1 : 0)) }
  get most() { return this.now * AHEAD }
  /** On a slow line only so many skins are on their way beside the files of `line`: more of them share it, and none is finished. */
  private get full() { return line.slow === true && this.all.reduce((n, h) => n + h.jobs.length, 0) >= BESIDE }
  /** One picture for each first, then one more for each to fetch meanwhile. */
  private share() { for (let k = 1; k <= AHEAD; k++) for (const h of this.all) if (h.jobs.length < k) this.next(h) }
  private next(h: Helper) { if (this.full || !h.up || h.jobs.length >= (line.slow ? 1 : AHEAD) || !h.worker) return; if (!this.hurried && this.all.filter((x) => x.worker && x.jobs.length && x !== h).length >= this.now) return; let j = this.line[0], least = Infinity; if (!j) return; for (const q of this.line) { const r = q.later ? 1e9 : (q.rank?.() ?? 0); if (r < least) { least = r; j = q } } this.line.splice(this.line.indexOf(j), 1); const bell = this.ring(h, j); h.jobs.push({ job: j, bell }); h.worker.postMessage({ n: j.n, files: j.files.map((f) => new URL(homes.first(f)?.url ?? homes.second(f), location.href).href), own: j.files.map((f) => new URL(homes.second(f), location.href).href), most: j.most }) }

  /** `stop`: what waits in the line leaves it, and a helper that is still fetching breaks off; one that has its files goes on. */
  make(files: string[], most?: number, later = false, rank?: () => number, stop?: AbortSignal, tell?: (here: number) => void) {
    return new Promise<Made>((ok, no) => {
      if (this.all.every((h) => !h.worker)) { no(new Error('no helper is left')); return } const job: Job = { n: this.count++, files, most, later, rank, tell, ok, no }; this.line.push(job)
      stop?.addEventListener('abort', () => { const at = this.line.indexOf(job); if (at >= 0) { this.line.splice(at, 1); no(new Error(CUT)); return } for (const h of this.all) if (h.jobs.some((q) => q.job === job)) h.worker?.postMessage({ n: job.n, stop: true }) }, { once: true }); this.share()
    })
  }

  async texture(f: Files, level: number, later = false, rank?: () => number, stop?: AbortSignal, tell?: (here: number) => void) {
    const all = stepsOf(f), own = all.filter(([k]) => k >= level), m = await this.make((own.length ? own : [all[0]]).map(([, x]) => x), Math.max(1, f.w >> level), later, rank, stop, tell), colour = m.kind === 'colour'; this.took.n++; this.took.fetch += m.took[0]; this.took.make += m.took[1]
    const t = new THREE.CompressedTexture(m.levels as unknown as ImageData[], m.levels[0].width, m.levels[0].height, colour ? THREE.RGBA_BPTC_Format : THREE.RED_GREEN_RGTC2_Format)
    t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true
    return t
  }

  stop() { homes.left.delete(this.turn); for (const h of this.all) { for (const { job, bell } of h.jobs) { clearTimeout(bell); job.no(new Error('stopped')) } h.worker?.terminate() } this.all = []; for (const j of this.line) j.no(new Error('stopped')); this.line = [] }
}
