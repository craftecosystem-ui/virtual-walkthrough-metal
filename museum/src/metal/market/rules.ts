import type { StonePiece } from '../content/types'
import { PIECES } from '../world/collection'
import { clean, isObj, LISTING_ID, no, pick } from './form'
import { wareOf } from './wares'
import { AVAILABILITY, canBuy, CATEGORIES, CURRENCIES, LIMITS, type Availability, type Listing, type Photo, type Price } from './types'

const RESERVED = ['basket', 'commission']
const IVORY = /ivory|\btusks?\s+carv|hathi\s*dant/i
const NOT_METAL = /\b(ivory|tusk|bone|horn|antler|tortoise ?shell|coral)\b/i
export const saysIvory = (s: string) => IVORY.test(s.replace(/[_-]+/g, ' '))

export function pieceRefusal(id: string, now: Pick<StonePiece, 'held' | 'license' | 'model' | 'material' | 'title' | 'credit'> | undefined): string | null {
  if (!now) return 'That piece is not in the collection.'
  const born = PIECES.filter((p) => p.id === id || (!!now.model && p.model === now.model))
  if (now.held || born.some((p) => p.held)) return 'This piece is on hold, so it cannot be offered.'
  if (now.license !== 'Workshop' || born.some((p) => p.license !== 'Workshop')) return 'This is a museum’s work, shown under its licence. Only the workshop’s own pieces can be offered.'
  if (NOT_METAL.test(now.material) || saysIvory(`${now.title} ${now.credit}`)) return 'The bazaar offers metal only.'
  return null
}

function readPrice(v: unknown): Price | undefined {
  if (v === undefined || v === null) return undefined
  if (!isObj(v) || !CURRENCIES.includes(v.currency as never)) return no('price', `The currency must be one of ${CURRENCIES.join(', ')}.`)
  if (!Number.isSafeInteger(v.minor) || (v.minor as number) < 1 || (v.minor as number) > 1e12) return no('price', 'Write a price above zero, or leave it empty for “Price on request”.')
  return { minor: v.minor as number, currency: v.currency as Price['currency'] }
}

export function normalizeListing(v: unknown): Listing {
  if (!isObj(v)) return no('', 'A listing must be an object.')
  if (typeof v.id !== 'string' || !LISTING_ID.test(v.id) || RESERVED.includes(v.id)) return no('id', 'The address may use small letters, digits and “-”.')
  const s = (k: 'title' | 'description' | 'material' | 'size' | 'leadTime') => { const t = clean(v[k], k === 'description'); return t.length > LIMITS[k] ? no(k, `Too long: at most ${LIMITS[k]} characters.`) : t }
  const photos = v.photos ?? []
  if (!Array.isArray(photos) || photos.length > LIMITS.photos) return no('photos', `At most ${LIMITS.photos} photographs.`)
  const l: Listing = {
    id: v.id, title: s('title') || no('title', 'Give it a title.'), description: s('description'),
    category: pick('category', v.category, CATEGORIES, 'Choose what kind of thing it is.'),
    photos: photos.map((p, i): Photo => { const src = isObj(p) ? clean(p.src) : '', alt = isObj(p) ? clean(p.alt) : ''; return /^(\/media\/|https:\/\/)[^\s"'<>]+$/.test(src) && !src.includes('..') ? { src, alt: alt.slice(0, LIMITS.alt) } : no(`photos[${i}]`, 'Choose photographs from the media library.') }),
    material: s('material'), size: s('size'), confirmed: v.confirmed === true, availability: pick('availability', v.availability, AVAILABILITY, 'Say whether it can be bought.'), leadTime: s('leadTime'),
  }
  const price = readPrice(v.price), piece = clean(v.piece), maker = clean(v.maker)
  if (price) l.price = price
  if (price && v.guide === true) l.guide = true
  if (piece) l.piece = piece
  if (maker) l.maker = maker
  if (NOT_METAL.test(l.material)) no('material', `“${l.material}” is not metal, so it cannot be offered here.`)
  for (const k of ['title', 'description', 'size', 'leadTime'] as const) if (saysIvory(l[k])) no(k, 'Nothing described as ivory can be offered here. If you mean the colour, say “pale” or “cream”.')
  l.photos.forEach((p, i) => { if (saysIvory(`${p.src} ${p.alt}`)) no(`photos[${i}]`, 'Nothing named ivory can be offered here.') })
  return l
}

export function problems(l: Listing): { field: string; message: string }[] {
  const out: { field: string; message: string }[] = [], add = (field: string, message: string) => out.push({ field, message })
  if (!l.description) add('description', 'Describe it.')
  if (!l.piece && !l.photos.length && !wareOf(l.id) && l.category !== 'commission') add('photos', 'Add a photograph, or choose a piece from the collection.')
  l.photos.forEach((p, i) => { if (!p.alt) add(`photos[${i}]`, `Say what photograph ${i + 1} shows, for people who cannot see it.`) })
  if ((l.material || l.size) && !l.confirmed) add('confirmed', 'The material and size must be confirmed by the workshop, or left empty.')
  return out
}

/** Why a visitor cannot ask to buy it, as the key of what is said. */
export const buyRefusal = (a: Availability) => (canBuy(a) ? null : a === 'sold' ? ('form.no.sold' as const) : ('form.no.sale' as const))
