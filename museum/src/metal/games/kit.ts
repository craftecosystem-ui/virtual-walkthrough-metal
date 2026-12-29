/** What the games share, after those of the stone museum: one small renderer that draws only when something changed, sounds made on the spot, best results, and a way to save a picture. */
import { setting } from '../sutradhar/lines'
import * as THREE from 'three'
import { SITE } from '../../site'
import { get } from '../engine/state'
import { getPrefs } from '../ui/prefs'
import { fewer, sharpest } from './sharp'

/** With motion reduced nothing flies, drifts or swings: things arrive. */
export const still = () => get().still || getPrefs().still
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k) }

export class Stage {
  readonly renderer: THREE.WebGLRenderer
  readonly canvas = document.createElement('canvas')
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.05, 30)
  readonly low = get().tier === 'low'
  w = 1; h = 1
  /** Pixels covered by the tools at the right or the foot: the picture is centred in what is left. */
  inset = { x: 0, y: 0 }
  paused = false
  /** Called before each drawing; true asks for another. */
  tick: (dt: number) => boolean | void = () => false
  resized: () => void = () => {}
  lost: () => void = () => {}
  /** What the scene is drawn into before it reaches the page; the programs are made for it. */
  into: THREE.WebGLRenderTarget | null = null
  /** Things that change their material in a later step, with that material: it hangs on nothing yet and would not be found. */
  later: [THREE.Mesh, THREE.Material][] = []
  /** Nothing is drawn or moved before the things of every step are ready. */
  ready = false
  paint = () => this.renderer.render(this.scene, this.camera)
  /** Frames handed to the graphics card and not finished: never more than two, or a slow card falls seconds behind the hand. */
  private flying: WebGLSync[] = []; private slow = 0; private seen = 0; private scale = 1; private top = 1
  private raf = 0; private want = true; private last = 0; private dead = false; private ro: ResizeObserver
  constructor(private host: HTMLElement, o: { shadows?: boolean; dpr?: number; label: string }) {
    const c = this.canvas; c.tabIndex = 0; c.className = 'gm-canvas'; c.setAttribute('role', 'application'); c.setAttribute('aria-label', o.label); host.append(c)
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: c, antialias: false, powerPreference: 'high-performance' }))
    this.top = sharpest(devicePixelRatio, this.low, o.dpr); r.setPixelRatio(this.top); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1
    if (o.shadows) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap }
    c.addEventListener('webglcontextlost', this.gone); c.addEventListener('contextmenu', this.menu); c.addEventListener('touchmove', this.menu, { passive: false }) /* a drag here is the game's alone: read as a flick, it makes the browser swallow the tap that follows at once */; document.addEventListener('visibilitychange', this.invalidate)
    this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(host); this.fit()
  }
  private gone = (e: Event) => { e.preventDefault(); if (!this.dead) this.lost() }
  private menu = (e: Event) => e.preventDefault()
  fit() {
    this.w = Math.max(1, this.host.clientWidth); this.h = Math.max(1, this.host.clientHeight); this.renderer.setSize(this.w, this.h, false); this.camera.aspect = this.w / this.h
    if (this.inset.x || this.inset.y) this.camera.setViewOffset(this.w, this.h, this.inset.x / 2, this.inset.y / 2, this.w, this.h); else this.camera.clearViewOffset()
    this.camera.updateProjectionMatrix(); this.resized(); this.invalidate()
  }
  /** Free width and height, for framing. */
  get open() { return { w: Math.max(80, this.w - this.inset.x), h: Math.max(80, this.h - this.inset.y) } }
  /** On a small phone on its side the last card lies over the bench: nothing of the picture is covered. */
  get clear() { return this.inset.x > 0 && this.w <= 760 }
  invalidate = () => { this.want = true; if (!this.raf && !this.dead && !document.hidden) this.raf = requestAnimationFrame(this.run) }
  private run = (t: number) => {
    this.raf = 0; if (this.dead || !this.ready || document.hidden || this.paused) { this.last = 0; return }
    const gl = this.renderer.getContext() as WebGL2RenderingContext
    while (this.flying.length && gl.getSyncParameter(this.flying[0], gl.SYNC_STATUS) === gl.SIGNALED) gl.deleteSync(this.flying.shift()!)
    if (this.flying.length > 1) { this.slow += 1; this.raf = requestAnimationFrame(this.run); return }
    const dt = this.last ? Math.min(0.05, (t - this.last) / 1000) : 1 / 60; this.last = t; this.want = false
    if (this.tick(dt)) this.want = true
    this.paint(); const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (f) this.flying.push(f); gl.flush()
    // a card that cannot keep up gets fewer pixels, in small steps, down to one for each of the page
    if (++this.seen >= 40) { const now = this.top * this.scale, less = fewer(now, this.top); if (this.slow > 30 && less < now) { this.scale = less / this.top; this.renderer.setPixelRatio(less); this.renderer.setSize(this.w, this.h, false); this.resized() } this.seen = this.slow = 0 }
    if (this.want) this.raf = requestAnimationFrame(this.run); else this.last = 0
  }
  /** Before the game begins: the card builds the programs of all things of all steps side by side, then everything is drawn once, unseen, so that no step begins with a halt. `--ready` tells how far it is. */
  async prepare() {
    const r = this.renderer, tell = (n: number) => this.host.parentElement?.style.setProperty('--ready', n.toFixed(2)), end = performance.now() + 12000, more = this.later.map(([m, x]) => { const k = new THREE.Mesh(m.geometry, x); k.castShadow = m.castShadow; k.receiveShadow = m.receiveShadow; return k })
    try {
      if (more.length) this.scene.add(...more)
      r.setRenderTarget(this.into); const all = [...r.compile(this.scene, this.camera)]; r.setRenderTarget(null)
      const open = () => all.filter((m) => { const p = (r.properties.get(m) as { currentProgram?: { isReady(): boolean } }).currentProgram; return p && !p.isReady() }).length
      for (let n = open(); n && performance.now() < end && !this.dead; n = open()) { tell(0.9 * (1 - n / all.length)); await new Promise((f) => setTimeout(f, 30)) }
      if (this.dead) return
      const seen = new Set<THREE.Object3D>(), was: [THREE.Object3D, boolean, boolean][] = []; this.scene.traverseVisible((o) => void seen.add(o))
      // a lamp that is out stays out: with another number of lamps every program would be another one
      this.scene.traverse((o) => { was.push([o, o.visible, o.frustumCulled]); o.visible = (o as THREE.Light).isLight ? seen.has(o) : true; o.frustumCulled = false })
      try { this.paint() } finally { for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f } }
    } finally { this.scene.remove(...more); tell(1); this.ready = true; if (!this.dead) { this.paint(); this.invalidate() } }
  }
  pause(on: boolean) { this.paused = on; if (!on) this.invalidate() }
  /** Where a pointer is, -1 to 1, y up. */
  ndc(e: { clientX: number; clientY: number }) { const r = this.canvas.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2) }
  save(name: string): Promise<boolean> { this.paint(); return new Promise((ok) => this.canvas.toBlob((b) => { if (b) keepFile(b, `${SITE.fileStem}-${name}.jpg`); ok(!!b) }, 'image/jpeg', 0.94)) }
  dispose() {
    if (this.dead) return; this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); document.removeEventListener('visibilitychange', this.invalidate); this.canvas.removeEventListener('webglcontextlost', this.gone); this.canvas.removeEventListener('contextmenu', this.menu); this.canvas.removeEventListener('touchmove', this.menu)
    drop(this.scene); this.scene.environment?.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.canvas.remove()
  }
}
/** Frees everything under an object. */
export function drop(o: THREE.Object3D) { o.traverse((m) => { const x = m as THREE.Mesh; if (!x.geometry) return; x.geometry.dispose(); for (const k of [x.material].flat()) k.dispose() }) }
const keepFile = (b: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }

