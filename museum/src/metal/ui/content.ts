import type { Piece } from '../world/collection'
import { SLOT_BY_ID } from '../world/plan'
import { figured, ENGLISH, tongue, type Lang, type Tongue } from '../i18n/core'
import { inOpenRooms, inOrder } from '../sutradhar/shown'

const EN = tongue('en', ENGLISH)

export const onView = (list: Piece[]): Piece[] => inOrder(inOpenRooms(list.filter((p) => !p.held && SLOT_BY_ID[p.slot] && !SLOT_BY_ID[p.slot].bare))) as Piece[]
export const sourceLink = (p: Piece) => (p.source && (!/sketchfab\.com\/3d-models\//.test(p.source) || /[0-9a-f]{32}/.test(p.source)) ? p.source : null)
export const licenceUrl = (l: Piece['license']) => (l === 'CC0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : l === 'CC BY 4.0' ? 'https://creativecommons.org/licenses/by/4.0/' : l === 'Public domain' ? 'https://creativecommons.org/publicdomain/mark/1.0/' : null)
const NAMES: Partial<Record<NonNullable<Piece['license']>, string[]>> = { CC0: ['CC0 1.0', 'CC0'], 'CC BY 4.0': ['CC BY 4.0'], 'Public domain': ['Public domain'], 'Shown by permission of the owner': ['Shown by permission of the owner'] }
/** The credit is shown as it was written. Where it names its licence, that name carries the link; where it does not, the licence is added after it. */
export function creditParts(p: Pick<Piece, 'credit' | 'license'>): [before: string, licence: string, after: string] {
  if (!p.license || p.license === 'Workshop') return [p.credit, '', '']
  for (const n of NAMES[p.license] ?? []) { const i = p.credit.indexOf(n); if (i >= 0) return [p.credit.slice(0, i), n, p.credit.slice(i + n.length)] }
  return [`${p.credit.replace(/\.$/, '')}, `, p.license, '.']
}
export const creditLine = (p: Pick<Piece, 'credit' | 'license'>) => creditParts(p).join('')
export const metres = (m: number, l: Lang = 'en') => (m < 1 ? Math.round(m * 100) : m).toLocaleString(figured(l), { style: 'unit', unit: m < 1 ? 'centimeter' : 'meter', maximumFractionDigits: 2 })
export function scaleNote(p: Piece, w: Tongue = EN): string {
  if (!p.real) return w.t('work.size.unknown', { shown: metres(p.height, w.lang) })
  const k = p.height / p.real
  return k > 0.97 && k < 1.03 ? w.t('work.size.real', { real: metres(p.real, w.lang) }) : w.t('work.size.scaled', { real: metres(p.real, w.lang), k: k >= 10 ? Math.round(k) : Number(k.toFixed(1)) })
}
