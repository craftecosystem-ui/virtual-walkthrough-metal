import 'server-only'
import { randomBytes, randomUUID } from 'node:crypto'
import { clean, LISTING_ID } from '../../metal/market/form'
import { LINES, PROVIDERS, total, type Line, type OrderState, type Provider, type PublicOrder, type StudioOrder } from '../../metal/market/pay'
import { CURRENCIES, type Currency, type Listing } from '../../metal/market/types'
import { audit } from '../audit'
import { type Db, nowIso, parseJson, type Queryable } from '../db'
import { route } from '../http'
import { PaymentError, providersFor, SERVICES } from '../payments'
import { siteId } from '../site'
import { bazaarOpen } from '../../metal/sutradhar/pages'
import { pageValues } from '../sutradhar'
import { createRateLimiter, fail, isRecord } from '../util'

interface Row { id: string; ref: string; token: string; enquiry_id: string | null; state: OrderState; look: string; currency: Currency; amount: number; lines: unknown; created_at: string; updated_at: string; paid_at: string | null }
interface Attempt { provider: Provider; provider_ref: string; order_id: string; test: number; state: 'open' | 'paid' | 'closed'; payment_id: string | null; currency: string; amount: number; refunded: number; url: string; created_at: string }
const lock = (db: Db) => (db.dialect === 'postgres' ? ' FOR UPDATE' : '')
const attemptsOf = (q: Queryable, id: string) => q.query<Attempt>('SELECT * FROM market_attempts WHERE site = $1 AND order_id = $2 ORDER BY created_at', [siteId(), id])

export async function createOrder(q: Queryable, o: { ref: string; enquiry?: string; currency: Currency; lines: Line[]; by?: string }): Promise<{ id: string; token: string }> {
  const id = randomUUID(), token = randomBytes(24).toString('base64url'), at = nowIso()
  await q.run('INSERT INTO market_orders (id, site, ref, token, enquiry_id, currency, amount, lines, created_at, updated_at, updated_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9, $10)', [id, siteId(), o.ref, token, o.enquiry ?? null, o.currency, total(o.lines), JSON.stringify(o.lines), at, o.by ?? null])
  return { id, token }
}

