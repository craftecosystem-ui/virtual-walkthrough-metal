export type Lod = 'far' | 'near' | 'full'
/** Which file of a work is shown. `fine`: the grain of its three files in millimetres as it stands there, `point`: what one real point of the screen covers at the work, `close`: near enough for the finest file. The coarse file goes as soon as its grain is more than half a point. A work and its enlargement each ask for themselves. */
export function stepOf(fine: readonly number[], point: number, close: boolean): Lod {
  return fine[0] <= point / 2 ? 'far' : fine[1] <= point || !close ? 'near' : 'full'
}
/** How many points of the screen one grain of the near file covers: what a work loses where it has not the finest one. */
export const lossOf = (fine: readonly number[], point: number) => fine[1] / point
