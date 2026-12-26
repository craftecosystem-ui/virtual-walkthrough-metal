/** The skin of a hanging bell as it is seen from the open air. `of`, `wears`: a closed shell lies in one skin with parts of the inside, and is shown in another. `accepted`: seen from outside and found good. `all`: the room has no light of its own yet, and all of it is lit by the open air. */
export type Outer = ({ of: string; wears: string } | { all: true }) & { accepted?: true }
/** The bells that nobody may see from the open air yet: only an outer skin that was looked at and accepted is shown there, and no plain dome stands in for it. */
export const unfinished = (bells: readonly string[], rooms: Readonly<Record<string, { outer?: Outer }>>): ReadonlySet<string> => new Set(bells.filter((id) => !rooms[id]?.outer?.accepted))
interface Hull { axis: [number, number]; profile: [number, number][] }
interface Points { getX(i: number): number; getY(i: number): number; getZ(i: number): number }
const LIP = 2.1, WITHIN = 0.12, SHOULDER = 15

const inner = (h: Hull, y: number) => { const p = h.profile; let i = 0; while (i + 2 < p.length && y > p[i + 1][1]) i++; const [r0, y0] = p[i], [r1, y1] = p[i + 1]; return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0) }

/** The faces of a mesh in two lists: what belongs to the room, and what looks out into the open air. */
export function parted(at: Points, index: ArrayLike<number>, hull: Hull): { room: number[]; open: number[] } {
  const room: number[] = [], open: number[] = [], [cx, cz] = hull.axis
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]], ax = at.getX(a), ay = at.getY(a), az = at.getZ(a), ux = at.getX(b) - ax, uy = at.getY(b) - ay, uz = at.getZ(b) - az, vx = at.getX(c) - ax, vy = at.getY(c) - ay, vz = at.getZ(c) - az
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, n = Math.hypot(nx, ny, nz) || 1, x = ax + (ux + vx) / 3 - cx, y = ay + (uy + vy) / 3, z = az + (uz + vz) / 3 - cz, r = Math.hypot(x, z) || 1
    const out = (nx * x + nz * z) / (n * r) > 0.15 || (y > SHOULDER && ny / n > 0.5); (out && y > LIP && r - inner(hull, y) > -WITHIN ? open : room).push(a, b, c)
  }
  return { room, open }
}