export async function settle(db: Db, a: Attempt): Promise<void> {
  if (!SERVICES[a.provider].ready()) return
  const f = await SERVICES[a.provider].look(a.provider_ref)
  if (f.state === a.state && Number(f.refunded ?? 0) <= Number(a.refunded)) return
  await db.tx(async (q) => {
    const o = await q.one<Row>(`SELECT * FROM market_orders WHERE site = $1 AND id = $2${lock(db)}`, [siteId(), a.order_id]), key = [siteId(), a.provider, a.provider_ref], at = nowIso()
    const now = await q.one<Attempt>('SELECT * FROM market_attempts WHERE site = $1 AND provider = $2 AND provider_ref = $3', key)
    if (!o || !now) return
    if (f.state !== 'paid') { if (now.state === 'open' && f.state === 'closed') await q.run("UPDATE market_attempts SET state = 'closed', updated_at = $4 WHERE site = $1 AND provider = $2 AND provider_ref = $3", [...key, at]); return }
    const back = Math.max(Number(now.refunded), f.refunded ?? 0), first = now.state !== 'paid', right = f.currency === now.currency && f.amount === Number(now.amount)
    if (!first && back === Number(now.refunded)) return
    await q.run("UPDATE market_attempts SET state = 'paid', payment_id = $4, refunded = $5, updated_at = $6 WHERE site = $1 AND provider = $2 AND provider_ref = $3", [...key, f.payment ?? now.payment_id, back, at])
    let state = o.state, look = o.look; const note = (s: string) => { look = [look, s].filter(Boolean).join(' ') }
    if (first && !right) note(`${a.provider} reports ${f.amount} ${f.currency} (smallest unit), which is not the sum asked for.`)
    else if (first && o.state === 'open') { state = 'paid'; if (!Number(a.test)) await sell(q, parseJson<Line[]>(o.lines), at) }
    else if (first) note(o.state === 'cancelled' ? 'Paid after it was cancelled: give the money back, or honour it.' : 'Paid a second time: give one payment back.')
    const kept = (await attemptsOf(q, o.id)).filter((x) => x.state === 'paid').reduce((n, x) => n + Number(x.amount) - Number(x.refunded), 0)
    if (kept <= 0 && state === 'paid') state = 'refunded'
    await q.run('UPDATE market_orders SET state = $3, look = $4, paid_at = COALESCE(paid_at, $5), updated_at = $6 WHERE site = $1 AND id = $2', [siteId(), o.id, state, look, first ? at : o.paid_at, at])
    await audit(q, null, { action: first ? 'market.paid' : 'market.refunded', targetKind: 'order', targetId: o.id, summary: `${first ? 'Payment received' : 'Money returned'} for ${o.ref} through ${a.provider}${Number(a.test) ? ' (test)' : ''}` })
  })
}
async function sell(q: Queryable, lines: Line[], at: string) {
  for (const { id } of lines) {
    const r = id ? await q.one<{ draft: unknown; live: unknown }>('SELECT draft, live FROM market_listings WHERE site = $1 AND id = $2', [siteId(), id]) : undefined; if (!r) continue
    const sold = (v: unknown) => { if (v == null) return null; const l = parseJson<Listing>(v); return JSON.stringify(l.availability === 'available' ? { ...l, availability: 'sold' } : l) }
    if (r.live != null && parseJson<Listing>(r.live).availability === 'available') await q.run('UPDATE market_listings SET draft = $3, live = $4, updated_at = $5 WHERE site = $1 AND id = $2', [siteId(), id!, sold(r.draft), sold(r.live), at])
  }
}
async function refresh(db: Db, id: string, also = false) {
  await Promise.all((await attemptsOf(db, id)).filter((a) => a.state === 'open' || (also && a.state === 'paid')).map((a) => settle(db, a).catch((e) => console.error('[museum] payment not checked:', (e as Error).message))))
}

const toPublic = (o: Row): PublicOrder => {
  const providers = o.state === 'open' ? providersFor(o.currency) : []
  return { ref: o.ref, state: o.state, currency: o.currency, amount: Number(o.amount), lines: parseJson<Line[]>(o.lines), providers, test: providers.some((p) => SERVICES[p].test()), paidAt: o.paid_at }
}
const byToken = (db: Db, token: string) => (/^[A-Za-z0-9_-]{32}$/.test(token) ? db.one<Row>('SELECT * FROM market_orders WHERE site = $1 AND token = $2', [siteId(), token]) : Promise.resolve(undefined))
const GONE = 'This payment link does not exist. Please check that the whole address was copied.'
export async function orderFor(db: Db, token: string): Promise<PublicOrder | null> { const o = await byToken(db, token); if (!o) return null; await refresh(db, o.id); const now = toPublic((await byToken(db, token))!); /* a closed bazaar shows an order, and takes no money */ return bazaarOpen(await pageValues()) ? now : { ...now, providers: [] } }

const looks = createRateLimiter(60, 10 * 60_000), pays = createRateLimiter(12, 10 * 60_000)
export const getOrder = route<{ token: string }>(async (c) => {
  if (!looks(c.ip)) return fail(429, 'Please wait a few minutes.')
  return (await orderFor(c.db, c.params.token)) ?? fail(404, GONE)
})

