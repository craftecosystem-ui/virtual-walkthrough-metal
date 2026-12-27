/** Which of the home page's cards lead somewhere in this version of the museum. */
import { HOURS_OPEN } from '../../src/metal/sky/sun'
import { NAMES, type ZoneId } from '../../src/metal/world/base'
import { LAYOUT, SLOT_BY_ID } from '../../src/metal/world/plan'
import { FEATURE_GROUPS, ROOM_GROUPS, type Card, type RoomCard } from './cards'

/** A packed room names the rooms of the plan it covers; a visitor goes to their zones. */
const ZONE_OF: ReadonlyMap<string, ZoneId> = new Map(LAYOUT.rooms.map((r) => [r.id, r.zone]))
export interface Packed { covers?: string[]; waits?: boolean }
type Rooms = Readonly<Record<string, Packed>>
/** What a card stands for: the packed room of its name, or, where a place is packed in several parts (the Hold: hold-engine, hold-water, …), all of them that are ready. */
export function packedAs(rooms: Rooms, room: string): Packed | undefined {
  if (rooms[room] || room !== 'hold') return rooms[room]
  const parts = Object.entries(rooms).filter(([id]) => id.startsWith('hold-')).map(([, p]) => p), ready = parts.filter((p) => !p.waits); return parts.length ? { covers: ready.flatMap((p) => p.covers ?? []), waits: !ready.length } : undefined
}
/** Where one arrives when a packed room is chosen: the first room of the plan in it that one may enter. Nowhere while it waits for its first look or the curators have closed it. */
export function wayInto(rooms: Rooms, open: ReadonlySet<string>, room: string): ZoneId | undefined {
  const r = packedAs(rooms, room); return !r || r.waits ? undefined : (r.covers ?? []).map((id) => ZONE_OF.get(id)).find((z) => z !== undefined && open.has(z))
}
/** Whether a card is still to come: its room is not built, waits for its first look, or stands on a floor that is not open yet. One that the curators have closed does not count. */
export const moreToCome = (rooms: Rooms, zoneOf: ReadonlyMap<string, ZoneId> = ZONE_OF) => ROOM_GROUPS.flat().some(({ room }) => { const r = packedAs(rooms, room); return !r || !!r.waits || !(r.covers ?? []).some((id) => zoneOf.has(id)) })
export interface OpenRoom extends RoomCard { zone: ZoneId; /** the room whose name stands on the card, where the dictionaries have none for the whole */ named: ZoneId; /** the rooms of the plan in it that one may enter */ covers: ReadonlySet<string> }
/** The cards of the rooms a visitor may enter, in the groups they were made in. */
export const openRooms = (rooms: Rooms, open: ReadonlySet<string>): OpenRoom[][] => ROOM_GROUPS.map((g) => g.flatMap((c) => { const zone = wayInto(rooms, open, c.room); return zone ? [{ ...c, zone, named: c.room in NAMES ? (c.room as ZoneId) : zone, covers: new Set(packedAs(rooms, c.room)!.covers!.filter((id) => open.has(ZONE_OF.get(id) ?? ''))) }] : [] }))
/** The works that stand in the rooms of those cards: the number the page names is that of its cards together. */
export const worksIn = <T extends { slot: string }>(works: T[], places: readonly OpenRoom[][]): T[] => { const rooms = new Set(places.flat().flatMap((r) => [...r.covers])); return works.filter((p) => rooms.has(SLOT_BY_ID[p.slot]?.room ?? '')) }
/** The features there are now: their room is open, and their picture has been taken. */
export const openFeatures = (rooms: Rooms, open: ReadonlySet<string>, taken: (image: string) => boolean): Card[][] => FEATURE_GROUPS.map((g) => g.filter((f) => taken(f.image) && (f.rooms ?? []).every((r) => wayInto(rooms, open, r)) && (!f.hours || HOURS_OPEN)))