/** A dim smithy for reflections: a warm door to the left, a cool window behind, the rest dark. */
export function studio(r: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene(), g = new THREE.BoxGeometry(), mats: THREE.Material[] = [], box = (c: string, k: number, p: [number, number, number], z: [number, number, number]) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); mats.push(m.material); m.position.set(...p); m.scale.set(...z); s.add(m) }
  box('#2c2520', 0.5, [0, 0, 0], [20, 12, 20]); box('#ffd9a8', 6, [-9, 3.5, 4], [0.2, 4, 3]); box('#ffe9cc', 1.7, [0, 5.8, 0], [13, 0.1, 11]); box('#a9c2ff', 5, [8.5, 2.5, -4], [0.2, 4, 2.4]); box('#ff8a3c', 1.6, [-3, 0, -9], [4, 2, 0.2])
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.02).texture; p.dispose(); g.dispose(); mats.forEach((m) => m.dispose()); return t
}

/* ---- sound: made on the spot, silent unless the visitor has sound on */
let ctx: AudioContext | null = null, hiss: AudioBuffer | null = null
export interface Air { c: AudioContext; hiss: AudioBuffer; level: number }
export function air(): Air | null {
  const p = getPrefs(), level = p.volume * setting('sound', 'work'); if (!p.sound || level <= 0) return null
  try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 } return { c: ctx, hiss, level } } catch { return null }
}

/* ---- best results, on this device only */
const KEY = 'metal.games.v1'
export function best(): Record<string, number> { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>; return Object.fromEntries(Object.entries(v ?? {}).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1]))) } catch { return {} } }
/** Keeps the higher one. */
export function score(id: string, v: number) { const b = best(); if (b[id] !== undefined && b[id] >= v) return; try { localStorage.setItem(KEY, JSON.stringify({ ...b, [id]: v })) } catch { /* storage blocked */ } }
