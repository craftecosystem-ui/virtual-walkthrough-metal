import type { Tier } from './state'

/**
 * Which size of a picture the card reads. It takes the two sizes between which one point of the screen lies, measured across the view (along it, on a slanted floor or wall, it reads several
 * points side by side instead of a smaller size). So a picture that begins with the larger of these two looks the same as the whole one, and what is finer lies on the card unread.
 * `px`: metres of the surface behind one point of the screen, `texel`: metres of one point of the picture, `spare`: sizes in reserve.
 */
export const sizeAt = (px: number, texel: number, spare = 0) => Math.max(0, Math.floor(Math.log2(px / texel) - spare))
/** At the corner of the picture a point of the screen covers a smaller angle than in its middle, and the nearest piece may stand there after a turn of the head: so many sizes finer it is asked for. */
export const cornerOf = (fov: number, aspect: number) => { const t = Math.tan((fov * Math.PI) / 360); return Math.log2(1 + t * t * (1 + aspect * aspect)) }
/** The share of that reserve by quality. */
export const SPARE: Record<Tier, number> = { low: 1, medium: 1, high: 1 }
/** Metres one comes nearer before a finer size is here: so much earlier it is asked for. */
export const leadOf = (speed: number) => Math.min(12, Math.max(0, speed) * 1.5)
/** Nobody stands nearer to a room he cannot see yet, metres. */
export const UNSEEN = 4
/** So near the eye, metres, one sees a picture that is too coarse. */
export const BESIDE = 3
/** Added to the distance of what is not in sight, so that it stands in the queue behind everything that is. Not so the first size of a room that is still coming: its door waits for it. */
export const HIDDEN = 1e6

/** Where a picture is stretched most over a shape: metres of the surface for one unit of the picture's coordinates, along the longer way. There the card reads the finest of its sizes. Only a two-hundredth of the surface, slivers mostly, is stretched further. */
export function spreadOf(at: ArrayLike<number>, uv: ArrayLike<number>, index: ArrayLike<number> | null) {
  const n = index ? index.length : at.length / 3, all: [number, number][] = []; let sum = 0
  for (let i = 0; i + 2 < n; i += 3) {
    const [a, b, c] = index ? [index[i], index[i + 1], index[i + 2]] : [i, i + 1, i + 2], u1 = uv[b * 2] - uv[a * 2], v1 = uv[b * 2 + 1] - uv[a * 2 + 1], u2 = uv[c * 2] - uv[a * 2], v2 = uv[c * 2 + 1] - uv[a * 2 + 1], d = u1 * v2 - u2 * v1; if (Math.abs(d) < 1e-12) continue
    let e = 0, f = 0, g = 0, l1 = 0, l2 = 0, l12 = 0
    for (let k = 0; k < 3; k++) { const p = at[b * 3 + k] - at[a * 3 + k], q = at[c * 3 + k] - at[a * 3 + k], s = (p * v2 - q * v1) / d, t = (q * u1 - p * u2) / d; e += s * s; f += s * t; g += t * t; l1 += p * p; l2 += q * q; l12 += p * q }
    const area = Math.sqrt(Math.max(0, l1 * l2 - l12 * l12)) / 2; if (!(area > 0)) continue
    const most = Math.sqrt((e + g + Math.sqrt((e - g) ** 2 + 4 * f * f)) / 2); all.push([most, area]); sum += area
  }
  all.sort((p, q) => q[0] - p[0]); let had = 0; for (const [most, area] of all) { had += area; if (had >= sum * 0.005) return most }
  return 0
}

/** MB that a small machine holds before rooms ahead are left unfetched and the reserve is given up: a phone, or one whose browser says it has 4 GB or less, which its graphics chip shares. */
export const SMALL = 1600
export const isSmall = (o: { memory?: number; coarse: boolean; short: number }) => (o.memory !== undefined && o.memory <= 4) || (o.coarse && o.short < 900)
/** The reserve on a small machine: there while there is room, and gone before the ceiling. Between the two marks it stays as it was, so that sizes do not come and go; and once given up it is not tried again from the same place (`moved`), for it may be larger than what lies between the marks. What the middle of the picture needs is never touched. */
export const reserveOf = (whole: number, small: boolean, held: number, most: number, had: boolean, moved = true) => (!small || (held < most * (had ? 0.95 : 0.75) && (had || moved)) ? whole : 0)
