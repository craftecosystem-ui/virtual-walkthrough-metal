import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, before, beforeEach, describe, it } from 'node:test'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'metal-pay-'))
process.env.DB_PATH = path.join(dir, 'metal.sqlite'); process.env.MEDIA_DIR = path.join(dir, 'media')
for (const k of ['DATABASE_URL', 'USE_REMOTE', 'S3_BUCKET', 'VERCEL', 'NEXT_PUBLIC_SITE_URL']) delete process.env[k]
if (process.env.TEST_DATABASE_URL) Object.assign(process.env, { DATABASE_URL: process.env.TEST_DATABASE_URL, METAL_REMOTE_DB: 'postgres@localhost:5432/postgres' })
const KEYS = { STRIPE_SECRET_KEY: 'sk_live_x', STRIPE_WEBHOOK_SECRET: 'whsec_x', RAZORPAY_KEY_ID: 'rzp_live_x', RAZORPAY_KEY_SECRET: 'x', RAZORPAY_WEBHOOK_SECRET: 'rz_x', PAYPAL_CLIENT_ID: 'x', PAYPAL_CLIENT_SECRET: 'x', PAYPAL_WEBHOOK_ID: 'WH-1', PAYPAL_ENV: 'live' }
const keys = (on: Partial<typeof KEYS>) => { for (const k of Object.keys(KEYS)) delete process.env[k]; Object.assign(process.env, on) }

const { SITE } = await import('../../src/site'), { services } = await import('../../src/server/services'), { createUser, startSession } = await import('../../src/server/auth')
const m = await import('../../src/server/handlers/market'), o = await import('../../src/server/handlers/orders')
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- bodies are checked field by field
type Any = any
let db: Any, cookie = '', ip = 0

const bank = { n: 0, pages: new Map<string, Any>(), captures: 0, down: false, verify: 'SUCCESS' }
const real = globalThis.fetch
globalThis.fetch = (async (u: string | URL | Request, init: RequestInit = {}) => {
  const url = String(u), body = String(init.body ?? ''), ok = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } })
  if (bank.down) throw new Error('offline')
  const last = decodeURIComponent(url.split('?')[0].split('/').pop()!)
  if (url === 'https://api.stripe.com/v1/checkout/sessions') { const f = new URLSearchParams(body), id = `cs_${++bank.n}`; bank.pages.set(id, { id, url: `https://checkout.stripe.com/${id}`, status: 'open', payment_status: 'unpaid', amount_total: Number(f.get('line_items[0][price_data][unit_amount]')), currency: f.get('line_items[0][price_data][currency]') }); return ok(bank.pages.get(id)) }
  if (url.startsWith('https://api.stripe.com/v1/checkout/sessions/')) return ok(bank.pages.get(last))
  if (url === 'https://api.razorpay.com/v1/payment_links') { const f = JSON.parse(body), id = `plink_${++bank.n}`; bank.pages.set(id, { id, short_url: `https://rzp.io/${id}`, status: 'created', amount_paid: 0, currency: f.currency, amount: f.amount, payments: null }); return ok(bank.pages.get(id)) }
  if (url.startsWith('https://api.razorpay.com/v1/payment_links/')) return ok(bank.pages.get(last))
  if (url.startsWith('https://api.razorpay.com/v1/payments/')) return ok({ id: last, amount_refunded: bank.pages.get(last)?.back ?? 0 })
  if (url.endsWith('/v1/oauth2/token')) return ok({ access_token: 't', expires_in: 3600 })
  if (url.endsWith('/verify-webhook-signature')) { assert.ok(body.includes('"webhook_event":{ "odd"')); return ok({ verification_status: bank.verify }) }
  if (url.endsWith('/v2/checkout/orders')) { const f = JSON.parse(body), id = `PP${++bank.n}`; bank.pages.set(id, { id, status: 'CREATED', links: [{ rel: 'payer-action', href: `https://www.paypal.com/${id}` }], want: f.purchase_units[0].amount, purchase_units: [{}] }); return ok(bank.pages.get(id)) }
  if (url.endsWith('/capture')) { const id = url.split('/').at(-2)!, p = bank.pages.get(id); bank.captures++; p.status = 'COMPLETED'; p.purchase_units = [{ payments: { captures: [{ id: `CAP${id}`, status: 'COMPLETED', amount: p.want }] } }]; return ok(p) }
  if (url.includes('/v2/checkout/orders/')) return ok(bank.pages.get(last))
  throw new Error(`unexpected address ${url}`)
}) as typeof fetch
const stripePaid = (id: string, back = 0) => Object.assign(bank.pages.get(id), { status: 'complete', payment_status: 'paid', payment_intent: { id: `pi_${id}`, latest_charge: { amount_refunded: back } } })

