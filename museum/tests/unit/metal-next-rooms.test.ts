import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Ahead } from '../../src/metal/engine/ahead'

const line = (most = 1e9) => {
  const open = new Map<string, { ok: (b: ArrayBuffer) => void; no: (e: Error) => void }>(), soon: string[] = [], now: string[] = []
  const get = (l: string[]) => (u: string, _?: AbortSignal, began?: () => void) => { l.push(u); began?.() /* the first bytes are on the line */; return new Promise<ArrayBuffer>((ok, no) => open.set(u, { ok, no })) }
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
  const asked: string[] = [], held = (u: string, stop?: AbortSignal, began?: () => void) => { asked.push(u); began?.(); return new Promise<ArrayBuffer>((_, no) => stop?.addEventListener('abort', () => no(new Error('stopped')))) }, a = new Ahead(1e9, held, held)
  a.want(['far', 'next']); assert.ok(a.busy); a.cut((u) => u === 'next'); await rest(); assert.deepEqual(asked, ['far', 'next']); a.cut((u) => u === 'next'); await rest(); assert.ok(a.busy, 'the one that is wanted goes on')
  a.want(['next', 'far']); a.cut(() => false); await rest(); assert.ok(!a.busy); a.want(['far']); assert.deepEqual(asked, ['far', 'next', 'far'], 'not lost'); const stop = new AbortController(), p = a.take('far', stop.signal); stop.abort(); await assert.rejects(p, /stopped/); assert.equal(asked.length, 3, 'nobody asks again for what was broken off'); a.stop()
})
/** A line on which nothing comes until the test says so; what is broken off ends as the browser ends it. */
const slow = () => {
  const asked: string[] = [], on = new Map<string, { ok: (b: ArrayBuffer) => void; began?: () => void; off: boolean }>()
  const get = (how: (first?: boolean) => string) => (u: string, stop?: AbortSignal, began?: () => void, first?: boolean) => { const name = `${how(first)} ${u}`; asked.push(name); return new Promise<ArrayBuffer>((ok, no) => { const q = { ok, began, off: false }; on.set(name, q); stop?.addEventListener('abort', () => { q.off = true; no(new Error('stopped')) }) }) }
  return { a: new Ahead(1e9, get((first) => (first ? 'ahead, waited for' : 'behind all')), get(() => 'now')), asked, on }
}
test('a file asked for behind everything else, of which nothing has come, is broken off when it is wanted, and asked for at once before the rest; one answer is used and nothing comes twice', async () => {
  const { a, asked, on } = slow(); a.want(['iron', 'thread']); const p = a.take('iron'); assert.deepEqual(asked.slice(0, 2), ['behind all iron', 'now iron'], 'in the same moment'); assert.ok(on.get('behind all iron')!.off, 'the first is no longer on the line')
  on.get('now iron')!.ok(new ArrayBuffer(7)); assert.equal((await p).byteLength, 7); await rest(); assert.equal(asked.filter((q) => q.endsWith('iron')).length, 2); assert.equal(asked.at(-1), 'behind all thread', 'the next goes on'); assert.equal(a.weight, 0); a.stop()
})
test('one whose bytes are flowing is kept, and not asked for a second time', async () => {
  const { a, asked, on } = slow(); a.want(['iron']); on.get('behind all iron')!.began!(); const p = a.take('iron'); assert.deepEqual(asked, ['behind all iron']); on.get('behind all iron')!.ok(new ArrayBuffer(5)); assert.equal((await p).byteLength, 5); assert.ok(!on.get('behind all iron')!.off); assert.deepEqual(asked, ['behind all iron'])
})
test('what somebody has begun to wait for is no longer fetched behind everything else, though its turn to be built has not come', async () => {
  const { a, asked, on } = slow(); a.want(['iron']); a.want(['iron'], new Set(['iron'])); await rest(); assert.deepEqual(asked, ['behind all iron', 'ahead, waited for iron']); assert.ok(on.get('behind all iron')!.off); a.want(['iron'], new Set(['iron'])); const p = a.take('iron'); await rest(); assert.equal(asked.length, 2, 'it has its rank already')
  on.get('ahead, waited for iron')!.ok(new ArrayBuffer(3)); assert.equal((await p).byteLength, 3); a.stop()
})
