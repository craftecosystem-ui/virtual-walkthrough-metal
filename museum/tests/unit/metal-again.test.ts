import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { bytes, json, Lost, part, within } from '../../src/metal/engine/again'

const quick = [1, 2, 3], good = () => new Response('{"a":1}', { headers: { 'content-length': '7' } }), refused = () => Promise.reject(new TypeError('Failed to fetch'))
const line = (...says: (() => Response | Promise<Response>)[]) => { const asked: string[] = []; return { asked, get: (async (u: string) => { asked.push(u); return says[Math.min(asked.length, says.length) - 1]() }) as unknown as typeof fetch } }
const body = (pieces: string[], then: (c: ReadableStreamDefaultController<Uint8Array>) => void, headers: Record<string, string> = {}) => () => new Response(new ReadableStream<Uint8Array>({ start(c) { for (const p of pieces) c.enqueue(new TextEncoder().encode(p)); then(c) } }), { headers })
const status = (n: number) => () => new Response('no', { status: n })

/** A clock of its own for what is measured in milliseconds: it goes on only when all that was due has been done, so that a busy machine cannot make a slow line silent. It never goes back, since what was heard last is kept between two questions. */
let clock = 0
async function timed<T>(t: TestContext, work: () => Promise<T>): Promise<T> {
  clock = Math.max(clock, performance.now()); t.mock.method(performance, 'now', () => clock); t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  try { let over = false; const w = work().finally(() => { over = true }); w.catch(() => {}); for (let ms = 0; !over; ms++) { if (ms > 20000) throw new Error('not done after 20 s of the clock'); await new Promise((f) => setImmediate(f)); clock++; t.mock.timers.tick(1) } return await w } finally { t.mock.timers.reset(); t.mock.restoreAll() }
}

