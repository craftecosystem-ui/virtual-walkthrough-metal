import type { Camera, Material, Object3D, Scene, WebGLRenderer } from 'three'

/** So often it is looked whether the card is through, ms. */
const LOOK = 4
/** Pictures that are seen go on being drawn, and a slow card is then never idle: after this long a program is asked about all the same, ms. */
const ENOUGH = 2000
/** A picture of minutes is waited for, but not a card that has given no sign for so long, ms. */
export const HUNG = 600000
/** When the card is through and for so long no program has become ready, nobody waits for the rest: the first picture that needs one waits for it then, and what stood behind this wait goes on, ms. */
export const VAIN = 90000
interface Program { isReady(): boolean; getUniforms(): unknown; getAttributes(): unknown }
/**
 * What was sent to the card is worked through in its order, and whoever asks the card anything stands still until all of it is done. On a machine without a graphics chip that can be minutes: the
 * page once stood still for 216 seconds in the question what a new program wants to be given. So a mark is set behind what was sent, which can be looked at without waiting, and only when
 * the card has come to it is it asked about its programs.
 */
export class Card {
  private last: WebGLSync | null = null
  private known = new WeakSet<Program>()
  constructor(private gl: WebGLRenderer, private wait: (ms: number) => Promise<unknown> = (ms) => new Promise((r) => setTimeout(r, ms)), private now: () => number = () => performance.now()) {}
  private get way() { return this.gl.getContext() as WebGL2RenderingContext }
  private set() { const c = this.way, m = c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0); c.flush(); return m }
  /** A card that was lost answers nothing any more, and nobody waits for it. */
  private passed(m: WebGLSync | null) { const c = this.way; return !m || c.isContextLost() || c.getSyncParameter(m, c.SYNC_STATUS) !== c.UNSIGNALED }
  /** All that was sent until now is one piece of work. */
  mark() { if (this.last) this.way.deleteSync(this.last); this.last = this.set() }
  /** Whether the card is still at work on it. */
  get busy() { if (!this.passed(this.last)) return true; if (this.last) this.way.deleteSync(this.last); this.last = null; return false }
  /** The programs of these things are made; it is over when each is ready. Takes the place of the renderer's own, which asks at once and again every ten milliseconds. */
  async compile(o: Object3D, camera: Camera, scene: Scene | null = null): Promise<Object3D> {
    const of = (m: Material) => (this.gl.properties.get(m) as { currentProgram?: Program }).currentProgram, open = () => { const l = new Set<Program>(); for (const m of made) { const p = of(m); if (p && !this.known.has(p)) l.add(p) } return l }, made = this.gl.compile(o, camera, scene); let since = 0
    for (let left = open(); left.size; left = open()) {
      const m = this.set(), from = this.now(); await this.wait(LOOK); while (this.now() - from < (this.passed(m) ? this.busy ? ENOUGH : 0 : HUNG)) await this.wait(LOOK)
      if (m) this.way.deleteSync(m); if (this.way.isContextLost()) return o
      since ||= this.now(); if (this.now() - since > VAIN || this.now() - from >= HUNG) { console.warn(`[metal] nobody waits any longer for ${left.size} programs`); return o }
      for (const p of left) if (p.isReady()) { p.getUniforms(); p.getAttributes(); this.known.add(p); since = this.now() } /* the renderer asks for these at the first picture with the program, behind all that was sent by then: now nothing is before it */
    }
    return o
  }
}
