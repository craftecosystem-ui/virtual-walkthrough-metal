/** What a curator changed stays, what the build brings arrives, and nothing leaves the museum unasked. Real handlers on a throwaway SQLite file. */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, before, it } from 'node:test'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'over-'))
process.env.DB_PATH = path.join(dir, 'museum.sqlite')
process.env.MEDIA_DIR = path.join(dir, 'media')
for (const k of ['DATABASE_URL', 'USE_REMOTE', 'S3_BUCKET', 'VERCEL']) delete process.env[k]

const { services } = await import('../../src/server/services')
const { createUser, startSession } = await import('../../src/server/auth')
const h = await import('../../src/server/handlers/stone')
const content = await import('../../src/server/handlers/content')
const { readPublished, readDraft } = await import('../../src/server/stone')
const { findExhibition } = await import('../../src/server/contentStore')
const { PIECES } = await import('../../src/metal/world/collection')

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- bodies are checked field by field
type Any = any
let db: import('../../src/server/db').Db, cookie = ''
const ex = async () => (await findExhibition(db, null))!
async function call(f: unknown, o: { method?: string; params?: object; body?: unknown } = {}) {
  const r = await (f as (req: Request, ctx: Any) => Promise<Response>)(new Request('http://museum.test/x', { method: o.method ?? (o.body !== undefined ? 'POST' : 'GET'), headers: { cookie, ...(o.body !== undefined ? { 'content-type': 'application/json' } : {}) }, body: o.body !== undefined ? JSON.stringify(o.body) : undefined }), { params: Promise.resolve(o.params ?? {}) })
  return { status: r.status, body: (await r.json()) as Any }
}
const studio = async () => (await call(h.studio)).body, seen = async (id: string) => (await readPublished(db, await ex())).pieces.find((p) => p.id === id), all = async () => (await readPublished(db, await ex())).pieces.map((p) => p.id)
const save = async (id: string, patch: object) => { const r = await call(h.putPiece, { method: 'PUT', params: { id }, body: { ...(await studio()).pieces.find((p: Any) => p.id === id), ...patch } }); assert.equal(r.status, 200, JSON.stringify(r.body)) }
const publish = async () => { const r = await call(h.publishStone, { body: { digest: (await studio()).digest } }); return r }
const live = async () => (await studio()).live as number
/** The same museum, built later: one word of a work is another. */
const built = (id: string, patch: object) => { const p = PIECES.find((x) => x.id === id)!; Object.assign(p, patch) }

let ids: string[] = []
before(async () => {
  db = (await services()).db
  const u = await createUser(db, 'admin@example.org', null, 'admin', { manualRole: 'admin', emailVerified: true }), head = new Headers()
  await startSession(db, head, u.id); cookie = head.get('set-cookie')!.split(';')[0]
  await studio(); ids = await all()
})
after(async () => { await db.close(); fs.rmSync(dir, { recursive: true, force: true }) })

