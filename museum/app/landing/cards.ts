/** The rooms and the things to do on the opening page, in the order one meets them. Words: the `card.` and `do.` lines of the dictionaries. Pictures: public/brand/landing. */
import type { Key } from '../../src/metal/i18n/core'
import { NAMES, type ZoneId } from '../../src/metal/world/base'

/** `room`: the packed room it shows (public/rooms/index.json). A wide one takes two columns. */
export interface Card { room: string; line: Key; /** Where the packed room holds several of the plan's rooms: its name for all of them. */ name?: Key; wide?: boolean }
export const CARDS: readonly Card[] = [
  { room: 'copper', line: 'card.copper', wide: true }, { room: 'bronze', line: 'card.bronze' }, { room: 'brass', line: 'card.brass' }, { room: 'thread', line: 'card.thread', wide: true },
  { room: 'iron', line: 'card.iron' }, { room: 'bidri', line: 'card.bidri' }, { room: 'silver', line: 'card.silver' }, { room: 'gold', line: 'card.gold', wide: true }, { room: 'fire', line: 'card.fire' },
  // the House comes back here with its new picture, the one with the swings
  { room: 'body', line: 'card.body', name: 'card.name.body' }, { room: 'lamp', line: 'card.lamp', name: 'card.name.lamp' },
]
/** Taken from the running museum. One whose picture is not `taken` yet is left out. */
export const DOING: readonly { id: string; name: Key; line: Key; taken?: boolean }[] = [
  { id: 'f-bell', name: 'do.bell', line: 'do.bell.line' }, { id: 'f-sound', name: 'do.sound', line: 'do.sound.line' }, { id: 'f-games', name: 'do.games', line: 'do.games.line' },
  { id: 'f-map', name: 'do.map', line: 'do.map.line' }, { id: 'f-languages', name: 'do.languages', line: 'do.languages.line' }, { id: 'f-night', name: 'do.night', line: 'do.night.line' },
]
interface Packed { covers?: string[]; waits?: boolean }
/** The cards of the rooms a visitor may enter in this version, each with the first room of the plan one can go to there. One that waits for its first look has no card, nor one the curators have closed. */
export function cardsFor(rooms: Readonly<Record<string, Packed>>, open: ReadonlySet<string>): (Card & { zone: ZoneId })[] {
  return CARDS.flatMap((c) => { const r = rooms[c.room]; if (!r || r.waits) return []; const zone = (r.covers ?? []).find((z): z is ZoneId => z in NAMES && open.has(z)); return zone ? [{ ...c, zone }] : [] })
}