const call = async (h: unknown, a: { method?: string; params?: object; body?: unknown; text?: string; q?: string; as?: 'none'; headers?: Record<string, string> } = {}) => {
  const body = a.text ?? (a.body === undefined ? undefined : JSON.stringify(a.body)), r = await (h as (r: Request, c: Any) => Promise<Response>)(new Request(`http://museum.test/x${a.q ?? ''}`, { method: a.method ?? (body === undefined ? 'GET' : 'POST'), headers: { ...(a.as ? {} : { cookie }), 'x-forwarded-for': `10.1.${ip >> 8}.${ip++ & 255}`, 'content-type': 'application/json', ...a.headers }, body }), { params: Promise.resolve(a.params ?? {}) })
  return { status: r.status, body: (await r.json()) as Any }
}
const see = (token: string) => call(o.getOrder, { as: 'none', params: { token } }), pay = (token: string, provider: string) => call(o.payOrder, { as: 'none', params: { token }, body: { provider } })
const bill = async (currency = 'INR', lines: object[] = [{ title: 'A lamp', qty: 1, minor: 1250050 }]) => (await call(o.makeOrder, { body: { currency, lines } })).body
const studio = async (id: string) => (await call(o.listOrders)).body.orders.find((x: Any) => x.id === id)

const alter = async (id: string | null, f: (l: Any) => void, by: string | null = null) => { for (const r of await db.query('SELECT id, draft, live FROM market_listings')) { if (id && r.id !== id) continue; const [d, l] = [r.draft, r.live].map((v) => { const x = typeof v === 'string' ? JSON.parse(v) : v; f(x); return JSON.stringify(x) }); await db.run('UPDATE market_listings SET draft = $1, live = $2, updated_by = $3 WHERE id = $4', [d, l, by, r.id]) } }
const offer = (id: string) => alter(id, (l) => { l.availability = 'available'; delete l.guide })

before(async () => { db = (await services()).db; const u = await createUser(db, 'c@example.org', null, 'curator', { manualRole: 'curator', emailVerified: true }), h = new Headers(); await startSession(db, h, u.id); cookie = h.get('set-cookie')!.split(';')[0]
  await call(m.publicMarket, { as: 'none' }); const at = new Date().toISOString()
  for (const [i, [id, minor]] of ([['bell', 4800000], ['bowl', 750000], ['lamp', 320000]] as const).entries()) await db.run('INSERT INTO market_listings (site, id, draft, live, sort, created_at, updated_at, published_at) VALUES ($1, $2, $3, $3, $4, $5, $5, $5) ON CONFLICT (site, id) DO UPDATE SET draft = $3, live = $3', [SITE.id, id, JSON.stringify({ id, title: id, description: '', category: 'gift', photos: [], material: '', size: '', confirmed: false, price: { minor, currency: 'INR' }, guide: true, availability: 'ask', leadTime: '' }), i, at])
})
after(async () => { globalThis.fetch = real; await db.close(); fs.rmSync(dir, { recursive: true, force: true }) })
beforeEach(() => { keys(KEYS); bank.down = false; bank.verify = 'SUCCESS' })

describe('until keys are set', () => {
  it('nobody can pay, and nothing says otherwise', async () => {
    keys({}); const b = await bill(); assert.deepEqual((await see(b.token)).body.providers, []); assert.equal((await pay(b.token, 'stripe')).status, 400)
    assert.equal((await call(o.hook, { as: 'none', params: { provider: 'stripe' }, text: '{}' })).status, 404)
    assert.ok((await call(m.publicMarket, { as: 'none' })).body.listings.every((l: Any) => !l.payNow))
  })
})

