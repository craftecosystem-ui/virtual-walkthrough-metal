import { drumFirst } from '../world/drum'

/** The small lamps of a flight, four numbers each: first those within the skin of the great Bell and at its doorways, then those outside it, by the same rule as the faces of the flight. Their light shone as white dots on the petals when nothing else of the flight was drawn any more. `within`: how many an eye in the open air sees. */
export function lampsFirst(list: Float32Array): { list: Float32Array; within: number } {
  const n = list.length / 4, q = drumFirst({ count: n, getX: (i) => list[i * 4], getY: (i) => list[i * 4 + 1], getZ: (i) => list[i * 4 + 2] }, Uint32Array.from({ length: n * 3 }, (_, i) => Math.floor(i / 3))); if (q.within === n * 3) return { list, within: n }
  const to = new Float32Array(list.length); for (let i = 0; i < n; i++) to.set(list.subarray(q.index[i * 3] * 4, q.index[i * 3] * 4 + 4), i * 4)
  return { list: to, within: q.within / 3 }
}
