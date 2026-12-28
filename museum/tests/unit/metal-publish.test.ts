/** What the museum was made with can be published, changed and put back; what is moved, enlarged or added is still checked. Real server functions on a throwaway SQLite file. */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, it } from 'node:test'
import type { StonePiece } from '../../src/metal/content/types'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'metal-publish-'))
process.env.DB_PATH = path.join(dir, 'metal.sqlite'); process.env.MEDIA_DIR = path.join(dir, 'media')
for (const k of ['DATABASE_URL', 'USE_REMOTE', 'S3_BUCKET', 'VERCEL', 'SUTRADHAR_VALUES', 'SUTRADHAR_PREVIEW_SECRET']) delete process.env[k]
const { SITE } = await import('../../src/site'), { getDb } = await import('../../src/server/db'), { services } = await import('../../src/server/services'), { findExhibition, putItem } = await import('../../src/server/contentStore')
const { publicStone } = await import('../../src/server/handlers/stone'), { publish, readDraft, rollback, saveFilm, saveOpening } = await import('../../src/server/stone')
const { bundledContent } = await import('../../src/metal/content/seed'), { checkContent, normalizePiece } = await import('../../src/metal/content/check'), { everywhere, FAR } = await import('../../src/metal/content/ways'), { readContent } = await import('../../src/metal/content/load')
const { asBuilt } = await import('../../src/metal/content/built'), { SLOT_BY_ID } = await import('../../src/metal/world/plan')
after(async () => { await getDb().close(); fs.rmSync(dir, { recursive: true, force: true }) })

const built = bundledContent()
/** The faults that stop a publication when one work is changed so, and how long it took to find them. */
function faults(what: string, id?: string, change: Partial<StonePiece> = {}) {
  const t = performance.now(), l = checkContent({ ...built, pieces: built.pieces.map((p) => (p.id === id ? { ...p, ...change } : p)) }).filter((p) => p.level === 'block')
  console.log(`${what}: ${l.length} faults, ${Math.round(performance.now() - t)} ms`); return l
}
const free = built.pieces.find((p) => p.slot === 'copper-2')!, big = built.pieces.find((p) => p.slot === 'hold-water-6')!

it('finds no fault in what it was made with, also after every work was saved once', () => {
  assert.deepEqual(faults('as made'), []); assert.deepEqual(checkContent({ ...built, pieces: built.pieces.map(normalizePiece) }).filter((p) => p.level === 'block'), []); assert.ok(built.pieces.map(normalizePiece).every(asBuilt))
})
it('lets a label be changed, a work be hidden and a work be turned a little', () => {
  assert.deepEqual(faults('a label', free.id, { title: 'Another name', text: 'Another story.' }), []); assert.deepEqual(faults('hidden', free.id, { visible: false }), []); assert.deepEqual(faults('turned', free.id, { turn: (free.turn ?? 0) + 7 }), [])
})
it('still refuses a work in a wall, on top of another, too tall, or where nobody comes', () => {
  assert.ok(faults('into the wall', big.id, { height: big.height * 3 }).some((p) => p.on === big.id && /into the wall/.test(p.message)))
  const other = built.pieces.find((p) => p.id !== free.id && p.slot !== free.slot && !SLOT_BY_ID[p.slot]?.case && SLOT_BY_ID[p.slot]?.zone === SLOT_BY_ID[free.slot].zone)!
  assert.deepEqual(new Set(faults('on another', free.id, { slot: other.slot }).filter((p) => /already stands here/.test(p.message)).map((p) => p.on)), new Set([free.id, other.id]))
  assert.ok(faults('too tall', free.id, { height: 40 }).some((p) => p.on === free.id && /ceiling/.test(p.message)))
  const far = [...FAR].find((s) => SLOT_BY_ID[s] && !built.pieces.some((p) => p.slot === s))
  if (far) assert.ok(faults('where nobody comes', free.id, { slot: far }).some((p) => p.on === free.id && /get close/.test(p.message)))
})
it('knows the places that nobody comes near on foot', () => {
  const t = performance.now(), now = everywhere(built.pieces); console.log(`the whole building: ${Math.round(performance.now() - t)} ms`)
  assert.deepEqual(now.shut.rooms, []); assert.deepEqual(now.far, [...FAR]); assert.deepEqual(now.shut.pieces.filter((id) => !FAR.has(built.pieces.find((p) => p.id === id)!.slot)), [])
})
it('publishes a label, the opening hour and the film, shows them to visitors, and puts them back', async () => {
  const { db } = await services(), ex = (await findExhibition(db, SITE.defaultExhibitionId))!, me = { id: 'curator', email: 'curator@example.org', role: 'admin' } as never
  const seen = async () => { const r = await (publicStone as unknown as (r: Request, x: unknown) => Promise<Response>)(new Request('http://museum.test/api/stone/content', { headers: { host: 'museum.test' } }), { params: Promise.resolve({}) }); assert.equal(r.status, 200); return readContent(await r.json())! }
  const out = async (what: string) => { const t = performance.now(), r = await publish(db, ex, me, what, (await readDraft(db, ex)).digest); console.log(`published ${what}: ${Math.round(performance.now() - t)} ms`); return r.release }
  const label = async (title: string) => { const p = (await readDraft(db, ex)).all.find((x) => x.id === free.id)!; await putItem(db, 'objects', { ...p, title }, ex.id, { actor: me }) }
  const one = await out('as made'); assert.equal((await seen()).pieces.length, built.pieces.length)
  await label('Another name'); await saveOpening(db, ex, me, 'night'); await saveFilm(db, ex, me, built.film.map((s, i) => (i === 1 ? { ...s, say: 'Another sentence.' } : s))); await out('changes')
  const now = await seen(); assert.deepEqual([now.pieces.find((p) => p.id === free.id)!.title, now.opening, now.film[1].say], ['Another name', 'night', 'Another sentence.'])
  await rollback(db, ex, me, one); const then = await seen(); assert.deepEqual([then.pieces.find((p) => p.id === free.id)!.title, then.opening, then.film[1].say], [free.title, built.opening, built.film[1].say])
})
