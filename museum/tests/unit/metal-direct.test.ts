/** The large files are asked for at the museum's store first; whatever is wrong there, the site is asked in the same breath (engine/direct.ts, engine/again.ts, public/helpers/skin.js). */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import zlib from 'node:zlib'
import { bytes, Lost, part } from '../../src/metal/engine/again'
import { Homes, homes, PATIENCE, REST } from '../../src/metal/engine/direct'

const S = 'https://cdn.example.org/metal', AT = { files: `${S}/files`, works: `${S}/works/0123456789ab`, near: `${S}/near/ba9876543210` }, HERE = 'https://museum.example.org', SHAPE = '/rooms/copper/room.0123abcd.glb', LIGHT = '/rooms/copper/light.0123abcd.part', SKY = '/world/clouds.e28d5371.ktx2', quick = [1, 2, 3]
const good = () => new Response('abcdefg', { headers: { 'content-length': '7' } }), refused = () => Promise.reject(new TypeError('Failed to fetch')), mute = () => new Promise<Response>(() => {}), status = (n: number) => () => new Response('no', { status: n })
/** A net on which the store and the site answer as told. */
const net = (store: () => Response | Promise<Response>, site: () => Response | Promise<Response> = good, h = new Homes(AT)) => { const asked: string[] = [], how: RequestInit[] = []; return { asked, how, homes: h, pauses: quick, get: (async (u: string, o: RequestInit) => { asked.push(u.startsWith(S) ? 'store' : u); how.push(o); return u.startsWith(S) ? store() : site() }) as unknown as typeof fetch } }
const model = (n: number) => { const b = Buffer.alloc(n, 7); b.write('glTF'); b.writeUInt32LE(2, 4); b.writeUInt32LE(n, 8); return b }

test('each large file has an address at the store and one at the site; lists and pages have only the site\'s', () => {
  const h = new Homes(AT, HERE), first: Record<string, string> = { [SHAPE]: AT.near + SHAPE, [LIGHT]: AT.files + LIGHT, '/skins/a.0123abcd.skin': `${AT.files}/skins/a.0123abcd.skin`, '/pieces/a.1987.far.glb': `${AT.works}/a.1987.far.glb`, [SKY]: AT.near + SKY, '/world/lamp/rows.e824b87a.bin': `${AT.near}/world/lamp/rows.e824b87a.bin`, '/sound/storm/near-1.mp3?v=188570a0': `${AT.near}/sound/storm/near-1.mp3`, '/brand/landing/hero.webm': `${AT.near}/brand/landing/hero.webm`, '/_next/static/media/table.0a1b2c3d.bin': `${AT.near}/market/table.bin` }
  for (const [u, to] of Object.entries(first)) { assert.equal(h.first(u)?.url, to); assert.equal(h.first(HERE + u)?.url, to, 'the helpers ask by the full address') }
  assert.equal(h.first(SHAPE, true)?.url, AT.files + SHAPE, 'of what is packed there are no parts')
  for (const u of ['/rooms/index.json', '/sound/index.json', '/world/sky/LICENSE.txt', '/rooms/copper/x.glb', '/basis/a.wasm', '/api/content', '/brand/landing/hero-gold.webp', 'https://other.example.org/world/a.ktx2', '/worlds/a.ktx2']) { assert.equal(h.first(u), null, u); assert.equal(h.second(u), u) }
  assert.equal(h.second(SHAPE), `/through/files${SHAPE}`); assert.equal(h.second(LIGHT), `/through/files${LIGHT}`); assert.equal(h.second('/pieces/a.1987.far.glb'), '/through/works/0123456789ab/a.1987.far.glb'); assert.equal(h.second(SKY), SKY, 'the site has it itself')
  const less = new Homes({ files: AT.files, works: AT.works }); assert.equal(less.first(SHAPE)?.url, AT.files + SHAPE); assert.equal(less.first(SKY), null)
})
test('a page into whose build no store is written asks the site for everything', () => { for (const u of [SHAPE, SKY, '/pieces/a.far.glb', '/skins/a.0123abcd.skin']) { assert.equal(homes.first(u), null); assert.equal(homes.second(u), u) } })
test('while the store answers, the site is not asked', async () => { const n = net(good); assert.equal((await bytes(LIGHT, n)).byteLength, 7); assert.deepEqual(n.asked, ['store']); const p = net(good); await part(LIGHT, 2, 4, p); assert.deepEqual(p.asked, ['store']); assert.deepEqual(p.how[0].headers, { Range: 'bytes=2-3' }) })
test('one file missing there comes from the site at once, and the next is asked for there again', async () => { for (const s of [403, 404]) { const n = { ...net(status(s)), pauses: [1e9] }; await bytes(LIGHT, n); await bytes(SKY, n); assert.deepEqual(n.asked, ['store', `/through/files${LIGHT}`, 'store', SKY]) } })
test('a store that is gone, broken or silent is left alone for five minutes, and nobody waits for it twice', async () => {
  for (const bad of [refused, status(503), mute]) {
    let now = 0, told = 0; const h = new Homes(AT, '', () => now), n = { ...net(bad, good, h), silent: 40, queued: 40, pauses: [1e9] }, t = performance.now(); h.left.add(() => told++); await bytes(LIGHT, n); await bytes('/pieces/a.glb', n)
    assert.deepEqual(n.asked, ['store', `/through/files${LIGHT}`, '/through/works/0123456789ab/a.glb']); assert.ok(performance.now() - t < 2000); assert.equal(told, 1); now = REST - 1; assert.equal(h.first(SKY), null); now = REST + 1; assert.ok(h.first(SKY))
  }
})
test('one file that stands behind the others on a slow line, or fails while others come, does not turn everybody away from the store', async () => {
  let now = 0; const h = new Homes(AT, '', () => now); await bytes(LIGHT, net(good, good, h)); for (const lose of [() => h.lost(0), () => h.lost(503)]) { now = PATIENCE - 1; lose(); assert.ok(h.first(SKY)) }
  const from = net(status(404), good, h); now = 10 * PATIENCE; await bytes('/world/moon.1k.webp', from); h.lost(0); assert.equal(h.first(SKY), null, 'bytes from the site, or a refusal, say nothing for the store')
})
test('what broke off at the store is gone on with at the site, and the store has done nothing wrong', async () => {
  const half = () => new Response(new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new TextEncoder().encode('abc')); setTimeout(() => c.error(new TypeError('network error')), 2) } }), { headers: { 'content-length': '7' } }), n = net(half, () => new Response('defg', { status: 206, headers: { 'content-length': '4' } }))
  assert.equal(new TextDecoder().decode(await bytes('/rooms/copper/light.4567abcd.part', n)), 'abcdefg'); assert.deepEqual(n.how[1].headers, { Range: 'bytes=3-6' }); assert.ok(n.homes.first(LIGHT))
})
test('shapes come packed, though the browser does not say so: they are taken whole, and one that broke off is not put together from two kinds', async () => {
  const b = model(300000), sent = zlib.brotliCompressSync(b), told = { headers: { 'content-length': String(sent.length) } }, n = net(() => new Response(b, told)); assert.deepEqual(Buffer.from(await bytes(SHAPE, n)), b); assert.deepEqual(n.asked, ['store'])
  for (const body of [() => new Response(b.subarray(0, 1000), told), () => new Response(new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new Uint8Array(b.subarray(0, 5000))); setTimeout(() => c.error(new TypeError('network error')), 2) } }), told)]) { const s = net(body, () => new Response(b, { headers: { 'content-length': String(b.length) } })); assert.deepEqual(Buffer.from(await bytes(SHAPE, s)), b); assert.deepEqual(s.asked, ['store', `/through/files${SHAPE}`]); assert.equal(s.how[1].headers, undefined, 'the whole, from its beginning') }
})
test('where neither has it, it is asked for as often as ever, and the error names the file as the museum knows it', async () => { const n = net(status(404), status(404)); await assert.rejects(bytes(LIGHT, n), (e: Lost) => e.url === LIGHT && e.status === 404); assert.equal(n.asked.length, 4); const l = net(refused, refused); await assert.rejects(bytes(LIGHT, l), Lost); assert.equal(l.asked.length, 5) })
test('whoever leaves while the store is asked ends it, and the site is not asked', async () => { const n = net(mute), stop = new AbortController(); setTimeout(() => stop.abort(), 10); await assert.rejects(bytes(LIGHT, { ...n, signal: stop.signal }), { name: 'AbortError' }); assert.deepEqual(n.asked, ['store']); assert.ok(n.homes.first(LIGHT)) })

