/** What the curators set, as the server keeps to it: the guest book, the counting, the bazaar, old addresses, and what the walk is sent. Real handlers on a throwaway SQLite file. */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, before, beforeEach, it } from 'node:test'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'metal-values-'))
process.env.DB_PATH = path.join(dir, 'metal.sqlite'); process.env.MEDIA_DIR = path.join(dir, 'media')
for (const k of ['DATABASE_URL', 'USE_REMOTE', 'S3_BUCKET', 'VERCEL', 'SUTRADHAR_VALUES']) delete process.env[k]
const { SITE } = await import('../../src/site'), { services } = await import('../../src/server/services'), { createUser, startSession } = await import('../../src/server/auth')
const { forget, known, doorValues, valuesFor } = await import('../../src/server/sutradhar'), { goneTo } = await import('../../src/server/gone')
const comments = await import('../../src/server/handlers/comments'), market = await import('../../src/server/handlers/market'), { postEvents } = await import('../../src/server/handlers/analytics'), { retentionDays } = await import('../../src/server/handlers/curatorAnalytics')

let db: import('../../src/server/db').Db
const cookie: Record<string, string> = {}
type Handler = (r: Request, x: unknown) => Promise<Response>
const call = async (h: unknown, as: string | null, body?: unknown) => {
  const r = await (h as Handler)(new Request('http://museum.test/api/x', { method: body ? 'POST' : 'GET', headers: { ...(as ? { cookie: cookie[as] } : {}), 'content-type': 'application/json', host: 'museum.test', origin: 'http://museum.test' }, ...(body ? { body: JSON.stringify(body) } : {}) }), { params: Promise.resolve({}) })
  return { status: r.status, body: (await r.json()) as Record<string, unknown> & { listings: { id: string }[] } }
}
const put = async (key: string, json: unknown, scope = 'museum', museum: string = SITE.id) => { await db.run('INSERT INTO sd_values (museum, scope, key, json) VALUES ($1, $2, $3, $4)', [museum, scope, key, JSON.stringify(json)]); forget() }
before(async () => {
  db = (await services()).db; await db.run('CREATE TABLE sd_values (museum TEXT, scope TEXT, key TEXT, json TEXT)')
  for (const [name, emailVerified] of [['proved', true], ['unproved', false]] as const) { const u = await createUser(db, `${name}@example.org`, null, 'visitor', { manualRole: 'visitor', emailVerified }), h = new Headers(); await startSession(db, h, u.id); cookie[name] = h.get('set-cookie')!.split(';')[0] }
})
beforeEach(async () => { process.env.SUTRADHAR_VALUES = '1'; await db.run('DELETE FROM sd_values'); forget() })
after(async () => { await db.close(); fs.rmSync(dir, { recursive: true, force: true }) })
const enquiry = (more: object) => ({ purpose: 'commission', name: 'A', email: 'a@example.org', message: 'x', items: [], consent: true, ...more }), wish = { kind: 'figure', stone: 'marble', finish: 'smooth', height: 200, inscription: '' }

it('sends the walk only what it needs, of this museum and of all', async () => {
  await put('home.news', 'A notice'); await put('front.about.title', 'x'); await put('search.title', 'x'); await put('visitors.commentsHeld', false); await put('no.such', 1); await put('walking.speed', 2, 'museum', 'clay')
  await put('home.tips', ['1']); await put('bazaar.on', false); await put('walking.speed', 1.5, '*', '*')
  assert.deepEqual((await valuesFor(db))!.map((r) => r.key), ['bazaar.on', 'home.tips', 'walking.speed']); assert.deepEqual((await doorValues())!.map((r) => r.key).sort(), ['bazaar.on', 'home.tips', 'walking.speed'])
  delete process.env.SUTRADHAR_VALUES; assert.equal(await valuesFor(db), undefined); assert.deepEqual(await known(), [])
})
it('lets a proved visitor’s line be seen at once only when that is set, and closes the book', async () => {
  assert.equal((await call(comments.postComment, 'proved', { body: 'one' })).body.pending, true)
  await put('visitors.commentsHeld', false); await put('visitors.commentsLongest', 100)
  assert.equal((await call(comments.postComment, 'proved', { body: 'two' })).body.pending, false); assert.equal((await call(comments.postComment, 'unproved', { body: 'three' })).body.pending, true)
  assert.equal((await call(comments.postComment, 'proved', { body: 'x'.repeat(101) })).status, 400)
  await db.run('ALTER TABLE sd_values RENAME TO away'); forget(); assert.equal((await call(comments.postComment, 'proved', { body: 'four' })).body.pending, true, 'while it cannot be told, all wait'); await assert.rejects(retentionDays(db)); await db.run('ALTER TABLE away RENAME TO sd_values')
  await put('visitors.comments', false); assert.equal((await call(comments.postComment, 'proved', { body: 'five' })).status, 403); assert.deepEqual((await call(comments.listComments, null)).body, [])
})
it('counts nothing when that is set, and keeps counts as long as is set', async () => {
  const batch = { sessionId: 'session-12345678', batchId: 'batch-12345678', events: [] }
  await put('visitors.counting', false); await put('visitors.countingDays', 30)
  assert.deepEqual((await call(postEvents, null, batch)).body, { ok: true, accepted: 0, duplicate: false }); assert.equal(await retentionDays(db), 30)
})
it('takes for the bazaar only what is offered, and nothing when it is closed', async () => {
  await call(market.publicMarket, null)
  for (const [i, id] of ['a-bell', 'a-bowl', 'a-lamp'].entries()) { const l = JSON.stringify({ id, title: id, description: '', category: 'gift', photos: [], material: '', size: '', confirmed: false, availability: 'ask', leadTime: '' }); await db.run('INSERT INTO market_listings (site, id, draft, live, sort, created_at, updated_at, published_at) VALUES ($1, $2, $3, $3, $4, $5, $5, $5)', [SITE.id, id, l, i, new Date().toISOString()]) }
  const all = (await call(market.publicMarket, null)).body.listings.map((l) => l.id); assert.ok(all.length > 2)
  await put('bazaar.order', -1, `work:listings/${all[2]}`); assert.deepEqual((await call(market.publicMarket, null)).body.listings.map((l) => l.id), [all[2], ...all.filter((x) => x !== all[2])])
  await put('bazaar.stones', ['granite']); await put('bazaar.tallest', 100)
  const no = async (w: object) => { const r = await call(market.sendEnquiry, null, enquiry({ wish: w })); return [r.status, r.body.field] }
  assert.deepEqual(await no(wish), [400, 'wish.stone']); assert.deepEqual(await no({ ...wish, stone: 'granite' }), [400, 'wish.height']); assert.deepEqual(await no({ ...wish, stone: 'granite', height: 90 }), [201, undefined])
  await put('visitors.enquiries', false); assert.deepEqual(await no({ ...wish, stone: 'granite', height: 90 }), [403, undefined]); assert.ok((await call(market.publicMarket, null)).body.listings.length)
  await put('bazaar.on', false); assert.deepEqual((await call(market.publicMarket, null)).body.listings, [])
})
it('leads an old address to a page of this site and nowhere else', async () => {
  await put('search.forward', ['/old /guide', '/out https://example.org', '/twice //example.org', '/same /same', '/पुराना /credits', '/three /a /b'])
  assert.deepEqual(await Promise.all(['/old', '/out', '/twice', '/same', '/three', encodeURI('/पुराना'), '/none'].map(goneTo)), ['/guide', null, null, null, null, '/credits', null])
})
