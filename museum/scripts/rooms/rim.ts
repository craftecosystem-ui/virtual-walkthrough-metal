type V3 = [number, number, number]
export interface Rim { low: number; high: number; eye: V3 }
export interface Pan { w: number; h: number; data: Float32Array }
export interface Disc { at: V3; r: number }
export interface Hull { axis: [number, number]; profile: [number, number][] }
const SOFT = 0.08, step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const wide = (p: [number, number][], y: number) => { for (let i = 0; i + 1 < p.length; i++) if (y <= p[i + 1][1]) return p[i][0] + ((p[i + 1][0] - p[i][0]) * Math.max(0, y - p[i][1])) / (p[i + 1][1] - p[i][1]); return 0 }

/** Where a look from a point inside a round room meets its wall. */
export function wallAt(from: V3, d: V3, hull: Hull): V3 {
  const [ax, az] = hull.axis, x = from[0] - ax, z = from[2] - az, a = d[0] ** 2 + d[2] ** 2, b = x * d[0] + z * d[2]; let y = from[1], t = 0
  for (let i = 0; i < 12; i++) { const r = wide(hull.profile, Math.max(0, y)); t = (Math.sqrt(Math.max(0, b * b - a * (x * x + z * z - r * r))) - b) / a; y = from[1] + d[1] * t }
  return [from[0] + d[0] * t, y, from[2] + d[2] * t]
}
/** A room with an open rim has its panorama from high above it, and so sees the ground through the rim. What stands in the room looks out level, at the horizon. Between rail and lip the panorama takes what is seen from there. */
export function rimmed(pan: Pan, at: V3, hull: Hull, rim: Rim, see: (d: V3, beyond: number) => V3): { pan: Pan; share: number } {
  const data = pan.data.slice(); let n = 0
  for (let j = 0; j < pan.h; j++) {
    const e = ((j + 0.5) / pan.h - 0.5) * Math.PI; if (Math.abs(e) > 0.35) continue // the rim is far off and low: only shallow looks can meet it
    for (let i = 0; i < pan.w; i++) {
      const a = ((i + 0.5) / pan.w - 0.5) * 2 * Math.PI, p = wallAt(at, [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)], hull), k = step(rim.low, rim.low + SOFT, p[1]) * (1 - step(rim.high - SOFT, rim.high, p[1])); if (k <= 0) continue
      const d: V3 = [p[0] - rim.eye[0], p[1] - rim.eye[1], p[2] - rim.eye[2]], l = Math.hypot(...d), c = see([d[0] / l, d[1] / l, d[2] / l], l + 0.1), o = (j * pan.w + i) * 3; n++
      for (let q = 0; q < 3; q++) data[o + q] += (c[q] - data[o + q]) * k
    }
  }
  return { pan: { w: pan.w, h: pan.h, data }, share: n / (pan.w * pan.h) }
}
/** Takes a round lamp that shines down out of a panorama taken from below it, and tells how bright it is. A panorama can only show it in one place, and every other place in the room would mirror it from there. */
export function unlamped(pan: Pan, at: V3, disc: Disc): { pan: Pan; tone: V3 | null; share: number } {
  const data = pan.data.slice(), up = disc.at[1] - at[1], x = at[0] - disc.at[0], z = at[2] - disc.at[2], sum = [0, 0, 0], ring = [0, 0, 0], on: number[] = []; let n = 0, m = 0, was = 0, now = 0; if (up <= 0) return { pan, tone: null, share: 0 }
  const lum = (d: Float32Array, o: number) => 0.2126 * d[o] + 0.7152 * d[o + 1] + 0.0722 * d[o + 2]
  for (let j = Math.floor(pan.h / 2); j < pan.h; j++) for (let i = 0; i < pan.w; i++) {
    const e = ((j + 0.5) / pan.h - 0.5) * Math.PI, a = ((i + 0.5) / pan.w - 0.5) * 2 * Math.PI, t = up / Math.sin(e), k = Math.hypot(x + Math.sin(a) * Math.cos(e) * t, z - Math.cos(a) * Math.cos(e) * t) / disc.r, o = (j * pan.w + i) * 3
    if (k < 0.7) { n++; for (let q = 0; q < 3; q++) sum[q] += pan.data[o + q] } else if (k > 1.12 && k < 1.4) { m++; for (let q = 0; q < 3; q++) ring[q] += pan.data[o + q] }
    if (k < 1.12) on.push(o)
  }
  for (const o of on) for (let q = 0; q < 3; q++) data[o + q] = Math.min(data[o + q], ring[q] / Math.max(1, m))
  for (let j = 0; j < pan.h; j++) { const w = Math.cos(((j + 0.5) / pan.h - 0.5) * Math.PI); for (let i = 0; i < pan.w; i++) { const o = (j * pan.w + i) * 3; was += w * lum(pan.data, o); now += w * lum(data, o) } }
  return { pan: { w: pan.w, h: pan.h, data }, tone: n ? [sum[0] / n, sum[1] / n, sum[2] / n] : null, share: 1 - now / was }
}
/** Takes a lit globe that hangs under a shade out of a panorama taken from below. The walls above the edge of the shade never see it, yet they would mirror it from the wall behind. In its place comes the dark of the shade round it. */
export function shaded(pan: Pan, at: V3, globe: Disc): { pan: Pan; share: number } {
  const data = pan.data.slice(), c: V3 = [globe.at[0] - at[0], globe.at[1] - at[1], globe.at[2] - at[2]], far = Math.hypot(...c), on: number[] = [], round: number[] = []; if (far <= globe.r * 1.5) return { pan, share: 0 }
  const edge = Math.cos(Math.asin((globe.r * 1.05) / far)), rim = Math.cos(Math.asin(Math.min(1, (globe.r * 1.5) / far))), lum = (d: Float32Array, o: number) => 0.2126 * d[o] + 0.7152 * d[o + 1] + 0.0722 * d[o + 2]; let was = 0, now = 0
  for (let j = 0; j < pan.h; j++) for (let i = 0; i < pan.w; i++) { const e = ((j + 0.5) / pan.h - 0.5) * Math.PI, a = ((i + 0.5) / pan.w - 0.5) * 2 * Math.PI, k = (Math.sin(a) * Math.cos(e) * c[0] + Math.sin(e) * c[1] - Math.cos(a) * Math.cos(e) * c[2]) / far; if (k > edge) on.push((j * pan.w + i) * 3); else if (k > rim) round.push((j * pan.w + i) * 3) }
  round.sort((a, b) => lum(pan.data, a) - lum(pan.data, b)); const dim = round.slice(0, Math.ceil(round.length / 2)), fill = [0, 1, 2].map((q) => dim.reduce((t, o) => t + pan.data[o + q], 0) / Math.max(1, dim.length))
  if (dim.length) for (const o of on) if (lum(pan.data, o) > lum(new Float32Array(fill), 0)) for (let q = 0; q < 3; q++) data[o + q] = fill[q]
  for (let j = 0; j < pan.h; j++) { const w = Math.cos(((j + 0.5) / pan.h - 0.5) * Math.PI); for (let i = 0; i < pan.w; i++) { const o = (j * pan.w + i) * 3; was += w * lum(pan.data, o); now += w * lum(data, o) } }
  return { pan: { w: pan.w, h: pan.h, data }, share: 1 - now / was }
}
