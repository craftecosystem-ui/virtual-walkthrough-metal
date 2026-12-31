/** The large files are asked for at the museum's store first; whatever is wrong there, the site is asked in the same breath (engine/direct.ts, engine/again.ts, public/helpers/skin.js). */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import zlib from 'node:zlib'
import { bytes, Lost, part } from '../../src/metal/engine/again'
import { Homes, homes, REST, STUCK } from '../../src/metal/engine/direct'
import { FEW, KEPT, Line, RANK } from '../../src/metal/engine/line'

const S = 'https://cdn.example.org/metal', AT = { files: `${S}/files`, works: `${S}/works/0123456789ab`, near: `${S}/near/ba9876543210` }, HERE = 'https://museum.example.org', SHAPE = '/rooms/copper/room.0123abcd.glb', LIGHT = '/rooms/copper/light.0123abcd.part', SKY = '/world/clouds.e28d5371.ktx2', quick = [1, 2, 3]
const good = () => new Response('abcdefg', { headers: { 'content-length': '7' } }), refused = () => Promise.reject(new TypeError('Failed to fetch')), mute = () => new Promise<Response>(() => {}), status = (n: number) => () => new Response('no', { status: n })
/** A net on which the store and the site answer as told. */
const home = (sign: () => Response | Promise<Response>, now?: () => number) => new Homes(AT, '', now, async () => sign(), 40), LIVES = status(200)
const net = (store: () => Response | Promise<Response>, site: () => Response | Promise<Response> = good, h = home(LIVES)) => { const asked: string[] = [], how: RequestInit[] = []; return { asked, how, homes: h, pauses: quick, get: (async (u: string, o: RequestInit) => { asked.push(u.startsWith(S) ? 'store' : u); how.push(o); return u.startsWith(S) ? store() : site() }) as unknown as typeof fetch } }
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
const soon = (ms: number) => new Promise((f) => setTimeout(f, ms))
test('a store that is gone, broken or silent, and gives no sign of life either, is left alone for five minutes, and nobody waits for it twice', async () => {
  for (const bad of [refused, status(503), mute]) {
    let now = 0, told = 0; const h = home(bad, () => now), n = { ...net(bad, good, h), silent: 40, queued: 4000, pauses: [1e9] }, t = performance.now(); h.left.add(() => told++); await bytes(LIGHT, n); await soon(90); await bytes('/pieces/a.glb', n)
    assert.deepEqual(n.asked, ['store', `/through/files${LIGHT}`, '/through/works/0123456789ab/a.glb']); assert.ok(performance.now() - t < 2000); assert.equal(told, 1); now = REST - 1; assert.equal(h.first(SKY), null); now = REST + 1; assert.ok(h.first(SKY))
  }
})
test('a store that lives is not left, however long a file stands behind the others: it is asked for once and comes from there', async () => {
  let give: (r: Response) => void = () => {}, signs = 0; const h = new Homes(AT, '', undefined, async () => { signs++; return new Response(null) }, 40), n = { ...net(() => new Promise<Response>((f) => { give = f }), good, h), silent: 20, queued: 60000 }, got = bytes(LIGHT, n)
  await soon(300); assert.ok(signs >= 1); assert.deepEqual(n.asked, ['store']); give(good()); assert.equal((await got).byteLength, 7); assert.deepEqual(n.asked, ['store']); assert.ok(h.first(SKY))
})
test('no shorter time holds for a file that has not its first byte yet, before its answer or after it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); let now = 0; t.mock.method(performance, 'now', () => now)
  const pass = async (ms: number) => { for (let k = 0; k < ms; k += 500) { now += 500; t.mock.timers.tick(500); for (let i = 0; i < 20; i++) await Promise.resolve() } }
  for (const answered of [false, true]) {
    let give: () => void = () => {}; const late = () => answered ? new Response(new ReadableStream<Uint8Array>({ start(c) { give = () => { c.enqueue(new Uint8Array(7)); c.close() } } }), { headers: { 'content-length': '7' } }) : new Promise<Response>((f) => { give = () => f(good()) })
    const n = net(late, good, new Homes(AT, '', undefined, async () => new Response(null))), got = bytes(LIGHT, n); await pass(43000); assert.deepEqual(n.asked, ['store'], `${answered}`); give(); await pass(1000); assert.equal((await got).byteLength, 7); assert.deepEqual(n.asked, ['store'])
  }
})
test('a file that hangs while others come is stuck only when nothing at all has come from the store for as long; a sign of life is no byte', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); let now = 0; t.mock.method(performance, 'now', () => now)
  const h = new Homes(AT, '', undefined, async () => new Response(null)), n = net(mute, good, h), got = bytes(LIGHT, n), pass = async (ms: number, others: boolean) => { for (let k = 0; k < ms; k += 500) { now += 500; t.mock.timers.tick(500); if (others) h.heard(); for (let i = 0; i < 20; i++) await Promise.resolve() } }
  await pass(300000, true); assert.deepEqual(n.asked, ['store'], 'five minutes behind the others'); await pass(STUCK - 1000, false); assert.deepEqual(n.asked, ['store']); await pass(3000, false); assert.equal((await got).byteLength, 7); assert.deepEqual(n.asked, ['store', `/through/files${LIGHT}`]); assert.ok(h.first(SKY), 'the store itself is not left')
})
test('a sign of life that is late does not count against a store that sends bytes of any file meanwhile', async () => {
  const h = home(mute); const d = h.doubt(); h.heard(); await d; assert.ok(h.first(SKY)); let asked = 0; const k = new Homes(AT, '', undefined, async () => { asked++; return new Response(null) }, 40); k.heard(); await k.doubt(); assert.equal(asked, 0, 'who has just sent something is not asked')
})
/** A line of which it is told when it is slow, and what has begun on it. */
const queue = (at: () => number) => { const l = new Line(at), out: string[] = [], free: (() => void)[] = []; return { l, out, free, ask: (name: string, rank: number | (() => number)) => void Promise.resolve(l.take(rank)).then((f) => { out.push(name); free.push(f) }), tick: () => soon(0) } }
test('on a slow line few files are on their way at once, what is waited for always finds a place, and all of them come', async () => {
  let now = 0; const { l, out, free, ask, tick } = queue(() => now)
  assert.equal(l.slow, null); for (let k = 0; k < 20; k++) ask(`later ${k}`, RANK.later); await tick(); assert.equal(out.length, FEW.unknown - KEPT); ask('now', RANK.now); await tick(); assert.equal(out.at(-1), 'now', 'a place was kept for it')
  now = 2500; assert.equal(l.slow, true); while (free.length) { free.shift()!(); await tick(); assert.ok(free.length <= FEW.unknown) } assert.equal(out.length, 21, 'nothing is forgotten')
  for (let k = 0; k < 30; k++) ask(`many ${k}`, RANK.soon); now = 2600; l.add(2e6); await tick(); assert.equal(l.slow, false); assert.equal(out.length, 51, 'on a good line nobody waits')
})
test('for whoever would not wait few files go at once before anything is known of the line; on a good line as many as ever', async () => {
  let now = 0; const { l, out, ask, tick } = queue(() => now); l.few = true; for (let k = 0; k < 30; k++) ask(`${k}`, RANK.now); await tick(); assert.equal(out.length, FEW.slow); now = 100; l.add(2e6); await tick(); assert.equal(out.length, 30)
})
test('whoever jumps to another hall has its files brought next: those that wait for other halls step behind, and those on their way may finish', async () => {
  let now = 0, here = 'copper'; const { out, free, ask, tick } = queue(() => now), hall = (h: string, n: number) => { for (let k = 0; k < n; k++) ask(`${h} ${k}`, () => (h === here ? RANK.now : RANK.later)) }
  hall('copper', 6); now = 2500; hall('copper later', 5); await tick(); assert.equal(out.length, 6, 'the line is full'); hall('iron', 5); await tick(); assert.equal(out.length, 6)
  here = 'iron'; for (let k = 0; k < 5; k++) { free.shift()!(); await tick() } assert.deepEqual(out.slice(6), [0, 1, 2, 3, 4].map((k) => `iron ${k}`), 'though the others waited longer'); while (free.length) { free.shift()!(); await tick() } assert.equal(out.length, 16)
})
test('a file whose hall is wanted all at once does not wait until another is finished, if a place is kept for it', async () => {
  const bells = () => process.getActiveResourcesInfo().filter((k) => k === 'Timeout').length, before = bells(); let now = 0, wanted = false; const { out, free, ask, tick } = queue(() => now); ask('first', RANK.later); now = 2500; for (let k = 0; k < 6; k++) ask(`later ${k}`, RANK.later); ask('gate', () => (wanted ? RANK.now : RANK.later)); await soon(0); assert.equal(out.length, FEW.slow - KEPT); wanted = true; await soon(700); assert.deepEqual(out.slice(4), ['gate']); assert.ok(bells() > before, 'it looks again while somebody waits')
  while (free.length) { free.shift()!(); await tick() } assert.equal(out.length, 8); assert.equal(bells(), before, 'and no longer than that')
})
test('the rooms, their pictures and the works tell the line whether the visitor waits for them', () => {
  const src = (f: string) => fs.readFileSync(`src/metal/engine/${f}.ts`, 'utf8'); assert.equal(src('house').match(/rank: \(\) => \(this\.waitedFor\(u\) \? RANK\.now/g)?.length, 2); assert.match(src('light'), /rank: \(\) => \(p\.short && p\.ahead \? RANK\.now/); assert.match(src('works'), /rank: \(\) => \(q\.slot\.zone === get\(\)\.zone \? RANK\.now/)
})
test('whoever leaves the queue takes no place in it', async () => { const l = new Line(() => 0), on = await Promise.all(Array.from({ length: FEW.unknown }, () => l.take(RANK.now))), stop = new AbortController(), left = l.take(RANK.now, stop.signal); stop.abort(); await assert.rejects(Promise.resolve(left), { name: 'AbortError' }); const next = l.take(RANK.now); on[0](); (await next)() })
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
async function helper(answer: (u: string) => Response | Promise<Response>, data: object, turn: boolean | number = false, faster = 0) {
  const asked: string[] = [], self: { onmessage?: (e: { data: object }) => Promise<void> } = {}, said: { bad?: string; doubt?: boolean; still?: number }[] = []
  vm.runInNewContext(fs.readFileSync('public/helpers/skin.js', 'utf8'), { self, importScripts: () => {}, postMessage: (m: { bad?: string }) => said.push(m), fetch: async (u: string, o: RequestInit) => { asked.push(u); return Promise.race([answer(u), new Promise<never>((_, no) => o.signal!.addEventListener('abort', () => no(new Error('aborted'))))]) }, performance, setTimeout: (f: () => void, ms: number) => setTimeout(f, faster ? ms / faster : ms > 2000 ? ms : 1), clearTimeout, AbortController, Blob, TextDecoder, DataView, Uint8Array, Error, Object, Promise, Map, Set })
  const done = self.onmessage!({ data: { n: 1, ...data } }); if (turn) { await new Promise((f) => setTimeout(f, turn === true ? 5 : turn)); assert.equal(asked.length, 1); await self.onmessage!({ data: { turn: true } }) } await done; return { asked, bad: said.find((m) => m.bad)?.bad, doubts: said.filter((m) => m.doubt).length, still: said.flatMap((m) => (m.doubt && m.still !== undefined ? [m.still] : [])) }
}
test('the helpers do the same with the skins and tell the page of it, and a page of an older day still gets its own', async () => {
  const far = `${AT.files}/skins/a.0123abcd.skin`, own = `${HERE}/through/files/skins/a.0123abcd.skin`
  for (const [bad, doubts] of [[refused, 1], [status(404), 0], [status(500), 1]] as const) { const r = await helper((u) => (u === far ? bad() : good()), { files: [far], own: [own] }); assert.deepEqual(r.asked, [far, own]); assert.equal(r.doubts, doubts) }
  assert.deepEqual((await helper(good, { files: [far], own: [own] })).asked, [far])
  assert.deepEqual((await helper((u) => (u === far ? mute() : good()), { files: [far], own: [own] }, true)).asked, [far, own], 'when the page finds that the store is silent, nobody goes on waiting')
  const hung = await helper((u) => (u === far ? mute() : good()), { files: [far], own: [own] }, 100, 1000); assert.deepEqual(hung.asked, [far, own]); assert.ok(hung.still.length > 3 && hung.still.every((k, i, l) => !i || k > l[i - 1]), 'it gives up nothing at the store by itself, but says how long it has waited'); assert.match(fs.readFileSync('src/metal/engine/helpers.ts', 'utf8'), /if \(homes\.stuck\(data\.still \?\? 0\)\) worker\.postMessage\(\{ turn: true \}\)/)
  const old = await helper(status(404), { files: [own] }); assert.deepEqual(old.asked, [own]); assert.match(old.bad!, /404/)
})