export const payOrder = route<{ token: string }>(async (c) => {
  if (!pays(c.ip)) return fail(429, 'That was a lot of tries. Please wait a few minutes.')
  const b = await c.json({ maxBytes: 1024 }), provider = isRecord(b) ? PROVIDERS.find((p) => p.id === b.provider)?.id : undefined
  if (!(await byToken(c.db, c.params.token))) return fail(404, GONE)
  await orderFor(c.db, c.params.token); const o = (await byToken(c.db, c.params.token))!
  if (o.state !== 'open') return fail(409, o.state === 'paid' ? 'This has been paid already. Thank you.' : 'This can no longer be paid. Please write to the workshop.')
  if (!provider || !providersFor(o.currency).includes(provider)) return fail(400, 'Choose one of the ways to pay.', 'provider')
  if (!bazaarOpen(await pageValues())) return fail(403, 'The bazaar is closed at the moment.')
  const lines = parseJson<Line[]>(o.lines)
  for (const l of lines) { const r = l.id ? await c.db.one<{ live: unknown }>('SELECT live FROM market_listings WHERE site = $1 AND id = $2', [siteId(), l.id]) : undefined; if (r?.live != null && parseJson<Listing>(r.live).availability === 'sold') return fail(409, `“${l.title}” has been sold meanwhile, so it cannot be paid for. Please write to the workshop.`) }
  const old = (await attemptsOf(c.db, o.id)).reverse().find((a) => a.provider === provider && a.state === 'open' && Date.now() - Date.parse(a.created_at) < 40 * 60_000)
  if (old) return { url: old.url }
  const s = SERVICES[provider], amount = Number(o.amount), site = process.env.NEXT_PUBLIC_SITE_URL || c.url.origin
  try {
    const p = await s.open({ id: o.id, ref: o.ref, currency: o.currency, amount, title: lines.map((l) => `${l.qty > 1 ? `${l.qty} × ` : ''}${l.title}`).join(', ').slice(0, 200), back: `${site.replace(/\/$/, '')}/bazaar/pay/${o.token}?back=1`, once: randomUUID() })
    if (!p.ref || !/^https:\/\//.test(p.url)) throw new PaymentError(`${provider} sent no page`)
    await c.db.run('INSERT INTO market_attempts (site, provider, provider_ref, order_id, test, currency, amount, url, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)', [siteId(), provider, p.ref, o.id, s.test() ? 1 : 0, o.currency, amount, p.url, nowIso()])
    return { url: p.url }
  } catch (e) { console.error('[museum] a payment page could not be opened:', e instanceof PaymentError ? e.message : 'database'); return fail(502, 'That way of paying does not answer at the moment. Nothing was paid. Please try again, or choose another.') }
})

export const hook = route<{ provider: string }>(async (c) => {
  const p = PROVIDERS.find((x) => x.id === c.params.provider)?.id
  if (!p || !SERVICES[p].ready()) return fail(404, 'Not found')
  if (Number(c.req.headers.get('content-length') ?? 0) > 256 * 1024) return fail(413, 'Too large')
  const raw = await c.req.text(), n = raw.length > 256 * 1024 ? null : await SERVICES[p].notice(raw, c.req.headers)
  if (!n) return fail(400, 'The signature does not fit')
  const a = (n.ref ? await c.db.one<Attempt>('SELECT * FROM market_attempts WHERE site = $1 AND provider = $2 AND provider_ref = $3', [siteId(), p, n.ref]) : undefined) ?? (n.payment ? await c.db.one<Attempt>('SELECT * FROM market_attempts WHERE site = $1 AND provider = $2 AND payment_id = $3', [siteId(), p, n.payment]) : undefined)
  if (a) await settle(c.db, a)
  return { ok: true }
}, { crossOrigin: true })

async function toStudio(db: Db, o: Row): Promise<StudioOrder> {
  const list = await attemptsOf(db, o.id), used = list.filter((a) => a.state === 'paid')
  return { ...toPublic(o), test: (used.length ? used : list).some((a) => Number(a.test) === 1), id: o.id, token: o.token, look: o.look, createdAt: o.created_at, attempts: list.map((a) => ({ provider: a.provider, ref: a.provider_ref, payment: a.payment_id, state: a.state, test: Number(a.test) === 1, refunded: Number(a.refunded), at: a.created_at })) }
}
export const listOrders = route(async (c) => {
  await c.requireCurator(); const enquiry = c.url.searchParams.get('enquiry'), rows = () => c.db.query<Row>(`SELECT * FROM market_orders WHERE site = $1${enquiry ? ' AND enquiry_id = $2' : ''} ORDER BY created_at DESC, id LIMIT 500`, enquiry ? [siteId(), enquiry] : [siteId()])
  if (enquiry) for (const o of await rows()) await refresh(c.db, o.id, true)
  return { orders: await Promise.all((await rows()).map((o) => toStudio(c.db, o))), ways: PROVIDERS.map((p) => ({ id: p.id, ready: SERVICES[p.id].ready(), test: SERVICES[p.id].ready() && SERVICES[p.id].test(), currencies: CURRENCIES.filter((x) => SERVICES[p.id].takes(x)) })) }
})
export const makeOrder = route(async (c) => {
  const user = await c.requireCurator(), b = await c.json({ maxBytes: 32 * 1024 })
  if (!isRecord(b) || !Array.isArray(b.lines)) return fail(400, 'Body must be { enquiry?, currency, lines }')
  const currency = CURRENCIES.find((x) => x === b.currency) ?? fail(400, 'Choose a currency.', 'currency')
  if (!b.lines.length || b.lines.length > LINES.max) return fail(400, `Between 1 and ${LINES.max} lines.`, 'lines')
  const lines = b.lines.map((v: unknown, i): Line => {
    const f = `lines[${i}]`; if (!isRecord(v)) return fail(400, 'A line could not be read.', f)
    const title = clean(v.title), qty = v.qty as number, minor = v.minor as number, id = typeof v.id === 'string' && LISTING_ID.test(v.id) ? v.id : undefined
    if (!title || title.length > LINES.title) return fail(400, 'Say what each line is for.', f)
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) return fail(400, 'How many must be between 1 and 99.', f)
    if (!Number.isSafeInteger(minor) || minor < 1 || minor > LINES.minor) return fail(400, 'Write a price above zero.', f)
    return { ...(id ? { id } : {}), title, qty, minor }
  })
  const enquiry = typeof b.enquiry === 'string' ? await c.db.one<{ id: string; ref: string }>('SELECT id, ref FROM market_enquiries WHERE site = $1 AND id = $2', [siteId(), b.enquiry]) : undefined
  if (b.enquiry && !enquiry) return fail(404, 'That enquiry does not exist. It may have been deleted.')
  const { id } = await c.db.tx(async (q) => { const o = await createOrder(q, { ref: enquiry?.ref ?? `CM-${randomBytes(3).toString('hex').toUpperCase()}`, enquiry: enquiry?.id, currency, lines, by: user.email }); await audit(q, user, { action: 'market.order', targetKind: 'order', targetId: o.id, summary: `Asked for payment${enquiry ? ` of ${enquiry.ref}` : ''}` }); return o })
  c.status = 201; return toStudio(c.db, (await c.db.one<Row>('SELECT * FROM market_orders WHERE site = $1 AND id = $2', [siteId(), id]))!)
})
export const cancelOrder = route<{ id: string }>(async (c) => {
  const user = await c.requireCurator(), find = () => c.db.one<Row>('SELECT * FROM market_orders WHERE site = $1 AND id = $2', [siteId(), c.params.id]); if (!(await find())) return fail(404, 'That order does not exist.')
  await refresh(c.db, c.params.id)
  await c.db.tx(async (q) => { const n = await q.run("UPDATE market_orders SET state = 'cancelled', updated_at = $3, updated_by = $4 WHERE site = $1 AND id = $2 AND state = 'open'", [siteId(), c.params.id, nowIso(), user.email]); if (!n) fail(409, 'It has been paid or cancelled already.'); await audit(q, user, { action: 'market.cancel', targetKind: 'order', targetId: c.params.id, summary: 'Cancelled a request for payment' }) })
  return toStudio(c.db, (await find())!)
})
