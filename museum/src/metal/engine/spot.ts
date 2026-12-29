type V3 = [number, number, number]

/**
 * A small warm lamp for each work alone, reckoned in the work's own shading: it needs no baking, no mast and no list, and lights nothing else. `share`: how many times as much as the lamps of the room already give the work; `less`: works whose files are pale take less of it, others more.
 */
export interface Spots { share: number; /** How much of the gleam of the lamps the skins behind the works keep, so that the works stand out before them. */ behind?: Readonly<Record<string, number>>; own?: Readonly<Record<string, number>> }
export const SPOTS: Readonly<Record<string, Spots>> = {
  bronze: { share: 1.6, behind: { wall: 0.88 }, own: { de43d186: 0.45, '399da740': 2.2, '39a6a95b': 0.7, af15e798: 0.8, zen18949215: 0.6, met485529: 0.4, dc468842: 0.9, met244454: 1, cf5710fa: 1.3, '7785f990': 1.3 } },
}
/** What a skin behind the works shows of the lamps: less, where its room says so. */
export const behindWorks = <T extends { gleam?: number }>(room: string, skin: string, c: T): T => { const k = SPOTS[room]?.behind?.[skin]; return k === undefined ? c : { ...c, gleam: (c.gleam ?? 1) * k } }
const lum = (c: V3) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
/** Where the lamp of a work stands, before it, above and a little to one side so that its form is seen, and how strong it is; null where a room has none. `yaw`: the way the work looks, in radians. */
export function spotOn(room: string, id: string, mid: V3, tall: number, wide: number, yaw: number, has: readonly V3[]): { at: V3; on: number } | null {
  const s = SPOTS[room]; if (!s) return null; const share = s.own?.[id] ?? s.share, size = Math.max(tall, wide * 2), d = Math.max(0.9, size * 1.35), out = d * 0.8, up = d * 0.6
  const side = yaw - 0.6; return { at: [mid[0] + Math.sin(side) * out, mid[1] + up, mid[2] - Math.cos(side) * out], on: share * has.reduce((n, c) => n + lum(c), 0) * (1 + d * d) }
}
