import * as THREE from 'three'

export interface Files { w: number; h: number; steps?: [level: number, file: string][]; small?: string; fine?: string }
export const stepsOf = (f: Files): [level: number, file: string][] => f.steps ?? (f.fine ? [[1, f.small!], [0, f.fine]] : [[0, f.small!]])
interface Level { data: Uint8Array; width: number; height: number }
interface Made { kind: string; levels: Level[]; took: [number, number] }
interface Answer extends Partial<Made> { up?: boolean; can?: boolean; n?: number; bad?: string }
interface Job { n: number; files: string[]; ok: (m: Made) => void; no: (e: Error) => void }
interface Helper { worker: Worker; job: Job | null; up: boolean }

const START = '/helpers/skin.js', PATIENCE = 5000

export class Helpers {
  private all: Helper[] = []
  private line: Job[] = []
  private count = 0
  readonly up: Promise<boolean>

  static can(gl: THREE.WebGLRenderer) {
    const c = gl.getContext(); return typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && Boolean(c.getExtension('EXT_texture_compression_bptc')) && Boolean(c.getExtension('EXT_texture_compression_rgtc'))
  }

  constructor(count = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 4) / 2) - 1))) {
    this.up = new Promise((done) => {
      const late = setTimeout(() => { console.error(`helpers: ${this.all.filter((h) => !h.up).length} of ${count} did not answer within ${PATIENCE / 1000} seconds`); done(false) }, PATIENCE)
      for (let i = 0; i < count; i++) {
        const worker = new Worker(START, { name: `skin ${i + 1}` }), h: Helper = { worker, job: null, up: false }; this.all.push(h)
        worker.onmessage = ({ data }: MessageEvent<Answer>) => {
          if (data.up) { h.up = Boolean(data.can); if (this.all.every((x) => x.up)) { clearTimeout(late); done(true) } this.next(h); return }
          const j = h.job; h.job = null; if (j) { if (data.bad || !data.levels) j.no(new Error(data.bad ?? 'nothing came back')); else j.ok({ kind: data.kind!, levels: data.levels, took: data.took! }) } this.next(h)
        }
        worker.onerror = (e) => { h.job?.no(new Error(e.message)); h.job = null; h.up = false }
        worker.postMessage({ ask: true })
      }
    })
  }

  private next(h: Helper) { if (!h.up || h.job) return; const j = this.line.shift(); if (!j) return; h.job = j; h.worker.postMessage({ n: j.n, files: j.files.map((f) => new URL(f, location.href).href) }) }

  make(files: string[]) { return new Promise<Made>((ok, no) => { this.line.push({ n: this.count++, files, ok, no }); for (const h of this.all) this.next(h) }) }

  async texture(f: Files, level: number) {
    const m = await this.make(stepsOf(f).filter(([k]) => k >= level).map(([, x]) => x)), colour = m.kind === 'colour'
    const t = new THREE.CompressedTexture(m.levels as unknown as ImageData[], m.levels[0].width, m.levels[0].height, colour ? THREE.RGBA_BPTC_Format : THREE.RED_GREEN_RGTC2_Format)
    t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true
    return t
  }

  stop() { for (const h of this.all) { h.job?.no(new Error('stopped')); h.worker.terminate() } this.all = []; for (const j of this.line) j.no(new Error('stopped')); this.line = [] }
}
