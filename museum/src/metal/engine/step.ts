export type Lod = 'far' | 'near' | 'full'
/** Which file of a work is shown. `fine`: the grain of its three files in millimetres as it stands there, `point`: what one real point of the screen covers at the work, `close`: near enough for the finest file. The coarse file goes as soon as its grain is more than half a point. A work and its enlargement each ask for themselves. */
export function stepOf(fine: readonly number[], point: number, close: boolean, alone = false): Lod {
  return fine[0] <= point / 2 ? 'far' : fine[1] <= point || !close ? (alone ? 'far' : 'near') : 'full'
}
