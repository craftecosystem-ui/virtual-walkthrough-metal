/**
 * One answer a moment. While a picture is made the same questions are asked for every room and every work: what is held, which door one stands at, whether the hall comes first.
 * Between two steps nothing changes that they depend on, so each is reckoned once and then remembered until `renew`. Outside of a picture nothing is remembered: there files arrive and visitors press things, and nobody would tell.
 */
let on = 0, now = 0
/** What answers depend on has changed: a step was taken, a door closed, a room was given back. */
export const renew = () => { now++ }
/** Everything that `make` does is one picture. */
export function moment<T>(make: () => T): T { on++; now++; try { return make() } finally { on--; now++ } }
/** The answers of one house, or of the works in it. */
export class Said {
  private kept = new Map<string, { at: number; v: unknown }>()
  of<T>(what: string, reckon: () => T): T {
    if (!on) return reckon(); const had = this.kept.get(what); if (had && had.at === now) return had.v as T
    const v = reckon(); if (had) { had.at = now; had.v = v } else this.kept.set(what, { at: now, v }); return v
  }
}
