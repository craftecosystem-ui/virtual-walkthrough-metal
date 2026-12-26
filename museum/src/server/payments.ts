import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Provider } from '../metal/market/pay'
import type { Currency } from '../metal/market/types'

export interface Bill { id: string; ref: string; currency: Currency; amount: number; title: string; back: string; once: string }
export interface Page { ref: string; url: string }
export interface Found { state: 'open' | 'paid' | 'closed'; payment?: string; currency?: string; amount?: number; refunded?: number }
export interface Notice { ref?: string; payment?: string }
interface Service { ready(): boolean; test(): boolean; takes(c: Currency): boolean; open(b: Bill): Promise<Page>; look(ref: string): Promise<Found>; notice(raw: string, h: Headers): Promise<Notice | null> }

const env = (k: string) => process.env[k]?.trim() ?? '', all = (...k: string[]) => k.every((x) => env(x))
const minutes = (n: number) => Math.floor(Date.now() / 1000) + n * 60
const upper = (v: unknown) => (typeof v === 'string' ? v.toUpperCase() : undefined)
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers from outside; every field used is checked against the order
type Any = any
export class PaymentError extends Error {}
async function ask(name: string, url: string, init: RequestInit): Promise<Any> {
  let r: Response
  try { r = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(15000) }) } catch { throw new PaymentError(`${name} did not answer`) }
  const b = await r.json().catch(() => null) as Any
  if (!r.ok) throw new PaymentError(`${name} ${r.status} ${String(b?.error?.code ?? b?.error?.type ?? b?.name ?? b?.error ?? '').slice(0, 80)}`)
  return b
}
const sameHex = (want: Buffer, got: string) => { const g = Buffer.from(/^[0-9a-f]+$/i.test(got) ? got : '', 'hex'); return g.length === want.length && timingSafeEqual(g, want) }
const hmac = (secret: string, s: string) => createHmac('sha256', secret).update(s, 'utf8').digest()
const parse = (raw: string): Any => { try { return JSON.parse(raw) } catch { return null } }
const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined)

