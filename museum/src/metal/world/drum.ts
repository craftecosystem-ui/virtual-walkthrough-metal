interface Points { getX(i: number): number; getY(i: number): number; getZ(i: number): number }
/** The skin of the great Bell round its flights of stairs, radius and height, as the Outside is built (`core`): under the crown of petals it draws in. The flight up from the Market is wider than that throat, so its steps, wires and strip of light came out between the petals. */
const DRUM = [[25.9, 15.8], [27.73, 17.9], [28.4, 18.6], [29.82, 20.8], [29.9, 20.9]] as const, WALL = 0.12, DOOR = 3.6
const drum = (y: number) => { let i = 0; while (i + 2 < DRUM.length && y > DRUM[i + 1][1]) i++; const [r0, y0] = DRUM[i], [r1, y1] = DRUM[i + 1]; return r0 + (r1 - r0) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0))) }
/** Whether an eye is in the open air round the great Bell. Whoever stands in a doorway, north or south, is still at the stairs. */
export const outOfDrum = (x: number, y: number, z: number) => { const r = Math.hypot(x, z); return r > drum(y) && !(Math.abs(x) < DOOR && r < DRUM[DRUM.length - 1][0] + 0.6 && y > DRUM[0][1] - 1) }
/** The faces of a flight, first those within the skin of the great Bell and at its doorways, then those that reach through it: from the open air only the first `within` corners are drawn. */
export function drumFirst(at: Points, index: ArrayLike<number>): { index: number[]; within: number } {
  const own: number[] = [], through: number[] = [], out = (i: number) => Math.hypot(at.getX(i), at.getZ(i)) > drum(at.getY(i)) - WALL, door = (i: number) => Math.abs(at.getX(i)) < DOOR
  for (let i = 0; i < index.length; i += 3) { const t = [index[i], index[i + 1], index[i + 2]]; (t.some(out) && !t.some(door) ? through : own).push(...t) }
  return { index: [...own, ...through], within: own.length }
}
