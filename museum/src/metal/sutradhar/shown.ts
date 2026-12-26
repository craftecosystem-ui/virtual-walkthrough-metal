/** What of the museum is offered: the curators can leave rooms, games, buttons and works out, or put them in another order. With nothing set every answer is what the code has. */
import { arrival, type Pose, type Round } from '../world/before'
import { MACHINES, type Machine } from '../world/machines'
import { groundY, SLOT_BY_ID, STATIONS, walkable, ZONES, zoneAt, type Station, type ZoneId } from '../world/plan'
import type { Row } from './reach'
import { held, setting, settingIn, touched } from './lines'

/** Those the curators named, in their order; all, as made, when they named none. */
export const chosen = <T>(all: readonly T[], ids: readonly string[], id: (x: T) => string): readonly T[] => (ids.length ? ids.flatMap((i) => all.filter((x) => id(x) === i)) : all)
/** Those named first, and the others after them as they were. */
export const first = <T>(all: readonly T[], ids: readonly string[], id: (x: T) => string): readonly T[] => (ids.length ? [...chosen(all, ids, id), ...all.filter((x) => !ids.includes(id(x)))] : all)

/* ---- rooms */
/** The way into these leads only through another room. */
const BEHIND: Partial<Record<string, string>> = { images: 'lamps', steps: 'lamps', dancer: 'steps', bazaar: 'treasury' }
export const closedIn = (l: readonly string[], id: string): boolean => l.length > 0 && (l.includes(id) || (id in BEHIND && closedIn(l, BEHIND[id]!)))
let missing: ReadonlySet<string> = new Set(), absent: ReadonlySet<string> = new Set()
/** The rooms that are not built, as the list of the packed rooms tells. Nobody is led into one, whatever the curators set. */
export const notBuilt = (ids: Iterable<string>, bells: Iterable<string> = []) => { missing = new Set(ids); absent = new Set(bells) }
/** The bells that do not hang yet: their name boards would hang in the air. */
export const bellsAbsent = () => absent
export const closed = (id: string): boolean => missing.has(id) || (touched() && closedIn(setting('rooms', 'closed'), id))
export const anyClosed = () => missing.size > 0 || (touched() && setting('rooms', 'closed').length > 0)
export const roomsShown = () => first(ZONES, setting('rooms', 'order'), (z) => z.id).filter((z) => !closed(z.id))
/** A room's short name on the map, or nothing. */
export const shortOf = (id: ZoneId, lang: string) => setting('map', 'label', { room: id, lang })

/** Where one arrives in a room, and turned which way: as the curators want it, if one can stand there. */
export function arriveAt(id: ZoneId, obs?: Round): Pose {
  const made = arrival(id); if (!touched()) return made
  const p = setting('rooms', 'arrive', { room: id }), by = setting('rooms', 'turn', { room: id }), good = p.length === 3 && zoneAt(p[0], p[2], p[1]) === id && walkable(p[0], p[2], p[1], obs)
  return good ? [p[0], p[2], made[2] + by, made[3], groundY(p[0], p[2], p[1])] : [made[0], made[1], made[2] + by, made[3], made[4]]
}

/* ---- things to do */
export const stationsShown = (): readonly Station[] => (touched() || anyClosed() ? STATIONS.filter((s) => !closed(s.zone) && (s.kind !== 'market' || setting('bazaar', 'on'))) : STATIONS)
export const stationShown = (id: string) => (!touched() && !anyClosed()) || stationsShown().some((s) => s.id === id)

/** The great machines that stand in a room one can enter. The prompt, the click, the search, the map, the walks and the links all ask here. */
export const machinesShown = (): readonly Machine[] => MACHINES.filter((m) => !closed(m.zone) && !SLOT_BY_ID[m.id].bare)
export const thingShown = (id: string) => stationsShown().some((s) => s.id === id) || machinesShown().some((m) => m.id === id)

/* ---- the entries of the side panel, and their buttons and keys */
const WHEN: Partial<Record<string, () => boolean>> = {
  passport: () => setting('games', 'passport'),
  guide: () => setting('walks', 'on'),
  film: () => setting('walks', 'film'),
  photo: () => setting('visitors', 'photo'),
  card: () => setting('visitors', 'share'),
  link: () => setting('visitors', 'share'),
  live: () => setting('visitors', 'live'),
  book: () => setting('visitors', 'comments'),
}
export const offered = (id: string) => WHEN[id]?.() ?? true

/* ---- works */
/** Today in India, like 2027-01-31. */
export const dayNow = (now = Date.now()) => new Date(now + 5.5 * 3600e3).toISOString().slice(0, 10)
const at = (id: string) => ({ work: { type: 'sculptures', id } })
interface Work { id: string; slot: string }
/** Without those whose days are over or not yet come; the very same list when nothing is said of any. */
export function onDays<T extends Work>(pieces: readonly T[], rows: readonly Row[] = held(), day = dayNow()): readonly T[] {
  if (!rows.some((r) => r.key === 'works.from' || r.key === 'works.until')) return pieces
  return pieces.filter((p) => { const from = settingIn(rows, 'works', 'from', at(p.id)), until = settingIn(rows, 'works', 'until', at(p.id)); return (!from || day >= from) && (!until || day <= until) })
}
/** As they stand in lists. */
export function inOrder<T extends Work>(pieces: readonly T[], rows: readonly Row[] = held()): readonly T[] {
  if (!rows.some((r) => r.key === 'works.order')) return pieces
  const n = new Map(pieces.map((p) => [p.id, settingIn(rows, 'works', 'order', at(p.id))])); return [...pieces].sort((a, b) => n.get(a.id)! - n.get(b.id)!)
}
/** Those one can walk to. */
export const inOpenRooms = <T extends Work>(pieces: readonly T[]) => (anyClosed() ? pieces.filter((p) => !closed(SLOT_BY_ID[p.slot]?.zone ?? '')) : pieces)
export const pressOf = (id: string) => (touched() ? setting('works', 'press', at(id)) : 'panel')
export const relatedTo = (id: string) => setting('works', 'related', at(id))
export const saleOf = (id: string) => setting('works', 'sale', at(id))
export const spokenWork = (id: string, lang: string) => setting('works', 'spoken', { ...at(id), lang })
export const spokenRoom = (room: string, lang: string) => setting('rooms', 'spoken', { room, lang })
