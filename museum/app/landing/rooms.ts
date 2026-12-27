/** Which of the home page's cards lead somewhere in this version of the museum. */
import { HOURS_OPEN } from '../../src/metal/sky/sun'
import { NAMES, type ZoneId } from '../../src/metal/world/base'
import { LAYOUT } from '../../src/metal/world/plan'
import { FEATURE_GROUPS, ROOM_GROUPS, type Card, type RoomCard } from './cards'

/** A packed room names the rooms of the plan it covers; a visitor goes to their zones. */
const ZONE_OF: ReadonlyMap<string, ZoneId> = new Map(LAYOUT.rooms.map((r) => [r.id, r.zone]))
export interface Packed { covers?: string[]; waits?: boolean }
type Rooms = Readonly<Record<string, Packed>>
/** Where one arrives when a packed room is chosen: the first room of the plan in it that one may enter. Nowhere while it waits for its first look or the curators have closed it. */
export function wayInto(rooms: Rooms, open: ReadonlySet<string>, room: string): ZoneId | undefined {
  const r = rooms[room]; return !r || r.waits ? undefined : (r.covers ?? []).map((id) => ZONE_OF.get(id)).find((z) => z !== undefined && open.has(z))
}
export interface OpenRoom extends RoomCard { zone: ZoneId; /** the room whose name stands on the card, where the dictionaries have none for the whole */ named: ZoneId; covers: ReadonlySet<string> }
/** The cards of the rooms a visitor may enter, in the groups they were made in. */
export const openRooms = (rooms: Rooms, open: ReadonlySet<string>): OpenRoom[][] => ROOM_GROUPS.map((g) => g.flatMap((c) => { const zone = wayInto(rooms, open, c.room); return zone ? [{ ...c, zone, named: c.room in NAMES ? (c.room as ZoneId) : zone, covers: new Set(rooms[c.room]!.covers) }] : [] }))
/** The features there are now: their room is open, and their picture has been taken. */
export const openFeatures = (rooms: Rooms, open: ReadonlySet<string>, taken: (image: string) => boolean): Card[][] => FEATURE_GROUPS.map((g) => g.filter((f) => taken(f.image) && (f.rooms ?? []).every((r) => wayInto(rooms, open, r)) && (!f.hours || HOURS_OPEN)))
