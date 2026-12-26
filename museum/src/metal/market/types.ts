export const CATEGORIES = [
  { id: 'sculpture', label: 'Sculpture' },
  { id: 'vessel', label: 'Vessels' },
  { id: 'architecture', label: 'For buildings' },
  { id: 'inlay', label: 'Inlay' },
  { id: 'gift', label: 'Small gifts' },
  { id: 'commission', label: 'Made for you' },
] as const
export type Category = (typeof CATEGORIES)[number]['id']

export const AVAILABILITY = [
  { id: 'ask', label: 'Ask the workshop' },
  { id: 'available', label: 'Available' },
  { id: 'order', label: 'Made to order' },
  { id: 'sold', label: 'Sold' },
  { id: 'none', label: 'Not for sale' },
] as const
export type Availability = (typeof AVAILABILITY)[number]['id']
export const canBuy = (a: Availability) => a !== 'sold' && a !== 'none'

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'] as const
export type Currency = (typeof CURRENCIES)[number]
export interface Price { minor: number; currency: Currency }

export interface Photo { src: string; alt: string }

export interface Listing {
  id: string
  title: string
  description: string
  category: Category
  piece?: string
  photos: Photo[]
  material: string
  size: string
  confirmed: boolean
  price?: Price
  guide?: boolean
  availability: Availability
  leadTime: string
  maker?: string
}

export interface PublicListing extends Omit<Listing, 'confirmed' | 'maker'> {
  model?: { src: string; polish?: number; tint?: string }
  maker?: { id: string; name: string }
  payNow?: boolean
}

export const PURPOSES = [
  { id: 'buy', label: 'I would like to buy' },
  { id: 'commission', label: 'I would like something made' },
  { id: 'ask', label: 'I have a question' },
] as const
export type Purpose = (typeof PURPOSES)[number]['id']

export const KINDS = [
  { id: 'figure', label: 'A figure' },
  { id: 'animal', label: 'An animal' },
  { id: 'vessel', label: 'A bowl or vessel' },
  { id: 'screen', label: 'A pierced screen' },
  { id: 'panel', label: 'A panel in relief' },
  { id: 'tablet', label: 'A tablet with words' },
  { id: 'other', label: 'Something else' },
] as const
export const STONES = [
  { id: 'brass', label: 'Brass' },
  { id: 'bronze', label: 'Bronze' },
  { id: 'copper', label: 'Copper' },
  { id: 'iron', label: 'Iron' },
  { id: 'silver', label: 'Silver' },
  { id: 'bidri', label: 'Bidri' },
  { id: 'advise', label: 'Please advise me' },
] as const
export const FINISHES = [
  { id: 'tooled', label: 'Hammer marks left showing' },
  { id: 'smooth', label: 'Rubbed smooth' },
  { id: 'polished', label: 'Polished' },
  { id: 'advise', label: 'Please advise me' },
] as const
export const TALL = { min: 10, max: 300 } as const
export interface Wish {
  kind: (typeof KINDS)[number]['id']
  stone: (typeof STONES)[number]['id']
  height: number
  finish: (typeof FINISHES)[number]['id']
  inscription: string
}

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
export const tallText = (cm: number) => (cm < 100 ? `${cm} cm` : `${(cm / 100).toFixed(2).replace(/0$/, '').replace(/\.0$/, '')} m`)
export const wishText = (w: Wish) => [labelOf(KINDS, w.kind), w.stone === 'advise' ? 'metal to be advised' : `in ${labelOf(STONES, w.stone).toLowerCase()}`, `about ${tallText(w.height)} tall`, w.finish === 'advise' ? 'finish to be advised' : labelOf(FINISHES, w.finish).toLowerCase()].join(', ') + (w.inscription ? `, with the words “${w.inscription}”` : '')

export const GUIDE = 'This is a guide price, worked out by the museum from what similar work sells for. The workshop has not confirmed it, and gives the real price when it replies.'
export const PAYABLE = 'You can pay for this now, on the payment company’s own page. This museum never sees a card number. Delivery is agreed with the workshop.'
export const PROMISE = 'Nothing is paid here. Send what you are interested in, and the workshop replies with price and delivery.'
