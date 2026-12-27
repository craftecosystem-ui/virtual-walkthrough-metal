/** The Bazaar: what a listing and an enquiry are. Shared by the panel, the pages, the studio and the server; no imports with side effects. */
import { market } from './said/en'

/** The labels here are the English ones, for the studio; a visitor reads the same through `key`. */
const named = <G extends string, T extends string>(group: G, ids: readonly T[]) => ids.map((id) => { const key = `market.${group}.${id}` as const; return { id, key, label: (market as Record<string, string>)[key] } })

export const CATEGORIES = named('category', ['sculpture', 'vessel', 'architecture', 'inlay', 'gift', 'commission'])
export type Category = (typeof CATEGORIES)[number]['id']

/** 'ask' is the honest default: nobody has told the museum yet whether the piece can be bought. */
export const AVAILABILITY = named('state', ['ask', 'available', 'order', 'sold', 'none'])
export type Availability = (typeof AVAILABILITY)[number]['id']
/** Sold and not for sale: a visitor can ask about these, not ask to buy them. */
export const canBuy = (a: Availability) => a !== 'sold' && a !== 'none'

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'] as const
export type Currency = (typeof CURRENCIES)[number]
/** An integer in the currency's smallest unit (paise, cents), so no rounding ever happens. */
export interface Price { minor: number; currency: Currency }

export interface Photo { src: string; alt: string }

/** What a curator writes. Order, draft or published, and archived belong to the row, not to this. */
export interface Listing {
  id: string
  title: string
  description: string
  category: Category
  /** A piece of the workshop's own collection: gives the 3D model and "See it in the museum". */
  piece?: string
  photos: Photo[]
  /** Material and size are shown to visitors only once `confirmed`. */
  material: string
  size: string
  confirmed: boolean
  /** Absent = "Price on request". */
  price?: Price
  /** The price is only a guide: shown as "About ₹18,000", and never charged. */
  guide?: boolean
  availability: Availability
  leadTime: string
  /** An existing maker profile. */
  maker?: string
}

/** What a visitor gets: only published, only allowed, nothing unconfirmed. */
export interface PublicListing extends Omit<Listing, 'confirmed' | 'maker'> {
  /** The piece's model and how it is lit, when it is on show in the museum now. */
  model?: { src: string; polish?: number; tint?: string }
  maker?: { id: string; name: string }
  /** A firm price, for sale now, and a way to pay it is set up. */
  payNow?: boolean
}

export const PURPOSES = named('purpose', ['buy', 'commission', 'ask'])
export type Purpose = (typeof PURPOSES)[number]['id']

export const KINDS = named('kind', ['figure', 'animal', 'vessel', 'screen', 'panel', 'tablet', 'other'])
export const STONES = named('stone', ['brass', 'bronze', 'copper', 'iron', 'silver', 'bidri', 'advise'])
export const FINISHES = named('finish', ['tooled', 'smooth', 'polished', 'advise'])
/** Height of a commission in centimetres. */
export const TALL = { min: 10, max: 300 } as const
/** A visitor's wish. Nothing in it is a promise that the workshop has that metal or can make that size. */
export interface Wish {
  kind: (typeof KINDS)[number]['id']
  stone: (typeof STONES)[number]['id']
  height: number
  finish: (typeof FINISHES)[number]['id']
  inscription: string
}

/** What the visitor's browser sends. It never sends a price or a title: the server looks those up. */
export interface EnquiryInput {
  purpose: Purpose
  name: string
  email: string
  phone: string
  message: string
  items: { id: string; qty: number }[]
  wish?: Wish
  consent: boolean
}
export const ENQUIRY_STATES = ['new', 'answered', 'closed'] as const
export type EnquiryState = (typeof ENQUIRY_STATES)[number]
/** An enquiry as the studio sees it. Titles and prices are as they were on the day. */
export interface Enquiry extends Omit<EnquiryInput, 'items' | 'consent'> {
  id: string
  ref: string
  items: { id: string; title: string; qty: number; price?: Price; guide?: boolean }[]
  state: EnquiryState
  note: string
  createdAt: string
  updatedAt: string
  updatedBy: string | null
}

export const LIMITS = { title: 120, description: 2000, material: 120, size: 120, leadTime: 120, photos: 8, alt: 200, name: 80, email: 200, phone: 30, message: 2000, inscription: 120, items: 20, qty: 99, note: 2000 } as const

export const labelOf = (list: readonly { id: string; label: string }[], id: string) => list.find((x) => x.id === id)?.label ?? id
export const minorDigits = (c: Currency) => new Intl.NumberFormat('en', { style: 'currency', currency: c }).resolvedOptions().maximumFractionDigits ?? 2
export function priceText(p?: Price, guide?: boolean): string {
  if (!p) return 'Price on request'
  if (guide) return `About ${priceText(p)}`
  const d = minorDigits(p.currency), v = p.minor / 10 ** d
  return new Intl.NumberFormat(p.currency === 'INR' ? 'en-IN' : 'en-GB', { style: 'currency', currency: p.currency, minimumFractionDigits: Number.isInteger(v) ? 0 : d }).format(v)
}
/** For the studio. Visitors read words.ts. */
export const tallText = (cm: number) => (cm < 100 ? `${cm} cm` : `${(cm / 100).toFixed(2).replace(/0$/, '').replace(/\.0$/, '')} m`)
export const wishText = (w: Wish) => [labelOf(KINDS, w.kind), w.stone === 'advise' ? 'metal to be advised' : `in ${labelOf(STONES, w.stone).toLowerCase()}`, `about ${tallText(w.height)} tall`, w.finish === 'advise' ? 'finish to be advised' : labelOf(FINISHES, w.finish).toLowerCase()].join(', ') + (w.inscription ? `, with the words “${w.inscription}”` : '')

export const GUIDE = market['market.guide'], PAYABLE = market['market.payable'], PROMISE = market['market.promise']
