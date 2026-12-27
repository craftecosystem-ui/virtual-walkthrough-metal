export type Lod = 'far' | 'near' | 'full'
/** Which file of a work is shown. `fine`: the grain of its three files in millimetres as it stands there, `point`: what one real point of the screen covers at the work, `close`: near enough for the finest file. The coarse file goes as soon as its grain is more than half a point. A work and its enlargement each ask for themselves. */
export function stepOf(fine: readonly number[], point: number, close: boolean): Lod {
  return fine[0] <= point / 2 ? 'far' : fine[1] <= point || !close ? 'near' : 'full'
}
/** How many points of the screen one grain of the near file covers: what a work loses where it has not the finest one. */
export const lossOf = (fine: readonly number[], point: number) => fine[1] / point
/** Those that may have the finest file at once: of all that want it, the `most` nearest. What fetches files and what throws them away both ask this; when only one of them knew the number, the same files came and went without end. */
export const finest = <T>(all: readonly T[], most: number, wants: (q: T) => boolean, apart: (q: T) => number): Set<T> => new Set(all.filter(wants).map((q) => [apart(q), q] as const).sort((a, b) => a[0] - b[0]).slice(0, most).map(([, q]) => q))
/** Of those that have a finest file, the ones over the number: first who may not have it, then the farthest. Nobody in `may` is ever among them. */
export const over = <T>(have: readonly T[], most: number, may: ReadonlySet<T>, apart: (q: T) => number): T[] => have.length <= most ? [] : [...have].sort((a, b) => +may.has(b) - +may.has(a) || apart(a) - apart(b)).slice(most)
/** Triangles that a usual finest file has at most; a picture may hold as many of them as its step of quality keeps. */
export const USUAL = 300000
/** Of the works that may have their finest file, those that have it now: the nearest one, whatever it weighs, and the next ones as long as all together weigh no more than `most`; so no two heavy ones ever stand side by side in full. `first`, the nearest of the picture before, stays it until another is clearly nearer, so that two works do not change places at every step. */
export function together<T>(may: readonly T[], apart: (q: T) => number, weighs: (q: T) => number, first: T | null, most = 2 * USUAL): T[] {
  const l = may.map((q) => [apart(q) * (q === first ? 0.9 : 1), q] as const).sort((a, b) => a[0] - b[0]).map(([, q]) => q), out: T[] = []; let sum = 0
  for (const q of l) { const w = weighs(q); if (out.length && sum + w > most) continue; out.push(q); sum += w }
  return out
}
