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
