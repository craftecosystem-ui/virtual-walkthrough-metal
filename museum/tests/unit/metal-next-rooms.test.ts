import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Ahead, GRACE } from '../../src/metal/engine/ahead'

const line = (most = 1e9) => {
  const open = new Map<string, { ok: (b: ArrayBuffer) => void; no: (e: Error) => void }>(), soon: string[] = [], now: string[] = []
  const get = (l: string[]) => (u: string) => { l.push(u); return new Promise<ArrayBuffer>((ok, no) => open.set(u, { ok, no })) }
  const a = new Ahead(most, get(soon), get(now)), come = async (u: string, n = 8) => { open.get(u)!.ok(new ArrayBuffer(n)); await rest() }, lose = async (u: string) => { open.get(u)!.no(new Error('lost')); await rest() }
  return { a, soon, now, come, lose }
}
const rest = () => new Promise((r) => setTimeout(r, 0))

test('the next rooms come one file after the other, the nearest first, and are there when they are wanted', async () => {
  const { a, soon, now, come } = line(); a.want(['a', 'b']); assert.deepEqual(soon, ['a']); await come('a'); assert.deepEqual(soon, ['a', 'b']); await come('b', 5)
  assert.equal((await a.take('b')).byteLength, 5); assert.equal((await a.take('a')).byteLength, 8); assert.deepEqual(now, [])
  a.want(['a']); assert.deepEqual(soon, ['a', 'b', 'a'], 'handed out once, so it is fetched again for the next time')
})
test('what is on its way when it is wanted is waited for, not asked for twice', async () => {
  const { a, now, come } = line(); a.want(['a']); const p = a.take('a'); await come('a', 3); assert.equal((await p).byteLength, 3); assert.deepEqual(now, [])
})
test('a file lost ahead is not asked for ahead again, but at once when it is wanted', async () => {
  const { a, soon, now, come, lose } = line(); a.want(['a', 'b']); await lose('a'); a.want(['a', 'b']); assert.deepEqual(soon, ['a', 'b']); const p = a.take('a'); assert.deepEqual(now, ['a']); await come('a'); assert.equal((await p).byteLength, 8)
})
test('a loss on the way of a file already wanted is made good', async () => {
  const { a, now, come, lose } = line(); a.want(['a']); const p = a.take('a'); await lose('a'); assert.deepEqual(now, ['a']); await come('a', 2); assert.equal((await p).byteLength, 2)
})
test('memory has an end, and a room that is no longer next gives its own back', async () => {
  const { a, soon, come } = line(10); a.want(['a', 'b', 'c']); await come('a', 8); await come('b', 8); assert.deepEqual(soon, ['a', 'b'], 'full')
  a.want(['c']); assert.deepEqual(soon, ['a', 'b', 'c']); a.stop()
})
test('for the next room what is fetched ahead for others is broken off, and counts neither as lost nor as a fault', async () => {
  const asked: string[] = [], held = (u: string, stop?: AbortSignal) => { asked.push(u); return new Promise<ArrayBuffer>((_, no) => stop?.addEventListener('abort', () => no(new Error('stopped')))) }, a = new Ahead(1e9, held, held)
  a.want(['far', 'next']); assert.ok(a.busy); a.cut((u) => u === 'next'); await rest(); assert.deepEqual(asked, ['far', 'next']); a.cut((u) => u === 'next'); await rest(); assert.ok(a.busy, 'the one that is wanted goes on')
  a.want(['next', 'far']); a.cut(() => false); await rest(); assert.ok(!a.busy); a.want(['far']); assert.deepEqual(asked, ['far', 'next', 'far'], 'not lost'); const stop = new AbortController(), p = a.take('far', stop.signal); stop.abort(); await assert.rejects(p, /stopped/); assert.equal(asked.length, 3, 'nobody asks again for what was broken off'); a.stop()
})
test('a file on its way behind everything else is asked for anew, before the rest, when it is wanted and still not here after a moment', async (c) => {
  c.mock.timers.enable({ apis: ['setTimeout'] }); const how: string[] = [], get = (l: string) => (u: string, stop?: AbortSignal) => { how.push(`${l} ${u}`); return new Promise<ArrayBuffer>((ok, no) => { if (l === 'now') ok(new ArrayBuffer(4)); else stop?.addEventListener('abort', () => no(new Error('stopped'))) }) }
  const a = new Ahead(1e9, get('behind'), get('now')); a.want(['iron']); const p = a.take('iron'); c.mock.timers.tick(GRACE - 1); await Promise.resolve(); assert.deepEqual(how, ['behind iron']); c.mock.timers.tick(1); assert.equal((await p).byteLength, 4); assert.deepEqual(how, ['behind iron', 'now iron']); a.stop()
})