const stripeAuth = () => ({ authorization: `Bearer ${env('STRIPE_SECRET_KEY')}` })
const stripe: Service = {
  ready: () => all('STRIPE_SECRET_KEY'), test: () => !/^(sk|rk)_live_/.test(env('STRIPE_SECRET_KEY')), takes: () => true,
  async open(b) {
    const body = new URLSearchParams({ mode: 'payment', client_reference_id: b.id, success_url: b.back, cancel_url: b.back, expires_at: String(minutes(60)), 'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': b.currency.toLowerCase(), 'line_items[0][price_data][unit_amount]': String(b.amount), 'line_items[0][price_data][product_data][name]': b.title, 'payment_intent_data[description]': `${b.ref}: ${b.title}`, 'metadata[order]': b.id })
    const s = await ask('Stripe', 'https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { ...stripeAuth(), 'content-type': 'application/x-www-form-urlencoded', 'idempotency-key': b.once }, body })
    return { ref: s.id, url: s.url }
  },
  async look(ref) {
    const s = await ask('Stripe', `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(ref)}?expand[]=payment_intent.latest_charge`, { headers: stripeAuth() })
    if (s.payment_status === 'paid') return { state: 'paid', payment: text(s.payment_intent?.id), currency: upper(s.currency), amount: s.amount_total, refunded: s.payment_intent?.latest_charge?.amount_refunded ?? 0 }
    return { state: s.status === 'expired' ? 'closed' : 'open' }
  },
  async notice(raw, h) {
    const parts = (h.get('stripe-signature') ?? '').split(',').map((p) => p.trim().split('=')), t = parts.find((p) => p[0] === 't')?.[1] ?? '', secret = env('STRIPE_WEBHOOK_SECRET')
    if (!secret || !/^\d+$/.test(t) || Math.abs(Date.now() / 1000 - Number(t)) > 300) return null
    const want = hmac(secret, `${t}.${raw}`); if (!parts.some((p) => p[0] === 'v1' && sameHex(want, p[1] ?? ''))) return null
    const e = parse(raw), o = e?.data?.object
    return String(e?.type).startsWith('checkout.session.') ? { ref: text(o?.id) } : String(e?.type).startsWith('charge.') ? { payment: text(o?.payment_intent) } : {}
  },
}

const razorAuth = () => ({ authorization: `Basic ${Buffer.from(`${env('RAZORPAY_KEY_ID')}:${env('RAZORPAY_KEY_SECRET')}`).toString('base64')}` })
const razorpay: Service = {
  ready: () => all('RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'), test: () => !env('RAZORPAY_KEY_ID').startsWith('rzp_live_'), takes: (c) => c === 'INR',
  async open(b) {
    const s = await ask('Razorpay', 'https://api.razorpay.com/v1/payment_links', { method: 'POST', headers: { ...razorAuth(), 'content-type': 'application/json' }, body: JSON.stringify({ amount: b.amount, currency: b.currency, accept_partial: false, reference_id: b.once.slice(0, 40), description: `${b.ref}: ${b.title}`.slice(0, 2000), expire_by: minutes(60), reminder_enable: false, notify: { sms: false, email: false }, notes: { order: b.id }, callback_url: b.back, callback_method: 'get' }) })
    return { ref: s.id, url: s.short_url }
  },
  async look(ref) {
    const s = await ask('Razorpay', `https://api.razorpay.com/v1/payment_links/${encodeURIComponent(ref)}`, { headers: razorAuth() })
    if (s.status !== 'paid') return { state: s.status === 'cancelled' || s.status === 'expired' ? 'closed' : 'open' }
    const id = text((Array.isArray(s.payments) ? s.payments : [s.payments]).find((p: Any) => p?.payment_id)?.payment_id), p = id ? await ask('Razorpay', `https://api.razorpay.com/v1/payments/${encodeURIComponent(id)}`, { headers: razorAuth() }) : null
    return { state: 'paid', payment: id, currency: upper(s.currency), amount: s.amount_paid, refunded: p?.amount_refunded ?? 0 }
  },
  async notice(raw, h) {
    const secret = env('RAZORPAY_WEBHOOK_SECRET'); if (!secret || !sameHex(hmac(secret, raw), h.get('x-razorpay-signature') ?? '')) return null
    const p = parse(raw)?.payload; return { ref: text(p?.payment_link?.entity?.id), payment: text(p?.payment?.entity?.id) }
  },
}

const paypalHost = () => (env('PAYPAL_ENV') === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com')
let pass: { key: string; token: string; until: number } | undefined
async function paypalAuth() {
  const key = `${paypalHost()}|${env('PAYPAL_CLIENT_ID')}`
  if (!pass || pass.key !== key || pass.until < Date.now()) {
    const t = await ask('PayPal', `${paypalHost()}/v1/oauth2/token`, { method: 'POST', headers: { authorization: `Basic ${Buffer.from(`${env('PAYPAL_CLIENT_ID')}:${env('PAYPAL_CLIENT_SECRET')}`).toString('base64')}`, 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials' })
    pass = { key, token: t.access_token, until: Date.now() + (Number(t.expires_in) - 120) * 1000 }
  }
  return { authorization: `Bearer ${pass.token}`, 'content-type': 'application/json' }
}
const toMinor = (v: unknown) => { const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(v)); return m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || 0) : undefined }
const paypal: Service = {
  ready: () => all('PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET'), test: () => env('PAYPAL_ENV') !== 'live', takes: (c) => c !== 'INR',
  async open(b) {
    const s = await ask('PayPal', `${paypalHost()}/v2/checkout/orders`, { method: 'POST', headers: { ...(await paypalAuth()), 'paypal-request-id': b.once }, body: JSON.stringify({ intent: 'CAPTURE', purchase_units: [{ custom_id: b.id, description: `${b.ref}: ${b.title}`.slice(0, 127), amount: { currency_code: b.currency, value: `${Math.floor(b.amount / 100)}.${String(b.amount % 100).padStart(2, '0')}` } }], payment_source: { paypal: { experience_context: { user_action: 'PAY_NOW', shipping_preference: 'NO_SHIPPING', return_url: b.back, cancel_url: b.back } } } }) })
    return { ref: s.id, url: s.links.find((l: Any) => l.rel === 'payer-action' || l.rel === 'approve').href }
  },
  async look(ref) {
    const at = `${paypalHost()}/v2/checkout/orders/${encodeURIComponent(ref)}`
    let s = await ask('PayPal', at, { headers: await paypalAuth() })
    if (s.status === 'APPROVED') { await ask('PayPal', `${at}/capture`, { method: 'POST', headers: { ...(await paypalAuth()), 'paypal-request-id': `take-${ref}` }, body: '{}' }); s = await ask('PayPal', at, { headers: await paypalAuth() }) }
    const pay = s.purchase_units?.[0]?.payments, got = pay?.captures?.find((c: Any) => ['COMPLETED', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(c.status))
    if (got) return { state: 'paid', payment: text(got.id), currency: upper(got.amount?.currency_code), amount: toMinor(got.amount?.value), refunded: (pay.refunds ?? []).reduce((n: number, r: Any) => n + (r.status === 'COMPLETED' ? toMinor(r.amount?.value) ?? 0 : 0), 0) }
    return { state: s.status === 'VOIDED' ? 'closed' : 'open' }
  },
  async notice(raw, h) {
    const id = env('PAYPAL_WEBHOOK_ID'), e = parse(raw); if (!id || !e) return null
    const g = (k: string) => JSON.stringify(h.get(`paypal-${k}`) ?? '')
    const v = await ask('PayPal', `${paypalHost()}/v1/notifications/verify-webhook-signature`, { method: 'POST', headers: await paypalAuth(), body: `{"auth_algo":${g('auth-algo')},"cert_url":${g('cert-url')},"transmission_id":${g('transmission-id')},"transmission_sig":${g('transmission-sig')},"transmission_time":${g('transmission-time')},"webhook_id":${JSON.stringify(id)},"webhook_event":${raw}}` })
    if (v?.verification_status !== 'SUCCESS') return null
    const r = e.resource ?? {}, type = String(e.event_type)
    if (type.startsWith('CHECKOUT.ORDER.')) return { ref: text(r.id) }
    const up = text((r.links ?? []).find((l: Any) => l.rel === 'up')?.href)
    return { ref: text(r.supplementary_data?.related_ids?.order_id), payment: type.endsWith('.REFUNDED') ? up?.split('/').pop() : text(r.id) }
  },
}

export const SERVICES: Record<Provider, Service> = { razorpay, stripe, paypal }
export const providersFor = (c: Currency): Provider[] => (Object.keys(SERVICES) as Provider[]).filter((p) => SERVICES[p].ready() && SERVICES[p].takes(c))
