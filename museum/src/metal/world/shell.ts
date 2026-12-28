/** The skin of a hanging bell as it is seen from the open air. `of`, `wears`: a closed shell lies in one skin with parts of the inside, and is shown in another. `accepted`: seen from outside and found good. `walls`: a wall of one layer that looks inward gets an outer face of the same shape in one even skin, 5 cm further out, so that no ornament of the inside comes through it. `f0`: how much a dark skin mirrors out there. `tone`: by how much a bright metal is darker there, so that it keeps its own colour before the glowing Bell. `rough`: how dull it is at least, so that no unevenness tears the edge of a mirrored picture. `within`: how deep, in metres, the outside reaches in at the slits of a bell. `bands`: false for one that was not cast or turned. `all`: the room has no light of its own yet, and all of it is lit by the open air. */
interface Look { f0?: number; tone?: [number, number, number]; rough?: number }
export type Outer = ({ of: string; wears: string; walls?: { of: string[]; wears: string } & Look; bands?: false; within?: number } & Look | { all: true }) & { accepted?: true }
/** The bells that nobody may see from the open air yet: only an outer skin that was looked at and accepted is shown there, and no plain dome stands in for it. */
export const unfinished = (bells: readonly string[], rooms: Readonly<Record<string, { outer?: Outer }>>): ReadonlySet<string> => new Set(bells.filter((id) => !rooms[id]?.outer?.accepted))
interface Hull { axis: [number, number]; profile: [number, number][] }
interface Points { getX(i: number): number; getY(i: number): number; getZ(i: number): number }
const LIP = 2.1, WITHIN = 0.12, SHOULDER = 15

const inner = (h: Hull, y: number) => { const p = h.profile; let i = 0; while (i + 2 < p.length && y > p[i + 1][1]) i++; const [r0, y0] = p[i], [r1, y1] = p[i + 1]; return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0) }

/** The faces of a mesh in two lists: what belongs to the room, and what looks out into the open air. */
export function parted(at: Points, index: ArrayLike<number>, hull: Hull, within = WITHIN): { room: number[]; open: number[] } {
  const room: number[] = [], open: number[] = [], [cx, cz] = hull.axis
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]], ax = at.getX(a), ay = at.getY(a), az = at.getZ(a), ux = at.getX(b) - ax, uy = at.getY(b) - ay, uz = at.getZ(b) - az, vx = at.getX(c) - ax, vy = at.getY(c) - ay, vz = at.getZ(c) - az
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, n = Math.hypot(nx, ny, nz) || 1, x = ax + (ux + vx) / 3 - cx, y = ay + (uy + vy) / 3, z = az + (uz + vz) / 3 - cz, r = Math.hypot(x, z) || 1
    const out = (nx * x + nz * z) / (n * r) > 0.15 || (y > SHOULDER && ny / n > 0.5); (out && y > LIP && r - inner(hull, y) > -within ? open : room).push(a, b, c)
  }
  return { room, open }
}

/** The coarse shape of a bell for far away is a closed shell, and its long flat faces cut deeper into the wall than the true curve does: there the outside is looked for this deep. */
const COARSE = 1.4, CLOSED = 0.25
/** As `parted`, and for a closed shell so deep that none of its outer faces keeps the skin of the inside: those stood black at the edge of the bell. A shape for near by has next to no outer faces of its own, and what looks outward there belongs to the room. */
export function outsideOf(at: Points, index: ArrayLike<number>, hull: Hull, within = WITHIN): { room: number[]; open: number[] } {
  const area = (l: ArrayLike<number>) => { let s = 0; for (let i = 0; i < l.length; i += 3) { const [a, b, c] = [l[i], l[i + 1], l[i + 2]], ux = at.getX(b) - at.getX(a), uy = at.getY(b) - at.getY(a), uz = at.getZ(b) - at.getZ(a), vx = at.getX(c) - at.getX(a), vy = at.getY(c) - at.getY(a), vz = at.getZ(c) - at.getZ(a); s += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) } return s }
  const deep = parted(at, index, hull, Math.max(within, COARSE)); return area(deep.open) > CLOSED * area(index) ? deep : parted(at, index, hull, within)
}

/** Which skins of a bell are seen from the open air, and what each wears there. */
export const wornBy = (o: Outer | undefined): [of: string, wears: string][] => o && 'of' in o ? [[o.of, o.wears], ...(o.walls?.of ?? []).map((n): [string, string] => [n, o.walls!.wears])] : []

/** Whether an eye is under the bell, within its wall: from there no outer face is to be seen. */
export const beneath = (h: Hull, x: number, y: number, z: number) => y < h.profile[h.profile.length - 1][1] && Math.hypot(x - h.axis[0], z - h.axis[1]) < inner(h, LIP)

/** How far out the outer face of a wall lies, in metres. Each corner goes out along its own normal, so two pieces that meet at an angle part by some millimetres, and the lit room shone through as a thin bright line. The same face once more where the wall itself stands closes every such joint from behind. Only the bells whose joints open get it: the Bidri and the Thread Bell have none, and what shows between the pieces of the Silver and the Brass Bell is built that way. */
export const JOINTED: ReadonlySet<string> = new Set(['iron', 'copper', 'gold', 'bronze'])
export const layersOf = (bell: string): readonly number[] => (JOINTED.has(bell) ? [0.05, 0] : [0.05])

/** The other side of a wall of one layer: each face turned round and each normal with it, and every place moved outward by `by`. `high`: how high a place lies; what stands on the floor in the same skin is left out. */
export function turnedOut(at: Points, normal: Points & { count: number }, index: ArrayLike<number>, by: number, high: (i: number) => number): { at: Float32Array; normal: Float32Array; index: number[] } {
  const n = new Float32Array(normal.count * 3), p = new Float32Array(normal.count * 3), l: number[] = []; for (let i = 0; i < normal.count; i++) { const v = [-normal.getX(i), -normal.getY(i), -normal.getZ(i)], k = by / (Math.hypot(...v) || 1); n.set(v, i * 3); p.set([at.getX(i) + v[0] * k, at.getY(i) + v[1] * k, at.getZ(i) + v[2] * k], i * 3) }
  for (let i = 0; i < index.length; i += 3) if (high(index[i]) + high(index[i + 1]) + high(index[i + 2]) > 3 * (LIP - 0.2)) l.push(index[i], index[i + 2], index[i + 1]); return { at: p, normal: n, index: l }
}
/** The faces of a closed shell that belong to its rim, and those of the wall above it: a rim may wear another skin than its bell. */
export function aboveRim(at: Points, index: readonly number[]): { rim: number[]; wall: number[] } {
  const rim: number[] = [], wall: number[] = []; for (let i = 0; i < index.length; i += 3) (at.getY(index[i]) + at.getY(index[i + 1]) + at.getY(index[i + 2]) > 3 * (LIP + 0.4) ? wall : rim).push(index[i], index[i + 1], index[i + 2]); return { rim, wall }
}
