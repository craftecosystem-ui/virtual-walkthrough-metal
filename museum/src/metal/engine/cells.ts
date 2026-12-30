/** Which lamps light each cell of a room, in two rows of numbers: some ten thousand small lists would be copied to a worker one by one, and the picture would wait for it. `to`: where the lamps of a cell end in `of`. */
export interface Cells { to: Uint32Array; of: Uint16Array }
export function flat(seen: readonly (readonly number[])[]): Cells {
  const to = new Uint32Array(seen.length); let n = 0; for (let c = 0; c < seen.length; c++) to[c] = n += seen[c].length
  const of = new Uint16Array(n); let k = 0; for (const l of seen) for (const b of l) of[k++] = b
  return { to, of }
}
export const lists = ({ to, of }: Cells): number[][] => Array.from(to, (end, c) => [...of.subarray(c ? to[c - 1] : 0, end)])
