import type { Gong } from './gong'

/** A gate of the gong starts to move, or comes to rest: what is heard of it on the floor where it is. */
export interface Leaf { open: boolean; part: 'go' | 'end'; y: number }
export const LEAF = { /** A gate of the shaft stands so far from its middle, one north and one south. */ r: 10.8, /** The hall round the gong reaches so far. */ hall: 22, /** The same way again only after so many seconds. */ rest: 4, /** So many seconds it takes to go up or down: GATE in gong.ts, which belongs to what the rooms are packed with and stays as it is. */ moves: 1.4 }
/** Whether somebody whose feet are here is on the floor of that gate: in the gong's hall, or on the gong. */
export const hearsLeaf = (p: { x: number; y: number; z: number }, y: number) => Math.abs(p.y - y) < 1.5 && Math.hypot(p.x, p.z) < LEAF.hall

type Moves = Pick<Gong, 'gate' | 'at' | 'stops'>
/**
 * Watches the gates and says when they begin and end to move. It goes by the gate itself and not by the state of the gong: under the Crown the gong opens
 * and closes without a gate, whoever is set down on a floor finds the gate open, and one who stands in it sends it back.
 */
export class Leaves {
  private gate: number
  private at: number
  private way = 0
  private runs = false
  private last = { up: -Infinity, down: -Infinity }
  constructor(g: Moves) { this.gate = g.gate; this.at = g.at }
  look(g: Moves, now: number): Leaf | null {
    const d = g.gate - this.gate, stop = g.stops[g.at], jump = Math.abs(d) > 0.2 || (g.at !== this.at && d !== 0), whole = g.gate === 0 || g.gate === 1; this.gate = g.gate; this.at = g.at
    if (jump || !stop) { this.way = 0; this.runs = false; return null }
    if (d === 0) { if (whole) { this.way = 0; this.runs = false } return null }
    const way = Math.sign(d), open = way > 0, k = open ? 'down' : 'up'
    if (way !== this.way) {
      this.way = way; this.runs = false
      if ((open ? g.gate > 0.25 : g.gate < 0.75) || now - this.last[k] < LEAF.rest) return null
      this.runs = true; this.last[k] = now; return { open, part: 'go', y: stop.y }
    }
    if (whole && this.runs) { this.runs = false; return { open, part: 'end', y: stop.y } }
    return null
  }
}
