/** The shaft is one space and comes in several rooms, one above the other. What stands in for it gives way height by height, and altogether only when nothing is lacking. */
export type Band = readonly [low: number, high: number]
/** Neighbours overlap or miss each other by a few centimetres. */
const SLACK = 0.3
export const MOST = 10
export class Storeys {
  private at = new Map<string, Band>()
  put(room: string, low: number, high: number) { this.at.set(room, [low, high]) }
  take(room: string) { this.at.delete(room) }
  get bands(): Band[] { return [...this.at.values()].sort((a, b) => a[0] - b[0]) }
  holds(y: number) { return this.bands.some(([a, b]) => y >= a && y <= b) }
  /** Whether the rooms that are here reach from one height to another without a gap. */
  whole(low: number, high: number) { let y = low; for (const [a, b] of this.bands) { if (a > y + SLACK) return false; y = Math.max(y, b) } return y >= high - SLACK }
}
