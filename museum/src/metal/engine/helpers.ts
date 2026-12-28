import * as THREE from 'three'

export interface Files { w: number; h: number; steps?: [level: number, file: string][]; small?: string; fine?: string }
export const stepsOf = (f: Files): [level: number, file: string][] => f.steps ?? (f.fine ? [[1, f.small!], [0, f.fine]] : [[0, f.small!]])
interface Level { data: Uint8Array; width: number; height: number }
interface Made { kind: string; levels: Level[]; took: [number, number] }
interface Answer extends Partial<Made> { up?: boolean; can?: boolean; n?: number; bad?: string }
interface Job { n: number; files: string[]; /** No size wider than this is made. */ most?: number; /** Only to make room: every picture that somebody waits for goes before it. */ later?: boolean; ok: (m: Made) => void; no: (e: Error) => void }
interface Helper { worker: Worker | null; job: Job | null; up: boolean; bell?: ReturnType<typeof setTimeout> }

const START = '/helpers/skin.js', PATIENCE = 5000
/** So long one picture may take, its way through the network included, and so many helpers are begun anew before the museum does without them. */
const LONG = 180000, ANEW = 4

export class Helpers {
  private all: Helper[] = []
  private line: Job[] = []
  private count = 0
  private anew = 0
  readonly up: Promise<boolean>

  static can(gl: THREE.WebGLRenderer) {
    const c = gl.getContext(); return typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && Boolean(c.getExtension('EXT_texture_compression_bptc')) && Boolean(c.getExtension('EXT_texture_compression_rgtc'))
  }

  constructor(count = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 4) / 2) - 1))) {
    this.up = new Promise((done) => {
      const late = setTimeout(() => { console.error(`helpers: ${this.all.filter((h) => !h.up).length} of ${count} did not answer within ${PATIENCE / 1000} seconds`); done(false) }, PATIENCE)
      const all = () => { if (this.all.every((x) => x.up)) { clearTimeout(late); done(true) } }; for (let i = 0; i < count; i++) this.all.push({ worker: null, job: null, up: false }); this.all.forEach((h, i) => this.begin(h, i + 1, all))
    })
  }

  private begin(h: Helper, i: number, up: () => void = () => {}) {
    const worker = (h.worker = new Worker(START, { name: `skin ${i}` }))
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      if (data.up) { h.up = Boolean(data.can); up(); this.next(h); return }
      const j = h.job; h.job = null; clearTimeout(h.bell); if (j) { if (data.bad || !data.levels) j.no(new Error(data.bad ?? 'nothing came back')); else j.ok({ kind: data.kind!, levels: data.levels, took: data.took! }) } this.next(h)
    }
    worker.onerror = (e) => this.fail(h, i, e.message || 'a helper broke')
    worker.postMessage({ ask: true })
  }
  /** One that broke, or says nothing for too long, lets go of its picture, and another begins in its place. When none is left nobody waits in the line. */
  private fail(h: Helper, i: number, why: string) {
    const j = h.job; h.job = null; h.up = false; clearTimeout(h.bell); h.worker?.terminate(); h.worker = null; j?.no(new Error(why))
    if (this.anew++ < ANEW) this.begin(h, i); else if (this.all.every((x) => !x.worker)) { for (const q of this.line) q.no(new Error(why)); this.line = [] }
  }
  private next(h: Helper) { if (!h.up || h.job || !h.worker) return; const j = this.line.find((q) => !q.later) ?? this.line[0]; if (!j) return; this.line.splice(this.line.indexOf(j), 1); h.job = j; h.bell = setTimeout(() => this.fail(h, this.all.indexOf(h) + 1, `${j.files[0]} took too long`), LONG); h.worker.postMessage({ n: j.n, files: j.files.map((f) => new URL(f, location.href).href), most: j.most }) }

  make(files: string[], most?: number, later = false) { return new Promise<Made>((ok, no) => { if (this.all.every((h) => !h.worker)) { no(new Error('no helper is left')); return } this.line.push({ n: this.count++, files, most, later, ok, no }); for (const h of this.all) this.next(h) }) }

  async texture(f: Files, level: number, later = false) {
    const all = stepsOf(f), own = all.filter(([k]) => k >= level), m = await this.make((own.length ? own : [all[0]]).map(([, x]) => x), Math.max(1, f.w >> level), later), colour = m.kind === 'colour'
    const t = new THREE.CompressedTexture(m.levels as unknown as ImageData[], m.levels[0].width, m.levels[0].height, colour ? THREE.RGBA_BPTC_Format : THREE.RED_GREEN_RGTC2_Format)
    t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true
    return t
  }

  stop() { for (const h of this.all) { clearTimeout(h.bell); h.job?.no(new Error('stopped')); h.worker?.terminate() } this.all = []; for (const j of this.line) j.no(new Error('stopped')); this.line = [] }
}
