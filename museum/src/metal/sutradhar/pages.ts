/** What the curators set, for the pages the server writes. All from rows of one's own: the server is one for every visitor, so nothing is held here. */
import { SITE } from '../../site'
import { offerOf } from '../market/offer'
import { SLOT_BY_ID, ZONES } from '../world/plan'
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
  tallest: settingIn(rows, 'bazaar', 'tallest', here()), promise: settingIn(rows, 'bazaar', 'delivery', here()), asks: bazaarAsks(rows),
})

/** The partners' marks; nothing: the museum's own. */
export const marksFor = (rows: readonly Row[]) => ({ one: settingIn(rows, 'look', 'logo', here()), two: settingIn(rows, 'look', 'logoSecond', here()) })

const PARTS = ['kicker', 'text', 'go', 'facts'] as const
export function homeFor(rows: readonly Row[], lang: string, today = dayNow()) {
  const at = here({ lang }), text = settingIn(rows, 'home', 'news', at), from = settingIn(rows, 'home', 'newsFrom', at), until = settingIn(rows, 'home', 'newsUntil', at)
  return {
    news: text && (!from || today >= from) && (!until || today <= until) ? { text, link: settingIn(rows, 'home', 'newsLink', at) } : null,
    picture: settingIn(rows, 'home', 'picture', at), parts: chosen(PARTS, settingIn(rows, 'home', 'sections', at), (s) => s), walk: settingIn(rows, 'walks', 'on', at),
  }
}
