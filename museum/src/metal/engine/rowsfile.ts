/**
 * The light of the rows of lamps as one small file, so that nobody's machine has to reckon it: scripts/lamp/rows.ts writes it with the very code of rows.ts.
 * Half floats, a little rounded (at most a fifth of a percent), channel by channel, each as the step from the one before it, low bytes and high bytes apart, gzip over all.
 */
/** In public/world/lamp, with a part of its fingerprint in the name; the script writes this line too. */
export const FILE = 'rows.e824b87a.bin'
export interface RowsLit { room: Uint16Array<ArrayBuffer>; wall: Uint16Array<ArrayBuffer> }
/** Values in the room (four channels) and on the walls (two of four are used). */
export interface Sizes { room: number; wall: number }

const planes = (s: Sizes) => [...[0, 1, 2, 3].map((c) => ({ of: 'room' as const, c, n: s.room / 4 })), ...[0, 1].map((c) => ({ of: 'wall' as const, c, n: s.wall / 4 }))]
/** Two bits fewer: as fine as the eye can need, and a third smaller. */
export const coarse = (h: number) => { const sign = h & 0x8000, v = Math.min(0x7bfc, ((h & 0x7fff) + 2) & ~3); return v ? sign | v : 0 }

export function laid(l: RowsLit): Uint8Array<ArrayBuffer> {
  const list = planes({ room: l.room.length, wall: l.wall.length }), all = list.reduce((n, p) => n + p.n, 0), out = new Uint8Array(all * 2); let o = 0
  for (const p of list) { let was = 0; for (let i = 0; i < p.n; i++, o++) { const v = coarse(l[p.of][i * 4 + p.c]) >> 2, d = (v - was) & 0x3fff; was = v; const z = d < 0x2000 ? d * 2 : (0x4000 - d) * 2 - 1; out[o] = z & 255; out[all + o] = z >> 8 } }
  return out
}
export async function taken(from: Uint8Array, s: Sizes, breathe: () => Promise<unknown> = async () => {}): Promise<RowsLit> {
  const list = planes(s), all = list.reduce((n, p) => n + p.n, 0), l: RowsLit = { room: new Uint16Array(s.room), wall: new Uint16Array(s.wall) }; if (from.length !== all * 2) throw new Error('the light of the rows has another size'); let o = 0
  for (const p of list) { await breathe(); let was = 0; for (let i = 0; i < p.n; i++, o++) { const z = from[o] | (from[all + o] << 8); was = (was + (z & 1 ? -((z + 1) >> 1) : z >> 1)) & 0x3fff; l[p.of][i * 4 + p.c] = was << 2 } }
  return l
}
/** The file, or nothing where it cannot be had: then the light is reckoned. */
export async function fetched(s: Sizes, breathe?: () => Promise<unknown>): Promise<RowsLit | null> {
  try {
    const r = await fetch(`/world/lamp/${FILE}`, { signal: AbortSignal.timeout(10000) }); if (!r.ok || !r.body) return null
    return await taken(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), s, breathe)
  } catch { return null }
}
