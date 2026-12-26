import { FINISHES, KINDS, LIMITS, PURPOSES, STONES, TALL, type EnquiryInput, type Wish } from './types'

export class FieldError extends Error { constructor(readonly field: string, message: string) { super(message) } }
export const no = (field: string, message: string): never => { throw new FieldError(field, message) }
export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
export function clean(v: unknown, lines = false): string {
  if (typeof v !== 'string') return ''
  const s = v.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\p{Cc}\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/gu, (c) => (c === '\n' || c === '\t' ? c : ''))
  return (lines ? s.replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ')).trim()
}
export const pick = <T extends string>(field: string, v: unknown, list: readonly { id: T }[], message: string): T => list.find((x) => x.id === v)?.id ?? no(field, message)

export const LISTING_ID = /^[a-z0-9][a-z0-9-]{0,79}$/

const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/
export function normalizeWish(v: unknown): Wish {
  if (!isObj(v)) return no('wish', 'The commission could not be read.')
  const height = v.height, inscription = clean(v.inscription)
  if (typeof height !== 'number' || !Number.isFinite(height) || height < TALL.min || height > TALL.max) return no('wish.height', `The height must be between ${TALL.min} and ${TALL.max} centimetres.`)
  if (inscription.length > LIMITS.inscription) return no('wish.inscription', `The words may have at most ${LIMITS.inscription} characters.`)
  return { kind: pick('wish.kind', v.kind, KINDS, 'Choose a kind of piece.'), stone: pick('wish.stone', v.stone, STONES, 'Choose a metal.'), finish: pick('wish.finish', v.finish, FINISHES, 'Choose a finish.'), height: Math.round(height), inscription }
}

export function normalizeEnquiry(v: unknown): EnquiryInput {
  if (!isObj(v)) return no('', 'The enquiry could not be read.')
  const purpose = pick('purpose', v.purpose, PURPOSES, 'Say what you would like.')
  const name = clean(v.name), email = clean(v.email), phone = clean(v.phone), message = clean(v.message, true)
  if (!name) no('name', 'Please give a name to answer to.')
  if (name.length > LIMITS.name) no('name', `At most ${LIMITS.name} characters.`)
  if (!email && !phone) no('email', 'Please give an email address or a phone number, so the workshop can answer.')
  if (email && (email.length > LIMITS.email || !EMAIL.test(email))) no('email', 'This email address does not look complete.')
  if (phone && (phone.length > LIMITS.phone || !/^\+?[\d\s().-]+$/.test(phone) || phone.replace(/\D/g, '').length < 6)) no('phone', 'This phone number does not look complete. Digits, spaces and + are fine.')
  if (message.length > LIMITS.message) no('message', `At most ${LIMITS.message} characters.`)
  if (!Array.isArray(v.items ?? [])) no('items', 'The basket could not be read.')
  const items = new Map<string, number>()
  for (const i of (v.items ?? []) as unknown[]) {
    if (!isObj(i) || typeof i.id !== 'string' || !LISTING_ID.test(i.id) || !Number.isInteger(i.qty) || (i.qty as number) < 1) return no('items', 'The basket could not be read.')
    items.set(i.id, Math.min(LIMITS.qty, (items.get(i.id) ?? 0) + (i.qty as number)))
  }
  if (items.size > LIMITS.items) no('items', `At most ${LIMITS.items} different things in one enquiry.`)
  const wish = v.wish === undefined || v.wish === null ? undefined : normalizeWish(v.wish)
  if (purpose === 'buy' && !items.size) no('items', 'Your basket is empty. Add something, or choose “I have a question”.')
  if (purpose === 'commission' && !wish && !message) no('message', 'Tell the workshop what you would like made.')
  if (purpose === 'ask' && !message) no('message', 'Write your question here.')
  if (v.consent !== true) no('consent', 'Please tick this, or the workshop may not keep your details to answer you.')
  return { purpose, name, email, phone, message, items: [...items].map(([id, qty]) => ({ id, qty })), ...(wish ? { wish } : {}), consent: true }
}
