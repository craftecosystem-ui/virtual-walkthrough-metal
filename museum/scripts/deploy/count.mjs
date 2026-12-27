import { laterOf, listsOf } from '../../src/metal/engine/lists.ts'

/**
 * What one visitor downloads for a room, in bytes, for each quality and for both ways the pictures come: as `.skin` files (Chrome, Edge, Firefox and the like on a
 * computer, where helpers unpack them) and as KTX2 read level by level (telephones, and wherever the helpers cannot run).
 * It follows the rules of the engine (src/metal/engine/house.ts `aim`, light.ts `Picture.aim`): the quality changes how many points the picture has, and so which step
 * of a picture the eye asks for. Counted for a window of 1920 × 1080 on a screen with two points to the pixel; on a plain screen all three are as low.
 *   door  what must be here before the room is shown (a bake that tells no `door` is shown with the coarsest step of everything)   far  the whole room seen from FAR metres    near  after a walk up to every wall: every picture at its finest
 */
export const HIGH = { low: 1080, medium: 1350, high: 2160 }, FAR = 30, NEAR = 0.3, MANY = 60e6
const FIRST = { skin: 96 << 10, light: 64 << 10, cap: 256 << 10 }, GATE = 1, step = (d, H, metres) => Math.max(0, Math.floor(Math.log2((d * 2 * Math.tan(Math.PI / 6)) / H / metres) + 0.2))

/** The levels of a KTX2 file from its first bytes: size of the picture, and up to which byte each level reaches. */
export function levels(b) {
  if (b.readUInt32LE(0) !== 0x58544bab) throw new Error('not a packed picture')
  const w = b.readUInt32LE(20), h = b.readUInt32LE(24), n = Math.max(1, b.readUInt32LE(40)); return { w, h, ends: Array.from({ length: n }, (_, i) => Number(b.readBigUInt64LE(80 + i * 24)) + Number(b.readBigUInt64LE(88 + i * 24))) }
}
/** Bytes read of a KTX2 file until level k is here. */
const read = (l, k, kind, size) => { let i = Math.max(0, Math.min(k, l.ends.length - 1)); while (i > 0 && ((l.w >> i) % 4 || (l.h >> i) % 4)) i--; return Math.min(size, Math.max(FIRST[kind], l.ends[i])) }

/** `sizeOf(url)`: bytes of a file; `levelsOf(url)`: its levels; `lightMetres`: metres that the whole picture of the light is wide. */
export function weighed(room, skins, { sizeOf, levelsOf, lightMetres }) {
  const heavy = (l) => [...new Set(l.filter(Boolean))].reduce((n, u) => n + sizeOf(u), 0), all = heavy([room.glb, room.mid, room.distant, room.far, ...(room.lists?.files ?? []), room.crowd?.file, room.flames?.file]), list = listsOf(room), middle = list[laterOf(list)], out = {}
  const cubes = (room.captures ?? []).map((c) => c.file), part = Math.max(0, ...(room.lightParts ?? []).map((p) => sizeOf(p.file))), packed = (u, k, kind) => read(levelsOf(u), k, kind, sizeOf(u))
  for (const [tier, H] of Object.entries(HIGH)) {
    const at = (when) => {
      const shapes = when === 'door' ? all - heavy([middle?.file]) : all // the middle form comes after the door has opened
      const light = room.light ? (when === 'far' ? packed(room.light, Math.max(0, Math.floor(Math.log2((FAR * 2 * Math.tan(Math.PI / 6)) / H / (lightMetres / levelsOf(room.light).w)) + 0.4)), 'light') : when === 'door' ? (room.door ? packed(room.light, GATE, 'light') + part : packed(room.light, 99, 'light')) : sizeOf(room.light)) : 0
      const sky = room.sky ? (when === 'door' ? packed(room.sky.file, 2, 'cap') : sizeOf(room.sky.file)) : 0, air = cubes.reduce((n, u) => n + (when === 'far' ? packed(u, 1, 'cap') : when === 'door' && !room.door ? packed(u, 99, 'cap') : sizeOf(u)), 0), done = new Set(); let skin = 0, ktx2 = 0
      const wants = new Map() // one picture may be on several walls: the nearest says
      for (const [name, key] of Object.entries(room.skins)) { const s = skins[key]; for (const [kind, f] of Object.entries(s?.files ?? {})) { const d = when === 'near' ? NEAR : when === 'far' ? FAR : room.door ? room.door[name] ?? Infinity : Infinity, m = Math.min(s.metres[0] / f.w, s.metres[1] / f.h), k = d === Infinity ? 99 : step(d, H, m), id = f.steps[0][1], was = wants.get(id); wants.set(id, { f, k: Math.min(k, was?.k ?? 99), own: s[kind === 'rm' ? 'orm' : kind] }) } }
      for (const { f, k, own } of wants.values()) { const to = f.steps.find(([s]) => s <= k)?.[0] ?? 0; for (const [s, u] of f.steps) if (s >= to && !done.has(u)) { done.add(u); skin += sizeOf(u) } if (own && !done.has(own)) { done.add(own); ktx2 += packed(own, k, 'skin') } }
      const rest = shapes + light + sky + air; return { shapes, light, air: air + sky, skin: rest + skin, ktx2: rest + ktx2 }
    }
    out[tier] = { door: at('door'), far: at('far'), near: at('near') }
  }
  return out
}
const mb = (n) => (n / 1e6).toFixed(1)
/** The table for people, and the rooms that are over the mark on Medium. */
export function told(rooms) {
  const lines = ['| room | quality | before the door opens | far (30 m) | near | near, as KTX2 |', '|---|---|---|---|---|---|'], heavy = []
  for (const [id, r] of Object.entries(rooms)) { for (const [t, x] of Object.entries(r)) lines.push(`| ${id} | ${t} | ${mb(x.door.skin)} | ${mb(x.far.skin)} | ${mb(x.near.skin)} | ${mb(x.near.ktx2)} |`); const m = r.medium, over = [['before the door opens', m.door.skin], ['far', m.far.skin], ['near', m.near.skin], ['near, as KTX2', m.near.ktx2]].filter(([, n]) => n > MANY); if (over.length) heavy.push(`${id}: ${over.map(([w, n]) => `${mb(n)} MB ${w}`).join(', ')}`) }
  return `${lines.join('\n')}\n\nOver ${MANY / 1e6} MB on Medium: ${heavy.length ? `\n- ${heavy.join('\n- ')}` : 'none'}\n`
}