/** The helper that makes the skins, with a net of its own. */
async function helper(answer: (u: string) => Response | Promise<Response>, data: object, turn = false) {
  const asked: string[] = [], self: { onmessage?: (e: { data: object }) => Promise<void> } = {}, said: { bad?: string; lost?: number; came?: boolean }[] = []
  vm.runInNewContext(fs.readFileSync('public/helpers/skin.js', 'utf8'), { self, importScripts: () => {}, postMessage: (m: { bad?: string }) => said.push(m), fetch: async (u: string, o: RequestInit) => { asked.push(u); return Promise.race([answer(u), new Promise<never>((_, no) => o.signal!.addEventListener('abort', () => no(new Error('aborted'))))]) }, performance, setTimeout: (f: () => void, ms: number) => setTimeout(f, ms > 10000 ? ms : 1), clearTimeout, AbortController, Blob, TextDecoder, DataView, Uint8Array, Error, Object, Promise, Map, Set })
  const done = self.onmessage!({ data: { n: 1, ...data } }); if (turn) { await new Promise((f) => setTimeout(f, 5)); await self.onmessage!({ data: { turn: true } }) } await done; return { asked, bad: said.find((m) => m.bad)?.bad, lost: said.filter((m) => m.lost !== undefined).map((m) => [m.lost, m.came]) }
}
test('the helpers do the same with the skins and tell the page of it, and a page of an older day still gets its own', async () => {
  const far = `${AT.files}/skins/a.0123abcd.skin`, own = `${HERE}/through/files/skins/a.0123abcd.skin`
  for (const [bad, lost] of [[refused, [0, false]], [status(404), [404, true]], [status(500), [500, true]]] as const) { const r = await helper((u) => (u === far ? bad() : good()), { files: [far], own: [own] }); assert.deepEqual(r.asked, [far, own]); assert.deepEqual(r.lost, [lost]) }
  assert.deepEqual((await helper(good, { files: [far], own: [own] })).asked, [far])
  assert.deepEqual((await helper((u) => (u === far ? mute() : good()), { files: [far], own: [own] }, true)).asked, [far, own], 'when the page finds that the store is silent, nobody goes on waiting')
  const old = await helper(status(404), { files: [own] }); assert.deepEqual(old.asked, [own]); assert.match(old.bad!, /404/)
})
