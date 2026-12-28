import { Barred, type Bar } from '../world/barred'
import { outline } from '../world/outline'
import { LAYOUT, PLAN, zoneIn } from '../world/plan'
import { LONG } from './dusk'
import { Patience } from './without'

interface Spot { x: number; y: number; z: number }
interface Gate extends Bar { to: string }
const STEP = 0.05, /** So far before the outline of the bell, where its closed door stands, the bar begins: the feet stop 1.2 m before the door, so that it is seen as a door, metres. */ BEFORE = 0.6, /** So far from the middle of a gate one still leans against it. */ NEAR = 3, /** Who was stopped so short a time ago is still being stopped, ms. */ JUST = 500
const BELLS = new Map(LAYOUT.rooms.filter((r) => PLAN.bells.some((b) => b.id === r.id)).map((r) => [r.id as string, outline(r.shape)]))
/** Where the feet stop on the ways to the bells: a little before the closed door, and in any case before the place at which the visitor would count as being in the bell, and so would stand in the dark while it is not here. */
export function gatesOf(doors: readonly { a: string; b: string; p: readonly number[]; q: readonly number[]; w: number }[], bells: readonly string[], zone: (x: number, y: number, z: number) => string = zoneIn, holds = (id: string, x: number, z: number) => !!BELLS.get(id)?.holds(x, z)): Gate[] {
  return doors.flatMap((d) => {
    const to = bells.find((id) => id === d.a || id === d.b); if (!to || (bells.includes(d.a) && bells.includes(d.b))) return []
    const [s, e] = to === d.b ? [d.p, d.q] : [d.q, d.p], l = Math.hypot(e[0] - s[0], e[1] - s[1]), out: [number, number] = [(e[0] - s[0]) / l, (e[1] - s[1]) / l], wide = d.w
    const within = (k: number) => [-0.5, -0.25, 0, 0.25, 0.5].some((m) => zone(s[0] + out[0] * k - out[1] * m * wide, 0.2, s[1] + out[1] * k + out[0] * m * wide) === to)
    let door = 0; while (door < l && !holds(to, s[0] + out[0] * door, s[1] + out[1] * door)) door += STEP
    let k = 0; while (k < door - BEFORE && !within(k)) k += STEP
    return [{ at: [s[0] + out[0] * k, s[1] + out[1] * k] as const, out, wide, floor: 0, pit: true, to }]
  })
}
/**
 * The closed doors before the bells. A bell that is still on its way has a closed door (dusk.ts), and nobody walks through it into the dark or into the open sky: the feet stop on the bridge until the bell is here
 * with the works one sees through its door, and the door has opened. If nothing more comes of it, the visitor goes on after the same time as in every other wait.
 */
export class Held extends Barred {
  /** Only the feet are stopped. Who looks for a way finds it through the closed door, for it will be open. */
  on = false
  private closed = new Map<string, boolean>()
  private opened = new Map<string, number>()
  private free = new Set<string>()
  private asked = ''
  private last_ = -1e9
  private now = 0
  private patience = new Patience()
  constructor(readonly gates: readonly Gate[] = gatesOf(LAYOUT.doors, PLAN.bells.map((b) => b.id))) { super() }
  /** `missing`: the bell is not here. `lacks`: a work in it that can be seen from here is not; it keeps a closed door closed and closes none. */
  step(now: number, missing: (id: string) => boolean, lacks: (id: string) => boolean, share: (id: string) => number, heard: number, still = false) {
    this.now = now; const bars: Gate[] = []
    for (const id of new Set(this.gates.map((g) => g.to))) {
      const was = this.closed.get(id) ?? false, gone = missing(id), is = gone || (was && !this.free.has(id) && lacks(id)); this.closed.set(id, is); if (was && !is) { this.opened.set(id, now); if (this.asked === id) this.asked = '' } if (!gone && !is) this.free.delete(id)
      if (is ? !this.free.has(id) : !still && now - (this.opened.get(id) ?? -1e9) < LONG * 1000) bars.push(...this.gates.filter((g) => g.to === id))
    }
    this.bars = bars; const id = this.asked; if (this.patience.ended(!!id, id, id ? share(id) : 1, heard, now) && id) { this.free.add(id); this.asked = '' }
  }
  /** Whether the door of a bell is to be seen closed. */
  shut(id: string) { return this.closed.get(id) ?? false }
  /** Whether the visitor waited long enough before it: then it does not grow dark in there for the same wait once more. */
  waited(id: string) { return this.free.has(id) }
  /** For all that moves without feet, the camera of the film and the leap with a headset: whether one gets from a place to another, or a closed door is between them. Whoever is turned away has asked, and the waiting has begun. */
  lets(from: Spot, to: Spot) { const id = this.behind(to); if (!id || this.behind(from) === id) return true; this.asked = id; return false }
  private behind(p: Spot) { const id = zoneIn(p.x, p.y + 0.2, p.z); return this.shut(id) && !this.free.has(id) ? id : null }
  /** The bell whose closed door somebody waits before, or nothing. */
  get asks() { return this.asked }
  /** Whether somebody leans against a closed door just now. */
  get stops() { return this.now - this.last_ < JUST }
  shove(p: { x: number; y: number; z: number }, lo: number, hi: number, r: number) {
    const q = this.on ? super.shove(p, lo, hi, r) : null; if (!q) return null
    const g = (this.bars as readonly Gate[]).find((b) => Math.hypot(p.x - b.at[0], p.z - b.at[1]) < NEAR); this.last_ = this.now; if (g && this.closed.get(g.to)) this.asked = g.to; return q
  }
}