it('works that a later build brought survive a publication, though the database does not know them', async () => {
  const few = ids.slice(-52)
  for (const id of few) await db.run("DELETE FROM content_items WHERE collection = 'objects' AND id = $1", [id])
  assert.equal((await studio()).pieces.filter((p: Any) => few.includes(p.id)).length, few.length, 'the studio shows them')
  await save(ids[0], { title: 'A curator’s title' })
  const r = await publish(); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.deepEqual(await all(), ids)
  assert.equal((await studio()).unpublished, false)
  const row = await db.one<{ json: unknown }>("SELECT json FROM content_items WHERE collection = 'stone-releases'"), j = typeof row!.json === 'string' ? JSON.parse(row!.json) : row!.json
  assert.deepEqual([j.over.pieces, j.over.added, j.over.gone], [{ [ids[0]]: { title: 'A curator’s title' } }, [], []], 'only what the curator changed'); assert.equal(j.content.pieces.length, ids.length, 'and the whole, for an older program')
})
it('a later build’s word arrives, also in a work a curator changed; the curator’s own word stays', async () => {
  built(ids[0], { title: 'The build’s new title', text: 'The build’s new text.' }); built(ids[1], { text: 'Corrected.' })
  assert.deepEqual([(await seen(ids[0]))!.title, (await seen(ids[0]))!.text, (await seen(ids[1]))!.text], ['A curator’s title', 'The build’s new text.', 'Corrected.'])
  assert.equal((await studio()).unpublished, false, 'nothing waits because of it')
  await save(ids[2], { text: 'Another change.' }); assert.equal((await publish()).status, 200)
  assert.deepEqual([(await seen(ids[0]))!.title, (await seen(ids[0]))!.text, (await seen(ids[1]))!.text, (await seen(ids[2]))!.text], ['A curator’s title', 'The build’s new text.', 'Corrected.', 'Another change.'], 'nor does the next publication bring an old word back')
})
it('what a curator hid or deleted stays away, and an older release brings it back', async () => {
  const before = await live(), [a, b] = [ids[3], ids[4]]
  await save(a, { visible: false }); assert.equal((await call(content.deleteContentItem, { method: 'DELETE', params: { collection: 'objects', id: b } })).status, 200)
  assert.equal((await publish()).status, 200); built(a, { text: 'Later.' }); assert.deepEqual([await seen(a), await seen(b)], [undefined, undefined])
  assert.equal((await call(h.restoreRelease, { params: { n: String(before) }, body: { target: 'live' } })).status, 200)
  assert.equal((await seen(a))!.text, 'Later.'); assert.ok(await seen(b)); assert.deepEqual(await all(), ids)
  assert.equal((await call(h.restoreRelease, { params: { n: String(before) }, body: { target: 'draft' } })).status, 200); assert.equal((await studio()).unpublished, false)
})
it('a publication that would lose a work nobody took away is refused, and names it', async () => {
  const p = { ...(await seen(ids[5]))!, id: 'a-guest', title: 'The guest' }
  const row = (await db.one<{ id: string; json: unknown }>("SELECT id, json FROM content_items WHERE collection = 'stone-releases' ORDER BY id DESC LIMIT 1"))!, j = typeof row.json === 'string' ? JSON.parse(row.json) : row.json
  await db.run("UPDATE content_items SET json = $2 WHERE collection = 'stone-releases' AND id = $1", [row.id, JSON.stringify({ ...j, over: { ...j.over, added: [{ ...p, slot: 'nowhere' }] } })])
  assert.ok(await seen('a-guest')); const r = await publish()
  assert.equal(r.status, 422); assert.match(JSON.stringify(r.body), /The guest/)
  await db.run("UPDATE content_items SET json = $2 WHERE collection = 'stone-releases' AND id = $1", [row.id, JSON.stringify(j)])
})
it('a release from before is shown as it was stored; without a release the build is shown, texts and all', async () => {
  const row = (await db.one<{ id: string; json: unknown }>("SELECT id, json FROM content_items WHERE collection = 'stone-releases' ORDER BY id DESC LIMIT 1"))!, j = typeof row.json === 'string' ? JSON.parse(row.json) : row.json, { over: _over, ...old } = j
  void _over
  await db.run("UPDATE content_items SET json = $2 WHERE collection = 'stone-releases' AND id = $1", [row.id, JSON.stringify(old)])
  built(ids[1], { text: 'Corrected again.' }); assert.equal((await seen(ids[1]))!.text, old.content.pieces.find((p: Any) => p.id === ids[1]).text)
  await db.run("UPDATE content_items SET json = $1 WHERE collection = 'stone-state' AND id = 'live'", [JSON.stringify({ id: 'live', release: 0 })])
  const c = await readPublished(db, await ex()); assert.deepEqual([c.release, c.source, c.texts], [0, 'bundled', null]); assert.equal((await seen(ids[1]))!.text, 'Corrected again.')
  assert.equal((await readDraft(db, await ex())).pieces.length, ids.length)
})
