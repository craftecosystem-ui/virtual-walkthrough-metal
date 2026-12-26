import { useSyncExternalStore } from 'react'
import { LISTING_ID, normalizeWish } from './form'
import type { Next } from './checkout'
import { LIMITS, type EnquiryInput, type PublicListing, type Wish } from './types'

export interface Basket { items: { id: string; qty: number }[]; wish: Wish | null }
const KEY = 'metal.basket.v1', EMPTY: Basket = { items: [], wish: null }
let basket = EMPTY, read = false
const subs = new Set<() => void>()
function parse(s: string | null): Basket {
  try {
    const v = JSON.parse(s ?? '{}') as { items?: unknown; wish?: unknown }, items = (Array.isArray(v.items) ? (v.items as { id?: unknown; qty?: unknown }[]) : []).flatMap((i) => (i && typeof i.id === 'string' && LISTING_ID.test(i.id) && Number.isInteger(i.qty) ? [{ id: i.id, qty: Math.max(1, Math.min(LIMITS.qty, i.qty as number)) }] : []))
    let wish: Wish | null = null
    try { if (v.wish) wish = normalizeWish(v.wish) } catch { }
    return { items: items.slice(0, LIMITS.items), wish }
  } catch { return EMPTY }
}
function load() {
  if (read || typeof window === 'undefined') return
  read = true
  try { basket = parse(localStorage.getItem(KEY)) } catch { }
  window.addEventListener('storage', (e) => { if (e.key === KEY) { basket = parse(e.newValue); subs.forEach((f) => f()) } })
}
export const getBasket = () => { load(); return basket }
function put(b: Basket) { basket = b; try { localStorage.setItem(KEY, JSON.stringify(b)) } catch { } subs.forEach((f) => f()) }
export const useBasket = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, getBasket, () => EMPTY)
export function add(id: string): boolean {
  const b = getBasket(); if (b.items.some((i) => i.id === id)) return true
  if (b.items.length >= LIMITS.items) return false
  put({ ...b, items: [...b.items, { id, qty: 1 }] }); return true
}
export const setQty = (id: string, qty: number) => put({ ...getBasket(), items: getBasket().items.map((i) => (i.id === id ? { id, qty: Math.max(1, Math.min(LIMITS.qty, qty)) } : i)) })
export const drop = (ids: string[]) => put({ ...getBasket(), items: getBasket().items.filter((i) => !ids.includes(i.id)) })
export const setWish = (wish: Wish | null) => put({ ...getBasket(), wish })
export const emptyBasket = () => put(EMPTY)

export const BLANK = { name: '', email: '', phone: '', message: '', consent: false }
let typed = BLANK
export const getTyped = () => typed
export const setTyped = (t: typeof BLANK) => { typed = t }

export class SendError extends Error { constructor(message: string, readonly field = '', readonly gone: string[] = []) { super(message) } }
export async function fetchListings(): Promise<PublicListing[]> {
  const r = await fetch('/api/market'); if (!r.ok) throw new Error('market')
  return ((await r.json()) as { listings: PublicListing[] }).listings
}
export async function send(e: EnquiryInput & { website: string }): Promise<{ ref: string; next: Next }> {
  let r: Response
  try { r = await fetch('/api/market/enquiries', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(e) }) } catch { throw new SendError('The museum could not be reached, so nothing was sent. Check the connection and try again.') }
  const b = (await r.json().catch(() => null)) as { ref?: string; next?: Next; error?: string; field?: string; gone?: string[] } | null
  if (!r.ok || !b?.ref || !b.next) throw new SendError(b?.error ?? 'Something went wrong and nothing was sent. Please try again.', b?.field, b?.gone)
  return { ref: b.ref, next: b.next }
}
