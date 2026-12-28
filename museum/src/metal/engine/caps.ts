type V3 = [number, number, number]
/** A panorama of a room. Without `parts` it serves the whole room; with them only the skins named there. `turns` is the axis (x, z) of a round room: a point then sees the panorama as if it stood at the bearing where the panorama was taken. */
export interface Cap { /** Packed for later, not used. */ spare?: boolean; globe?: { at: V3; r: number }; file: string; at: V3; size?: number; turns?: [number, number]; parts?: string[]; /** Its walls are far away: it is mirrored by direction alone. For what stands outside the walls of its room, as the frame of a door. */ far?: boolean; /** The stands whose works mirror it: taken at the work, with the work itself left out. */ works?: string[] }

/** Which panorama a skin mirrors: the one that names it, else the first. */
export const capOf = (caps: readonly Cap[], skin: string) => Math.max(0, caps.findIndex((c) => c.parts?.includes(skin)))
/** The second panorama that serves the whole room, which is mixed with the first by distance; -1 where there is none. */
export const pairOf = (caps: readonly Cap[]) => caps.findIndex((c, i) => i > 0 && !c.parts && !c.works)
/** The third one, for a part of the room that neither of the two lies near; -1 where there is none. */
export const thirdOf = (caps: readonly Cap[]) => caps.findIndex((c, i) => i > pairOf(caps) && pairOf(caps) > 0 && !c.parts && !c.works && !c.spare)
/** The panorama taken at a stand for its own work; -1 where there is none. */
export const atStand = (caps: readonly Cap[], stand: string) => caps.findIndex((c) => c.works?.includes(stand))

interface Told { hull?: { axis: [number, number] } | null; skins?: object; captures?: (Omit<Cap, 'turns'> & { turns?: [number, number] | boolean; /** The skins it was taken for, in the words of a room's maker. */ for?: string[] })[] }
/** `pair` names the two that serve the whole room, one for each half of it, or three, one for each region, where a room brings more of them by place; the others are packed and kept as `more`, and nobody loads them. */
type Choice = { [file: string]: { parts?: string[]; turns?: [number, number] | boolean; /** A lamp close by that was drawn as a ball: it is taken out, or a mirror would see it as wide as a wall. */ globe?: { at: V3; r: number } } } & { pair?: never }
interface Pair { pair: [string, string] | [string, string, string] }
/** The panoramas of a room.json. What the room says itself counts; a room that says nothing takes the choice kept for it here. `turns: true` means the axis of the room. */
export function capsOf(room: Told, choice: Choice | Pair = {}) {
  const all = room.captures ?? [], two = choice.pair, caps = all; if (two) return [...(two as string[]).flatMap((f) => all.filter((c) => c.file === f)), ...all.filter((c) => !(two as string[]).includes(c.file)).map((c) => ({ ...c, spare: true }))] as Cap[]
  const silent = !caps.some((c) => c.parts || c.turns), own = silent && !Object.values(choice as Choice).some((c) => c.parts || c.turns)
  /* the first one serves whatever no other names; a skin of the room's drawing that the room does not have is passed over */
  const meant = (c: { for?: string[] }, i: number) => { const l = own && i ? (c.for ?? []).filter((p) => p in (room.skins ?? {})) : []; return l.length ? { parts: l } : undefined }
  return caps.map(({ for: f, ...c }, i) => { const { turns, ...more } = { ...c, ...meant({ for: f }, i), ...(silent ? (choice as Choice)[c.file] : undefined) }, axis = turns === true ? room.hull?.axis : turns || undefined; return { ...more, ...(axis && { turns: axis }) } as Cap })
}
/** The lowest and the highest point of the walls that a room mirrors. A vault may come down again towards its middle: its highest point is then not its last. */
export const heightsOf = (profile: readonly (readonly [number, number])[]): [number, number] => [Math.min(...profile.map((p) => p[1])), Math.max(...profile.map((p) => p[1]))]
/** The heights of the walls are those of the museum, as all else in a bake. Told from the room's own floor, every reflection of an upper room would be aimed at nothing: the panoramas then lie outside their own walls. */
export function hullFaults(room: { hull?: { profile?: readonly (readonly [number, number])[] } | null; captures?: readonly { file: string; at: readonly number[] }[] }): string[] {
  const p = room.hull?.profile; if (!p?.length) return []; const [low, high] = heightsOf(p); return (room.captures ?? []).filter((c) => c.at[1] < low - 0.5 || c.at[1] > high + 0.5).map((c) => `panorama "${c.file}" was taken at ${c.at[1]} m, but the walls it is mirrored on go from ${low} to ${high} m: are they told from the room's own floor?`)
}
/** Why the panoramas of a room cannot be used as told; empty when all is well. */
export function capFaults(room: Told, choice: Choice | Pair = {}) {
  if (choice.pair) { const files = (room.captures ?? []).filter((c) => !c.parts && !c.works).map((c) => c.file), n: number = choice.pair.length; return new Set<string>(choice.pair).size !== n || n < 2 || n > 3 ? ['the pair of panoramas names two or three different ones'] : (choice.pair as string[]).filter((f) => !files.includes(f)).map((f) => `panorama "${f}" is not in the room, or serves only a part of it`) }
  const caps = capsOf(room, choice), out: string[] = [], by = new Map<string, string>()
  for (const f of Object.keys(choice)) if (!caps.some((c) => c.file === f)) out.push(`panorama "${f}" is not in the room, but a choice is kept for it`)
  for (const [i, c] of caps.entries()) {
    const say = (t: string) => out.push(`panorama "${c.file}": ${t}`), told = room.captures![i].turns ?? choice[c.file]?.turns
    if (i === 0 && c.parts) say('the first one serves the whole room and names no parts')
    if (c.parts && !c.parts.length) say('its list of parts is empty')
    for (const p of c.parts ?? []) { if (!(p in (room.skins ?? {}))) say(`the room has no skin "${p}"`); if (by.has(p)) say(`"${p}" already mirrors "${by.get(p)}"`); by.set(p, c.file) }
    if (c.far && !c.parts) say('far walls are only for a panorama that names its parts')
    if (told === true && !c.turns) say('it turns, but the room tells no axis')
    if (c.turns && Math.hypot(c.at[0] - c.turns[0], c.at[2] - c.turns[1]) < 0.1) say('taken on the axis it has no bearing to turn to')
  }
  return out
}
