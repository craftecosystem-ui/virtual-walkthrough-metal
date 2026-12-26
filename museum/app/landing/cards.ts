/** The rooms and the things to do on the opening page, in the order one meets them. Words: the `card.` and `do.` lines of the dictionaries. Pictures: public/brand/landing. */
import type { Key } from '../../src/metal/i18n/core'
import type { ZoneId } from '../../src/metal/world/base'
import { LAYOUT } from '../../src/metal/world/plan'

/** `room`: the packed room it shows (public/rooms/index.json). A wide one takes two columns. */
export interface Card { room: string; line: Key; /** Where the packed room holds several of the plan's rooms: its name for all of them. */ name?: Key; wide?: boolean }
export const CARDS: readonly Card[] = [
  { room: 'copper', line: 'card.copper', wide: true }, { room: 'bronze', line: 'card.bronze' }, { room: 'brass', line: 'card.brass' }, { room: 'thread', line: 'card.thread', wide: true },
  { room: 'iron', line: 'card.iron' }, { room: 'bidri', line: 'card.bidri' }, { room: 'silver', line: 'card.silver' }, { room: 'gold', line: 'card.gold', wide: true }, { room: 'fire', line: 'card.fire' },
  { room: 'house', line: 'card.house' }, { room: 'market', line: 'card.market', name: 'floor.market' }, { room: 'voice', line: 'card.voice', name: 'floor.voice' }, { room: 'body', line: 'card.body', name: 'card.name.body' }, { room: 'sky', line: 'card.sky', name: 'floor.sky' }, { room: 'lamp', line: 'card.lamp', name: 'card.name.lamp' }, { room: 'crown', line: 'card.crown', name: 'floor.crown' },
]
/** Taken from the running museum. One whose picture is not `taken` yet is left out, and one that belongs to a `zone` while that is closed. */
export const DOING: readonly { id: string; name: Key; line: Key; taken?: boolean; zone?: ZoneId }[] = [
  { id: 'f-bell', name: 'do.bell', line: 'do.bell.line', taken: true }, { id: 'f-sound', name: 'do.sound', line: 'do.sound.line', taken: true }, { id: 'f-games', name: 'do.games', line: 'do.games.line', taken: true, zone: 'fire' },
  { id: 'f-map', name: 'do.map', line: 'do.map.line' }, { id: 'f-languages', name: 'do.languages', line: 'do.languages.line', taken: true }, { id: 'f-night', name: 'do.night', line: 'do.night.line' },
]
export const doingFor = (open: ReadonlySet<string>) => DOING.filter((d) => d.taken && (!d.zone || open.has(d.zone)))
/** A packed room names the rooms of the plan it covers; a visitor goes to their zones. */
const ZONE_OF: ReadonlyMap<string, ZoneId> = new Map(LAYOUT.rooms.map((r) => [r.id, r.zone]))
interface Packed { covers?: string[]; waits?: boolean }
/** The cards of the rooms a visitor may enter in this version, each with the first room of the plan one can go to there. One that waits for its first look has no card, nor one the curators have closed. */
export function cardsFor(rooms: Readonly<Record<string, Packed>>, open: ReadonlySet<string>): (Card & { zone: ZoneId })[] {
  return CARDS.flatMap((c) => { const r = rooms[c.room]; if (!r || r.waits) return []; const zone = (r.covers ?? []).map((id) => ZONE_OF.get(id)).find((z) => z !== undefined && open.has(z)); return zone ? [{ ...c, zone }] : [] })
}
