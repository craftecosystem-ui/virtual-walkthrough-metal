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
