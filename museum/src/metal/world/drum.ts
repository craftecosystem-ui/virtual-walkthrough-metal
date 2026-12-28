interface Points { getX(i: number): number; getY(i: number): number; getZ(i: number): number }
/** The skin of the great Bell round its flights of stairs, radius and height, as the Outside is built (`core`): under the crown of petals it draws in. The flight up from the Market is wider than that throat, so its steps, wires and strip of light came out between the petals. */
const DRUM = [[25.9, 15.8], [27.73, 17.9], [28.4, 18.6], [29.82, 20.8], [29.9, 20.9]] as const, WALL = 0.12, DOOR = 3.6
const drum = (y: number) => { let i = 0; while (i + 2 < DRUM.length && y > DRUM[i + 1][1]) i++; const a = DRUM[i], b = DRUM[i + 1], r0 = a[0], y0 = a[1], r1 = b[0], y1 = b[1]; return r0 + (r1 - r0) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0))) }
/** Whether an eye is in the open air round the great Bell. Whoever stands in a doorway, north or south, is still at the stairs. */
export const outOfDrum = (x: number, y: number, z: number) => { const r = Math.hypot(x, z); return r > drum(y) && !(Math.abs(x) < DOOR && r < DRUM[DRUM.length - 1][0] + 0.6 && y > DRUM[0][1] - 1) }
/** The faces of a flight, first those within the skin of the great Bell and at its doorways, then those that reach through it: from the open air only the first `within` corners are drawn. Every corner is looked at once, for a flight is dressed while somebody walks towards it. */
export function drumFirst<T extends Uint8Array | Uint16Array | Uint32Array>(at: Points & { count: number }, index: T): { index: T; within: number } {
  const OUT = 1, AT_DOOR = 2, mark = new Uint8Array(at.count); let some = false
  for (let i = 0; i < at.count; i++) { const x = at.getX(i), z = at.getZ(i), r = drum(at.getY(i)) - WALL; if (x * x + z * z > r * r) { mark[i] = OUT; some = true } if (Math.abs(x) < DOOR) mark[i] |= AT_DOOR }
  const n = index.length; if (!some) return { index, within: n }
  const through = (i: number) => { const m = mark[index[i]] | mark[index[i + 1]] | mark[index[i + 2]]; return m === OUT }
  let within = 0; for (let i = 0; i < n; i += 3) if (!through(i)) within += 3
  if (within === n) return { index, within }
  const to = index.slice() as T; for (let i = 0, a = 0, b = within; i < n; i += 3) { let k: number; if (through(i)) { k = b; b += 3 } else { k = a; a += 3 } to[k] = index[i]; to[k + 1] = index[i + 1]; to[k + 2] = index[i + 2] }
  return { index: to, within }
}