test('what neither comes nor fails is given up, and what comes in time is handed on', async () => {
  await assert.rejects(within(20, new Promise(() => {}), 'a picture'), /a picture took longer than/); assert.equal(await within(1000, Promise.resolve(3), 'x'), 3); await assert.rejects(within(1000, Promise.reject(new Error('own')), 'x'), /own/)
})
test('what comes at the first question is asked for once and without waiting', async () => {
  const l = line(good), first = json('/a', { ...l, pauses: [1e9] }); assert.equal(l.asked.length, 1, 'the question goes out in the same breath'); assert.deepEqual(await first, { a: 1 }); assert.equal(l.asked.length, 1)
})
test('a download lost once, or three times, comes all the same', async () => {
  for (const n of [1, 3]) { const l = line(...Array.from({ length: n }, () => refused), good); assert.deepEqual(await json('/a', { ...l, pauses: quick }), { a: 1 }); assert.equal(l.asked.length, n + 1) }
})
test('one that is always lost is asked for four times and then given up', async () => {
  const l = line(refused); await assert.rejects(bytes('/a', { ...l, pauses: quick }), (e: Lost) => e instanceof Lost && e.passing && /Failed to fetch/.test(e.message)); assert.equal(l.asked.length, 4)
})
test('a server that is busy or broken is asked again; for what is not there it is asked three times and no more', async () => {
  for (const n of [429, 500, 503]) { const l = line(status(n), good); assert.deepEqual(await json('/a', { ...l, pauses: quick }), { a: 1 }); assert.equal(l.asked.length, 2) }
  for (const n of [404, 403, 410]) { const l = line(status(n)); await assert.rejects(bytes('/a', { ...l, pauses: quick }), (e: Lost) => e.status === n && !e.passing); assert.equal(l.asked.length, 3) }
  const late = line(status(404), good); assert.deepEqual(await json('/a', { ...late, pauses: quick }), { a: 1 })
})
test('a body that breaks off, or ends too soon, is lost; a whole one is put together from its pieces', async () => {
  const off = body(['{"a"'], (c) => setTimeout(() => c.error(new TypeError('network error')), 2)), short = body(['{"a"'], (c) => c.close(), { 'content-length': '7' })
  for (const bad of [off, short]) { const l = line(bad, good); assert.deepEqual(await json('/a', { ...l, pauses: quick }), { a: 1 }); assert.equal(l.asked.length, 2) }
  const long = 'x'.repeat(50000); for (const h of [{}, { 'content-length': '150000' }, { 'content-length': '900', 'content-encoding': 'br' }] as Record<string, string>[]) assert.equal(new TextDecoder().decode(await bytes('/a', line(body([long, long, long], (c) => c.close(), h)))), long.repeat(3))
  assert.equal((await bytes('/a', line(() => new Response(null)))).byteLength, 0)
})
test('silence counts as lost, before the answer and in the middle of it; a slow line that still gives something does not', (t) => timed(t, async () => {
  const o = { pauses: quick, silent: 60, queued: 60 }
  for (const mute of [() => new Promise<Response>(() => {}), body(['{'], () => {})]) { const l = line(mute, good); assert.deepEqual(await json('/a', { ...l, ...o }), { a: 1 }); assert.equal(l.asked.length, 2) }
  const slow = line(body([], (c) => { let n = 0; const t = setInterval(() => { c.enqueue(new Uint8Array([n])); if (++n === 8) { clearInterval(t); c.close() } }, 25) })); assert.equal((await bytes('/a', { ...slow, ...o })).byteLength, 8); assert.equal(slow.asked.length, 1)
}))
test('one that goes silent again and again is given up sooner where somebody waits for it; one that is refused or slow is not', (t) => timed(t, async () => {
  const mute = () => new Promise<Response>(() => {}), o = { pauses: quick, silent: 40, queued: 40, hangs: 2 }
  const l = line(mute); await assert.rejects(bytes('/a', { ...l, ...o }), (e: Lost) => e.mute && e.passing); assert.equal(l.asked.length, 2)
  const once = line(mute, refused, good); assert.deepEqual(await json('/a', { ...once, ...o }), { a: 1 }); assert.equal(once.asked.length, 3)
  const slow = line(body([], (c) => { let n = 0; const t = setInterval(() => { c.enqueue(new Uint8Array([n])); if (++n === 12) { clearInterval(t); c.close() } }, 20) })); assert.equal((await bytes('/a', { ...slow, ...o })).byteLength, 12); assert.equal(slow.asked.length, 1)
}))
test('one that waits its turn while others arrive is given longer', (t) => timed(t, async () => {
  const other = bytes('/b', { ...line(body([], (c) => { let n = 0; const t = setInterval(() => { c.enqueue(new Uint8Array(1)); if (++n === 12) { clearInterval(t); c.close() } }, 25) })), silent: 1000 })
  const l = line(() => new Promise<Response>((k) => setTimeout(() => k(good()), 200)), refused); assert.deepEqual(await json('/a', { ...l, silent: 60, queued: 1000 }), { a: 1 }); assert.equal(l.asked.length, 1); await other
}))
test('whoever leaves ends it at once, on the line or between two questions, and it is not asked for again', async () => {
  for (const [says, pauses] of [[() => new Promise<Response>(() => {}), quick], [refused, [5000]], [body(['{'], () => {}), quick]] as const) {
    const l = line(says), stop = new AbortController(), t = performance.now(); setTimeout(() => stop.abort(), 30)
    await assert.rejects(bytes('/a', { ...l, pauses: [...pauses], signal: stop.signal }), { name: 'AbortError' }); assert.ok(performance.now() - t < 1000); assert.equal(l.asked.length, 1)
  }
  const l = line(good); await assert.rejects(bytes('/a', { ...l, signal: AbortSignal.abort() }), { name: 'AbortError' }); assert.equal(l.asked.length, 0)
})
test('all tries together may be given a time', async () => {
  const t = performance.now(); await assert.rejects(bytes('/a', { ...line(refused), pauses: [20, 5000], within: 80 }), Lost); assert.ok(performance.now() - t < 1000)
})
test('a part of a file is asked for by its bytes; where the whole comes instead, that is said', async () => {
  const file = new Uint8Array([0, 1, 2, 3, 4, 5]), asked: (string | null)[] = []
  const get = (parts: boolean) => (async (_: string, o: RequestInit) => { asked.push(new Headers(o.headers).get('range')); return parts ? new Response(file.slice(2, 5), { status: 206, headers: { 'content-length': '3' } }) : new Response(file) }) as unknown as typeof fetch
  assert.deepEqual(await part('/a', 2, 5, { get: get(true) }), { from: 2, b: file.slice(2, 5) }); assert.deepEqual(await part('/a', 2, 5, { get: get(false) }), { from: 0, b: file }); assert.deepEqual(asked, ['bytes=2-4', 'bytes=2-4'])
})
test('a part that broke off is asked for again as the same part, past every store', async () => {
  const how: unknown[] = [], get = (async (_: string, o: RequestInit) => { how.push([new Headers(o.headers).get('range'), o.cache]); return new Response(new Uint8Array(how.length > 1 ? 3 : 1), { status: 206, headers: { 'content-length': '3' } }) }) as unknown as typeof fetch
  assert.equal((await part('/a', 4, 7, { get, pauses: [1] })).b.length, 3); assert.deepEqual(how, [['bytes=4-6', undefined], ['bytes=4-6', 'reload']])
})
/** A machine on which one picture takes `ms`: bytes come meanwhile, but the clock has gone on and the bells ring before anybody reads them. */
async function heavily<T>(t: TestContext, ms: number, most: number, work: () => Promise<T>): Promise<{ v: T; pictures: number }> {
  clock = Math.max(clock, performance.now()); t.mock.method(performance, 'now', () => clock); t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  try { let over = false, n = 0; const w = work().finally(() => { over = true }); w.catch(() => {}); while (!over) { if (++n > most) throw new Error(`not done after ${most} pictures`); for (let i = 0; i < 4; i++) await new Promise((f) => setImmediate(f)); clock += ms; t.mock.timers.tick(ms) } return { v: await w, pictures: n } } finally { t.mock.timers.reset(); t.mock.restoreAll() }
}
/** A store that gives `per` bytes with every picture, and says how it was asked. */
const store = (size: number, per: number, every: number, breaks = Infinity) => { const file = Uint8Array.from({ length: size }, (_, i) => i % 251), asked: string[] = []; return { file, asked, get: (async (_: string, o: RequestInit) => { const range = new Headers(o.headers).get('range'), from = range ? Number(/=(\d+)/.exec(range)![1]) : 0; asked.push(range ?? 'whole'); let n = from, given = 0; return new Response(new ReadableStream<Uint8Array>({ start(c) { const t = setInterval(() => { if (given >= breaks && asked.length === 1) { clearInterval(t); c.error(new TypeError('network error')); return } c.enqueue(file.slice(n, n + per)); given++; if ((n += per) >= size) { clearInterval(t); c.close() } }, every) } }), { status: range ? 206 : 200, headers: { 'content-length': String(size - from) } }) }) as unknown as typeof fetch } }
test('the door that stayed shut for forty minutes: with 18 seconds to a picture a file that still brings bytes is never given up, and is asked for once', async (t) => {
  for (const ms of [17700, 40000]) { const s = store(2000, 100, ms * 0.9); const { v, pictures } = await heavily(t, ms, 60, () => bytes('/rooms/hold-bridge/room.0123abcd.glb', { get: s.get })); assert.deepEqual(new Uint8Array(v), s.file); assert.deepEqual(s.asked, ['whole'], `${ms}`); assert.ok(pictures < 40, `${pictures} pictures`) }
})
test('and three rooms side by side, of which one waits behind the others, all come at the first question', async (t) => {
  const a = store(1000, 100, 17000), b = store(1500, 100, 17000), late = store(300, 100, 17000), names = ['crossings', 'hold-bridge', 'hold-out-far'].map((r) => `/rooms/${r}/room.89abcdef.glb`), hold = (async (u: string, o: RequestInit) => { await new Promise((k) => setTimeout(k, 17700 * 8)); return late.get(u, o) }) as unknown as typeof fetch
  const { v } = await heavily(t, 17700, 60, () => Promise.all([bytes(names[0], { get: a.get }), bytes(names[1], { get: b.get, low: true }), bytes(names[2], { get: hold, low: true })])); assert.deepEqual(v.map((x) => x.byteLength), [1000, 1500, 300]); for (const s of [a, b, late]) assert.deepEqual(s.asked, ['whole'])
})
test('one from which nothing more comes is still given up there, after some pictures', async (t) => {
  await assert.rejects(heavily(t, 17700, 60, () => bytes('/rooms/x/room.00000001.glb', { get: (() => new Promise(() => {})) as unknown as typeof fetch, hangs: 2 })), (e: Lost) => e.mute)
})
test('what came of a file that broke off is kept, and only the rest is asked for, also when the room gave up and asks anew; a file whose name does not say what is in it is fetched whole', async () => {
  const s = store(1000, 100, 1, 4); assert.deepEqual(new Uint8Array(await bytes('/rooms/a/room.aaaaaaaa.glb', { get: s.get, pauses: quick })), s.file); assert.deepEqual(s.asked, ['whole', 'bytes=400-999'])
  const r = store(1000, 100, 1, 4); await assert.rejects(bytes('/rooms/b/room.bbbbbbbb.glb', { get: r.get, pauses: [] }), Lost); assert.deepEqual(new Uint8Array(await bytes('/rooms/b/room.bbbbbbbb.glb', { get: r.get })), r.file); assert.deepEqual(r.asked, ['whole', 'bytes=400-999'])
  const w = store(1000, 100, 1, 4); assert.deepEqual(new Uint8Array(await bytes('/index.json', { get: w.get, pauses: quick })), w.file); assert.deepEqual(w.asked, ['whole', 'whole'])
  const all = store(1000, 100, 1, 4), whole = (async (u: string, o: RequestInit) => { const q = await all.get(u, { ...o, headers: {} }); return q }) as unknown as typeof fetch; assert.deepEqual(new Uint8Array(await bytes('/rooms/c/room.cccccccc.glb', { get: whole, pauses: quick })), all.file, 'a store that gives no parts sends the whole, and it is taken from its beginning')
})