describe('a bill', () => {
  it('is made by a curator only, and adds itself up', async () => {
    assert.equal((await call(o.makeOrder, { as: 'none', body: { currency: 'INR', lines: [{ title: 'x', qty: 1, minor: 1 }] } })).status, 401)
    assert.equal((await bill('INR', [{ title: 'A', qty: 2, minor: 150 }, { title: 'Delivery', qty: 1, minor: 99 }])).amount, 399)
    for (const l of [{ title: '', qty: 1, minor: 1 }, { title: 'x', qty: 0, minor: 1 }, { title: 'x', qty: 1, minor: 1.5 }, { title: 'x', qty: 1, minor: -5 }]) assert.equal((await call(o.makeOrder, { body: { currency: 'INR', lines: [l] } })).status, 400)
  })
  it('is found by its link only, and says nothing private', async () => {
    const b = await bill(); assert.equal((await see(b.token.slice(0, -1) + (b.token.endsWith('A') ? 'B' : 'A'))).status, 404); assert.equal((await see(b.id)).status, 404)
    assert.deepEqual(Object.keys((await see(b.token)).body).sort(), ['amount', 'currency', 'lines', 'paidAt', 'providers', 'ref', 'state', 'test'])
  })
  it('offers each company for the money it takes', async () => {
    assert.deepEqual((await see((await bill('INR')).token)).body.providers, ['razorpay', 'stripe']); assert.deepEqual((await see((await bill('USD')).token)).body.providers, ['stripe', 'paypal'])
  })
})

describe('Stripe', () => {
  it('asks for the stored sum, is not believed from the browser, and is paid once', async () => {
    const b = await bill(), r = await pay(b.token, 'stripe'), id = r.body.url.split('/').pop(); assert.equal(bank.pages.get(id).amount_total, 1250050)
    assert.equal((await see(b.token)).body.state, 'open'); assert.equal((await pay(b.token, 'stripe')).body.url, r.body.url, 'the same page again')
    stripePaid(id); assert.equal((await see(b.token)).body.state, 'paid'); assert.equal((await pay(b.token, 'stripe')).status, 409); assert.equal((await studio(b.id)).attempts[0].payment, `pi_${id}`)
  })
  it('a wrong sum is not a payment', async () => { const b = await bill(), id = (await pay(b.token, 'stripe')).body.url.split('/').pop(); stripePaid(id).amount_total = 5; assert.equal((await see(b.token)).body.state, 'open'); assert.match((await studio(b.id)).look, /not the sum/) })
  it('a notice needs its signature, and only makes the server ask', async () => {
    const b = await bill(), id = (await pay(b.token, 'stripe')).body.url.split('/').pop(), text = JSON.stringify({ type: 'checkout.session.completed', data: { object: { id, payment_status: 'paid' } } }), t = Math.floor(Date.now() / 1000), sig = (when: number, s = 'whsec_x') => `t=${when},v1=${createHmac('sha256', s).update(`${when}.${text}`).digest('hex')}`
    const send = (s: string) => call(o.hook, { as: 'none', params: { provider: 'stripe' }, text, headers: { 'stripe-signature': s, origin: 'https://stripe.com' } })
    for (const bad of ['', sig(t, 'wrong'), sig(t - 4000), `t=${t},v1=zz`]) assert.equal((await send(bad)).status, 400)
    assert.equal((await send(sig(t))).status, 200); assert.equal((await studio(b.id)).state, 'open', 'the notice said paid, Stripe did not')
    stripePaid(id); assert.equal((await send(sig(t))).status, 200); assert.equal((await studio(b.id)).state, 'paid')
    stripePaid(id, 1250050); const back = JSON.stringify({ type: 'charge.refunded', data: { object: { payment_intent: `pi_${id}` } } }); assert.equal((await call(o.hook, { as: 'none', params: { provider: 'stripe' }, text: back, headers: { 'stripe-signature': `t=${t},v1=${createHmac('sha256', 'whsec_x').update(`${t}.${back}`).digest('hex')}` } })).status, 200); assert.equal((await studio(b.id)).state, 'refunded')
  })
})

