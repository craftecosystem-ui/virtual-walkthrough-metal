/** The rules for what a visitor sends. Apart from rules.ts so that the bazaar's pages do not download the whole collection. */
import { inEnglish, type MarketKey, type Vars } from './words'
import { FINISHES, KINDS, LIMITS, PURPOSES, STONES, TALL, type EnquiryInput, type Wish } from './types'

/** A value refused, with the field it belongs to. What a visitor reads also has its key, so that it can be said in their language. */
export class FieldError extends Error { constructor(readonly field: string, message: string, readonly key?: MarketKey, readonly vars?: Vars) { super(message) } }
export const no = (field: string, message: string): never => { throw new FieldError(field, message) }
/** The same, said to a visitor. */
export const wrong = (field: string, key: MarketKey, vars?: Vars): never => { throw new FieldError(field, inEnglish(key, vars), key, vars) }
export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
/** Printable text only: control, zero-width and direction-changing characters are dropped. Line breaks stay when `lines`. */
export function clean(v: unknown, lines = false): string {
  if (typeof v !== 'string') return ''
  const s = v.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\p{Cc}\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/gu, (c) => (c === '\n' || c === '\t' ? c : ''))
  return (lines ? s.replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ')).trim()
}
export const pick = <T extends string>(field: string, v: unknown, list: readonly { id: T }[], message: string): T => list.find((x) => x.id === v)?.id ?? no(field, message)

const among = <T extends string>(v: unknown, list: readonly { id: T }[]): T | undefined => list.find((x) => x.id === v)?.id

export const LISTING_ID = /^[a-z0-9][a-z0-9-]{0,79}$/

const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/
export function normalizeWish(v: unknown): Wish {
  if (!isObj(v)) return wrong('wish', 'form.no.wish')
  const height = v.height, inscription = clean(v.inscription)
  if (typeof height !== 'number' || !Number.isFinite(height) || height < TALL.min || height > TALL.max) return wrong('wish.height', 'form.no.height', { min: TALL.min, max: TALL.max })
  if (inscription.length > LIMITS.inscription) return wrong('wish.inscription', 'form.no.words', { n: LIMITS.inscription })
  return { kind: among(v.kind, KINDS) ?? wrong('wish.kind', 'form.no.kind'), stone: among(v.stone, STONES) ?? wrong('wish.stone', 'form.no.stone'), finish: among(v.finish, FINISHES) ?? wrong('wish.finish', 'form.no.finish'), height: Math.round(height), inscription }
}

/** The enquiry as stored. Throws a FieldError whose message is written for the visitor. */
export function normalizeEnquiry(v: unknown): EnquiryInput {
  if (!isObj(v)) return wrong('', 'form.no.enquiry')
  const purpose = among(v.purpose, PURPOSES) ?? wrong('purpose', 'form.no.purpose')
  const name = clean(v.name), email = clean(v.email), phone = clean(v.phone), message = clean(v.message, true)
  if (!name) wrong('name', 'form.no.name')
  if (name.length > LIMITS.name) wrong('name', 'form.no.long', { n: LIMITS.name })
  if (!email && !phone) wrong('email', 'form.no.contact')
  if (email && (email.length > LIMITS.email || !EMAIL.test(email))) wrong('email', 'form.no.email')
  if (phone && (phone.length > LIMITS.phone || !/^\+?[\d\s().-]+$/.test(phone) || phone.replace(/\D/g, '').length < 6)) wrong('phone', 'form.no.phone')
  if (message.length > LIMITS.message) wrong('message', 'form.no.long', { n: LIMITS.message })
  if (!Array.isArray(v.items ?? [])) wrong('items', 'form.no.basket')
  const items = new Map<string, number>()
  for (const i of (v.items ?? []) as unknown[]) {
    if (!isObj(i) || typeof i.id !== 'string' || !LISTING_ID.test(i.id) || !Number.isInteger(i.qty) || (i.qty as number) < 1) return wrong('items', 'form.no.basket')
    items.set(i.id, Math.min(LIMITS.qty, (items.get(i.id) ?? 0) + (i.qty as number)))
  }
  if (items.size > LIMITS.items) wrong('items', 'form.no.many', { n: LIMITS.items })
  const wish = v.wish === undefined || v.wish === null ? undefined : normalizeWish(v.wish)
  if (purpose === 'buy' && !items.size) wrong('items', 'form.no.items')
  if (purpose === 'commission' && !wish && !message) wrong('message', 'form.no.made')
  if (purpose === 'ask' && !message) wrong('message', 'form.no.question')
  if (v.consent !== true) wrong('consent', 'form.no.consent')
  return { purpose, name, email, phone, message, items: [...items].map(([id, qty]) => ({ id, qty })), ...(wish ? { wish } : {}), consent: true }
}
