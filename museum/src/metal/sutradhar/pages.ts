/** What the curators set, for the pages the server writes. All from rows of one's own: the server is one for every visitor, so nothing is held here. */
import type { FeatureId } from '../../../app/landing/words'
import { SITE } from '../../site'
import { offerOf } from '../market/offer'
import { SLOT_BY_ID, ZONES } from '../world/plan'
import { focusRows } from './focus'
import { settingIn } from './lines'
import type { At, Row } from './reach'
import { chosen, closedIn, dayNow, first, inOrder, onDays } from './shown'

const here = (more: At = {}): At => ({ exhibition: SITE.defaultExhibitionId, ...more })
export const isShut = (rows: readonly Row[], id: string) => closedIn(settingIn(rows, 'rooms', 'closed', here()), id)
/** The rooms one can go to, in the curators' order. */
export const roomsFor = (rows: readonly Row[]) => first(ZONES, settingIn(rows, 'rooms', 'order', here()), (z) => z.id).filter((z) => !isShut(rows, z.id))
/** What there is to do in the rooms one can go to. */
export const stationsFor = <T extends { kind: string; zone: string }>(all: readonly T[], rows: readonly Row[]): readonly T[] => (rows.length ? all.filter((s) => !isShut(rows, s.zone) && (s.kind !== 'market' || bazaarOpen(rows))) : all)
export const bazaarOpen = (rows: readonly Row[]) => settingIn(rows, 'bazaar', 'on', here())
/** Whether the bazaar takes questions and orders, and not only looks. */
export const bazaarAsks = (rows: readonly Row[]) => bazaarOpen(rows) && settingIn(rows, 'visitors', 'enquiries', here())
/** The works there are to see: on their days, in rooms that are open, in the curators' order. */
export const worksFor = <T extends { id: string; slot: string }>(pieces: readonly T[], rows: readonly Row[]): T[] => (rows.length ? [...inOrder(onDays(pieces, rows).filter((p) => !isShut(rows, SLOT_BY_ID[p.slot]?.zone ?? '')), rows)] : (pieces as T[]))
/** What the bazaar's pages offer to choose from. */
export const offerFor = (rows: readonly Row[]) => offerOf({
  categories: settingIn(rows, 'bazaar', 'categories', here()), orders: settingIn(rows, 'bazaar', 'orders', here()), stones: settingIn(rows, 'bazaar', 'stones', here()), finishes: settingIn(rows, 'bazaar', 'finishes', here()),
  tallest: settingIn(rows, 'bazaar', 'tallest', here()), promise: settingIn(rows, 'bazaar', 'delivery', here()), asks: bazaarAsks(rows), focus: focusRows(rows),
})

/** The partners' marks; nothing: the museum's own. */
export const marksFor = (rows: readonly Row[]) => ({ one: settingIn(rows, 'look', 'logo', here()), two: settingIn(rows, 'look', 'logoSecond', here()) })

/** What stands over the first picture. The name of the museum and the way in are always there. */
const PARTS = ['kicker', 'text', 'go', 'facts'] as const
const SECTIONS = ['about', 'spaces', 'experience', 'visit', 'access', 'partners', 'closing'] as const
export type Section = (typeof SECTIONS)[number]
export const NUMBERED: readonly Section[] = ['about', 'spaces', 'experience', 'visit', 'access']
/** A card for something that is not offered would lead nowhere. */
const NEEDS: Partial<Record<FeatureId, (rows: readonly Row[]) => boolean>> = {
  film: (r) => settingIn(r, 'walks', 'film', here()), guide: (r) => settingIn(r, 'walks', 'on', here()), aloft: (r) => settingIn(r, 'walks', 'aloft', here()), passport: (r) => settingIn(r, 'games', 'passport', here()), trail: (r) => settingIn(r, 'games', 'trail', here()),
  echo: (r) => settingIn(r, 'sound', 'echo', here()), views: (r) => settingIn(r, 'visitors', 'photo', here()), photo: (r) => settingIn(r, 'visitors', 'photo', here()),
}
/** One row of cards of the home page after another; those the curators named stand together in one, in their order. */
function groups<T>(made: readonly (readonly T[])[], ids: readonly string[], id: (x: T) => string, there: (x: T) => boolean = () => true): { key: number | null; of: readonly T[] }[] {
  const all = ids.length ? [{ key: null, of: chosen(made.flat(), ids, id) }] : made.map((of, key) => ({ key, of }))
  return all.map((g) => ({ ...g, of: g.of.filter(there) })).filter((g) => g.of.length)
}
/** `rooms` and `features`: those there are in this version (app/landing/rooms.ts). */
export function homeFor<R extends { room: string }, F extends { id: FeatureId }>(rows: readonly Row[], lang: string, rooms: readonly (readonly R[])[], features: readonly (readonly F[])[], today = dayNow()) {
  const at = here({ lang }), text = settingIn(rows, 'home', 'news', at), from = settingIn(rows, 'home', 'newsFrom', at), until = settingIn(rows, 'home', 'newsUntil', at)
  const sections = chosen(SECTIONS, settingIn(rows, 'home', 'page', at), (s) => s), picture = settingIn(rows, 'home', 'picture', at)
  return {
    news: text && (!from || today >= from) && (!until || today <= until) ? { text, link: settingIn(rows, 'home', 'newsLink', at) } : null,
    picture, film: !picture && settingIn(rows, 'home', 'film', at), parts: chosen(PARTS, settingIn(rows, 'home', 'sections', at), (s) => s),
    sections, number: (s: Section) => sections.filter((x) => NUMBERED.includes(x)).indexOf(s) + 1,
    rooms: groups(rooms, settingIn(rows, 'home', 'cards', at), (r) => r.room),
    features: groups(features, settingIn(rows, 'home', 'features', at), (f) => f.id, (f) => NEEDS[f.id]?.(rows) ?? true),
    /** A picture put in the place of one of the museum's own. */
    own: (id: string) => settingIn(rows, 'front', `picture.${id}`, at),
    watch: settingIn(rows, 'walks', 'film', at), walk: settingIn(rows, 'walks', 'on', at), bazaar: bazaarOpen(rows),
  }
}
/** The texts of the home page that are the curators' own, by their paths in app/landing/words.ts. */
export function frontWords(rows: readonly Row[], lang: string): Record<string, string> {
  const keys = new Set(rows.flatMap((r) => (r.key.startsWith('front.') && !r.key.startsWith('front.picture.') ? [r.key.slice(6)] : [])))
  return Object.fromEntries([...keys].flatMap((key) => { const v = settingIn(rows, 'front', key, here({ lang })); return v ? [[key, v]] : [] }))
}