describe('Razorpay and PayPal', () => {
  it('Razorpay: a signed notice settles it', async () => {
    const b = await bill(), id = (await pay(b.token, 'razorpay')).body.url.split('/').pop(); Object.assign(bank.pages.get(id), { status: 'paid', amount_paid: 1250050, payments: [{ payment_id: 'pay_1' }] })
    const text = JSON.stringify({ event: 'payment_link.paid', payload: { payment_link: { entity: { id } } } }), go = (s: string) => call(o.hook, { as: 'none', params: { provider: 'razorpay' }, text, headers: { 'x-razorpay-signature': createHmac('sha256', s).update(text).digest('hex') } })
    assert.equal((await go('no')).status, 400); assert.equal((await go('rz_x')).status, 200); assert.equal((await studio(b.id)).state, 'paid')
  })
  it('PayPal: approved is taken once, and the notice is handed back as it came', async () => {
    const b = await bill('USD', [{ title: 'Bowl', qty: 1, minor: 7005 }]), id = (await pay(b.token, 'paypal')).body.url.split('/').pop(); assert.deepEqual(bank.pages.get(id).want, { currency_code: 'USD', value: '70.05' })
    bank.pages.get(id).status = 'APPROVED'; const text = `{ "odd":  1, "event_type": "CHECKOUT.ORDER.APPROVED", "resource": { "id": "${id}" } }`, go = () => call(o.hook, { as: 'none', params: { provider: 'paypal' }, text }), was = bank.captures
    bank.verify = 'FAILURE'; assert.equal((await go()).status, 400); bank.verify = 'SUCCESS'; assert.equal((await go()).status, 200); await go(); await see(b.token); assert.equal(bank.captures, was + 1); assert.equal((await studio(b.id)).state, 'paid')
  })
})

describe('when things go wrong', () => {
  it('a company that does not answer costs nothing', async () => { const b = await bill(); bank.down = true; assert.equal((await pay(b.token, 'stripe')).status, 502); assert.equal((await see(b.token)).body.state, 'open') })
  it('paying twice, or after cancelling, is put before the workshop', async () => {
    const b = await bill(), one = (await pay(b.token, 'stripe')).body.url.split('/').pop(), two = (await pay(b.token, 'razorpay')).body.url.split('/').pop(); stripePaid(one); Object.assign(bank.pages.get(two), { status: 'paid', amount_paid: 1250050, payments: [{ payment_id: 'pay_2' }] })
    await see(b.token); assert.equal((await studio(b.id)).state, 'paid'); assert.match((await studio(b.id)).look, /second time/)
    const c = await bill(), id = (await pay(c.token, 'stripe')).body.url.split('/').pop(); assert.equal((await call(o.cancelOrder, { params: { id: c.id }, body: {} })).body.state, 'cancelled'); assert.equal((await pay(c.token, 'stripe')).status, 409); stripePaid(id); await see(c.token); assert.match((await studio(c.id)).look, /after it was cancelled/)
  })
})

describe('buying at once', () => {
  const buy = (id: string, qty = 1) => call(m.sendEnquiry, { as: 'none', body: { purpose: 'buy', name: 'T', email: 't@example.org', phone: '', message: '', items: [{ id, qty }], consent: true, price: 1 } })
  it('needs a firm price and something for sale; a guide price is never charged', async () => {
    assert.equal((await buy('bell')).body.next.kind, 'reply')
    await offer('bowl')
    const r = await buy('bowl'); assert.equal(r.body.next.kind, 'pay'); assert.equal((await buy('bowl', 2)).body.next.kind, 'reply', 'there is only one')
    const token = r.body.next.url.split('/').pop(), other = (await buy('bowl')).body.next.url.split('/').pop(); assert.equal((await see(token)).body.amount, 750000)
    stripePaid((await pay(token, 'stripe')).body.url.split('/').pop()); assert.equal((await see(token)).body.state, 'paid')
    assert.equal((await pay(other, 'stripe')).status, 409, 'sold meanwhile'); assert.equal((await call(m.publicMarket, { as: 'none' })).body.listings.find((l: Any) => l.id === 'bowl').availability, 'sold')
  })
  it('a trial sells nothing', async () => {
    keys({ STRIPE_SECRET_KEY: 'sk_test_x' }); await offer('lamp')
    const token = (await buy('lamp')).body.next.url.split('/').pop(); assert.equal((await see(token)).body.test, true); stripePaid((await pay(token, 'stripe')).body.url.split('/').pop()); assert.equal((await see(token)).body.state, 'paid')
    assert.equal((await call(m.publicMarket, { as: 'none' })).body.listings.find((l: Any) => l.id === 'lamp').availability, 'available')
  })
})
