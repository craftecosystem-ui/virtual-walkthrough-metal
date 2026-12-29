/** How a work is looked at close to. Works under a hand's width fill the picture as the large ones do: the eye comes nearer, the lens cuts nothing off, and what lies flat is seen from above. */
export interface View { small: boolean; dist: number; least: number; most: number; pitch: number; high: number; lift: number }
export const SMALL = 0.25, NEAR = 0.12
const round = (tall: number, radius: number) => Math.hypot(radius, tall / 2)
/** From how high one looks straight at the face of a thin work, such as a coin, that lies tipped on its stand: `size` is its width, height and depth in its file, `pose` how the stand holds it, with z towards the visitor. Undefined for a work that is not thin or has no pose. */
export function faceOf(size: readonly number[], pose?: readonly (readonly number[])[]): number | undefined {
  const [a, b] = [...size].sort((p, q) => p - q); if (!pose || !(a < b * 0.35)) return undefined
  const k = size.indexOf(a), up = pose[1][k] < 0 ? -1 : 1; return Math.atan2(pose[1][k] * up, pose[2][k] * up)
}
export function viewOf(tall: number, radius: number, fov: number, aspect: number, face?: number): View {
  const size = Math.max(tall, radius * 2), base = Math.max(tall, radius * 1.5) * 1.32, most = tall * 3.2 + 1
  if (size >= SMALL) return { small: false, dist: base + 0.3, least: tall * 0.4 + 0.1, most, pitch: 0.06, high: 1.1, lift: 0 }
  const across = (radius * 2.24) / (2 * Math.tan((fov * Math.PI) / 360) * Math.max(0.2, aspect)), dist = Math.max(base + 0.3 * (size / SMALL) ** 2, across, round(tall, radius) + 0.012)
  return { small: true, dist, least: Math.min(dist, round(tall, radius) + 0.01), most, pitch: face !== undefined ? Math.min(1.45, Math.max(0.3, face)) : tall < radius ? 1 : 0.3, high: 1.45, lift: Math.max(0.006, dist * 0.15) }
}
/** From how far the whole of a work is in the picture, for an eye that looks at its middle from `yaw` and `pitch`: `corners` are counted from there, `part` is how much of the picture they may take, `free` the share of its height that no panel covers. */
export function wholeFrom(corners: readonly { x: number; y: number; z: number }[], yaw: number, pitch: number, fov: number, aspect: number, part = 0.96, free = 1): number {
  const t = Math.tan((fov * Math.PI) / 360) * part, a = Math.sin(yaw), b = -Math.cos(yaw), c = Math.cos(pitch), s = Math.sin(pitch)
  return Math.max(...corners.map((p) => { const out = p.x * a + p.z * b; return out * c + p.y * s + Math.max(Math.abs(p.x * b - p.z * a) / (t * aspect), Math.abs(p.y * c - out * s) / (t * free)) }))
}
/** Where the picture begins, for an eye `away` from the middle of the work. */
export const nearOf = (tall: number, radius: number, away: number) => (Math.max(tall, radius * 2) >= SMALL ? NEAR : Math.min(NEAR, Math.max(0.004, (away - round(tall, radius)) * 0.5)))

type Ray = { o: readonly [number, number, number]; d: readonly [number, number, number] }
/** Whether a ray goes past a work, with a little to spare round it. */
export function beside(q: { mid: { x: number; y: number; z: number }; radius: number; tall: number }, { o, d }: Ray): boolean {
  const r = q.radius * 1.1, h = q.tall * 0.6, lo = [q.mid.x - r, q.mid.y - h, q.mid.z - r], hi = [q.mid.x + r, q.mid.y + h, q.mid.z + r]; let t0 = 0, t1 = Infinity
  for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return true; continue } const a = (lo[i] - o[i]) / d[i], b = (hi[i] - o[i]) / d[i]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)) }
  return t0 > t1
}
