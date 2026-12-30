/** Rooms, skins and works are asked for at the store itself first; whatever is wrong there, the next question goes by the site's own address (engine/direct.ts, engine/again.ts, public/helpers/skin.js). */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import { bytes, Lost, part } from '../../src/metal/engine/again'
import { direct, straight } from '../../src/metal/engine/direct'

const STORE = 'https://cdn.example.org/metal', to = straight({ files: `${STORE}/files`, works: `${STORE}/works/0123456789ab` }), ROOM = '/rooms/copper/room.0123abcd.glb', quick = [1, 2, 3]
const good = () => new Response('abcdefg', { headers: { 'content-length': '7' } }), refused = () => Promise.reject(new TypeError('Failed to fetch')), status = (n: number) => () => new Response('no', { status: n })
/** A net on which the store and the site answer as told. */
const net = (store: () => Response | Promise<Response>, site: () => Response | Promise<Response> = good) => { const asked: string[] = [], how: RequestInit[] = []; return { asked, how, direct: to, pauses: quick, get: (async (u: string, o: RequestInit) => { asked.push(u.startsWith(STORE) ? 'store' : u); how.push(o); return u.startsWith(STORE) ? store() : site() }) as unknown as typeof fetch } }

test('a page into whose build no store is written asks the site for everything', () => { for (const u of [ROOM, '/pieces/a.far.glb', '/skins/a.0123abcd.skin']) { assert.equal(direct(u), u); assert.equal(straight({})(u), u) } })
test('while the store answers, the site is not asked', async () => { const n = net(good); assert.equal((await bytes(ROOM, n)).byteLength, 7); assert.deepEqual(n.asked, ['store']); const p = net(good); await part(ROOM, 2, 4, p); assert.deepEqual(p.asked, ['store']); assert.deepEqual(p.how[0].headers, { Range: 'bytes=2-3' }) })
test('a store that refuses, is broken, or does not know the file, costs one question', async () => { for (const bad of [refused, status(503), status(403), status(404)]) { const n = net(bad); assert.equal((await bytes(ROOM, n)).byteLength, 7); assert.deepEqual(n.asked, ['store', ROOM]); assert.equal(n.how[1].cache, 'reload') } })
test('what broke off at the store is gone on with by the site\'s address', async () => {
  const half = () => new Response(new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new TextEncoder().encode('abc')); setTimeout(() => c.error(new TypeError('network error')), 2) } }), { headers: { 'content-length': '7' } }), n = net(half, () => new Response('defg', { status: 206, headers: { 'content-length': '4' } }))
  assert.equal(new TextDecoder().decode(await bytes('/rooms/copper/room.4567abcd.glb', n)), 'abcdefg'); assert.deepEqual(n.how[1].headers, { Range: 'bytes=3-6' })
})
test('where neither has it, it is asked for as often as ever, and the error names the site\'s address', async () => { const n = net(status(404), status(404)); await assert.rejects(bytes(ROOM, n), (e: Lost) => e.url === ROOM && e.status === 404); assert.deepEqual(n.asked, ['store', ROOM, ROOM]) })

/** The helper that makes the skins, with a net of its own. */
async function helper(answer: (u: string) => Response | Promise<Response>, data: object) {
  const asked: string[] = [], self: { onmessage?: (e: { data: object }) => Promise<void> } = {}, said: { bad?: string }[] = []
  vm.runInNewContext(fs.readFileSync('public/helpers/skin.js', 'utf8'), { self, importScripts: () => {}, postMessage: (m: { bad?: string }) => said.push(m), fetch: async (u: string) => { asked.push(u); return answer(u) }, performance, setTimeout: (f: () => void, ms: number) => setTimeout(f, ms > 10000 ? ms : 1), clearTimeout, AbortController, Blob, TextDecoder, DataView, Uint8Array, Error, Object, Promise, Map })
  await self.onmessage!({ data: { n: 1, ...data } }); return { asked, bad: said.find((m) => m.bad)?.bad }
}
test('the helpers do the same with the skins, and a page of an older day still gets its own', async () => {
  const far = `${STORE}/files/skins/a.0123abcd.skin`, own = 'https://m.example.org/skins/a.0123abcd.skin'
  for (const bad of [refused, status(404), status(500)]) assert.deepEqual((await helper((u) => (u === far ? bad() : good()), { files: [far], own: [own] })).asked, [far, own])
  assert.deepEqual((await helper(good, { files: [far], own: [own] })).asked, [far])
  const old = await helper(status(404), { files: [own] }); assert.deepEqual(old.asked, [own]); assert.match(old.bad!, /404/)
  assert.deepEqual((await helper(status(404), { files: [far], own: [own] })).asked, [far, own])
})
