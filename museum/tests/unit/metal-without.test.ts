import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { beforeEach, test } from 'node:test'
import { lastByte, Lost } from '../../src/metal/engine/again'
import { crewOf, Helpers } from '../../src/metal/engine/helpers'
import { came, fell, goOn, Patience, TIMES, without } from '../../src/metal/engine/without'

const said: string[] = []
beforeEach((t) => { said.length = 0; (t as { mock?: { method: (o: object, k: string, f: (...a: unknown[]) => void) => void } }).mock?.method(console, 'warn', (...a: unknown[]) => { said.push(a.join(' ')) }) })

test('a file that is not there, or cannot be read, holds up nobody: it was asked for three times already', () => {
  assert.ok(fell('/a.glb', new Lost('/a.glb', 404, '404'))); assert.match(without.get('/a.glb')!, /404/); assert.ok(fell('/b.glb', new Error('not a glTF'))); goOn('/b.glb', 'again'); assert.match(without.get('/b.glb')!, /not a glTF/, 'the first cause stays')
  came('/a.glb'); came('/b.glb'); assert.equal(without.size, 0, 'what comes after all is no fault any more')
})
test('where only the way is at fault, it is waited for in three rounds', () => {
  const x = new Lost('/c.glb', 0, 'Failed to fetch'); for (let k = 1; k < TIMES; k++) assert.ok(!fell('/c.glb', x)); assert.ok(fell('/c.glb', x)); came('/c.glb'); assert.ok(!fell('/c.glb', x), 'the rounds begin anew'); came('/c.glb')
})

/** How long somebody stands in the dark, in seconds. */
function dark(share: (s: number) => number, heard: (s: number) => number, most = 1000) { const p = new Patience(); for (let s = 0; s < most; s++) if (p.ended(true, 'body', share(s), heard(s) * 1000, 100000 + s * 1000)) return s; return Infinity }
test('time stands still only as long as something moves', () => {
  assert.equal(dark(() => 0.4, () => 0), 31, 'nothing comes: half a minute'); assert.equal(dark((s) => s / 600, () => 0), Infinity, 'a slow line that brings a little more every second is waited for')
  assert.equal(dark(() => 0.4, (s) => 100 + s), Infinity, 'bytes come, and no clock ends that'); assert.equal(dark(() => 0.4, (s) => 100 + Math.min(s, 500)), 531, 'half a minute after the last of them')
})
test('a wait that has an end of its own keeps it, and a moment of light does not begin it anew; the dark round a visitor on foot has none', () => {
  const END = 120000, p = new Patience(END); let t = 1000; for (; !p.ended(true, 'gong', t, t, t); t += 1000) assert.ok(t < 130000, 'waits for ever'); assert.equal(t, 122000); assert.ok(p.ended(true, 'gong', t + 1, t, t + 1000), 'it stays open')
  const q = new Patience(END); t = 1000; for (; t < 100000; t += 1000) assert.ok(!q.ended(true, 'gong', t, t, t)); assert.ok(!q.ended(false, 'gong', 1, t, t)); for (t += 100; !q.ended(true, 'gong', t, t, t); t += 1000) assert.ok(t < 130000, 'the clock began anew')
  const r = new Patience(END); for (t = 1000; t < 100000; t += 1000) r.ended(true, 'gong', t, t, t); r.ended(false, 'gong', 1, t, t); t += 5000; const again = t; for (; !r.ended(true, 'gong', t, t, t); t += 1000); assert.ok(t - again > 119000, 'later, or elsewhere, it is a wait of its own')
  const s = new Patience(END); for (t = 1000; t < 60000; t += 1000) s.ended(true, 'gong', t, t, t); t += 600000; for (let k = 0; k < 50; k++, t += 1000) assert.ok(!s.ended(true, 'gong', t, t, t), 'sleep does not count')
  const foot = new Patience(); for (t = 1000; t < 1200000; t += 1000) assert.ok(!foot.ended(true, 'gong', 0.4, t, t), 'twenty minutes, and bytes still come')
  assert.match(readFileSync(new URL('../../src/metal/engine/engine.ts', import.meta.url), 'utf8'), /private patience = new Patience\(\)/)
})
test('once ended it stays so until the room is here, and the next room is waited for anew', () => {
  const p = new Patience(); for (let t = 1000; t < 40000; t += 1000) p.ended(true, 'body', 0.4, 0, t); assert.ok(p.ended(true, 'body', 0.4, 0, 40000)); assert.ok(p.ended(true, 'body', 0.6, 0, 40010), 'no flicker'); assert.ok(!p.ended(true, 'iron', 0, 0, 40020)); assert.ok(!p.ended(false, 'iron', 1, 0, 90000)); assert.ok(!p.ended(true, 'iron', 0.2, 0, 90010))
})
test('time in which the page itself stood still does not count: after a sleep it waits on, and still not for ever', () => {
  const p = new Patience(); let t = 0; for (; t < 20000; t += 1000) assert.ok(!p.ended(true, 'body', 0.4, 0, t)); t += 300000; const woke = t; assert.ok(!p.ended(true, 'body', 0.4, 0, t), 'five minutes asleep')
  while (!p.ended(true, 'body', 0.4, 0, t)) { t += 1000; assert.ok(t - woke < 15000, 'half a minute awake in all') }
})

test('when every helper breaks, no picture waits in the line for ever', async () => {
  let made = 0; const was = globalThis.Worker
  class Broken { onmessage: unknown; onerror: ((e: { message: string }) => void) | null = null; constructor() { made++ } postMessage(m: { ask?: boolean }) { if (m.ask) setTimeout(() => this.onerror?.({ message: 'broken' }), 1) } terminate() {} }
  globalThis.Worker = Broken as unknown as typeof Worker
  try { const h = new Helpers({ calm: 2, all: 2 }); await assert.rejects(h.make(['/a']), /broken/); await assert.rejects(h.make(['/b']), /no helper is left/); assert.equal(made, 6, 'four were begun anew'); h.stop() } finally { globalThis.Worker = was }
})

test('while nothing is seen more helpers work, and each fetches the next picture meanwhile', async () => {
  assert.deepEqual(crewOf(3, false), { calm: 1, all: 2 }); assert.deepEqual(crewOf(8, false), { calm: 3, all: 6 }); assert.deepEqual(crewOf(16, false), { calm: 4, all: 9 }); assert.deepEqual(crewOf(12, false), { calm: 4, all: 7 }); assert.deepEqual(crewOf(32, false), { calm: 4, all: 10 }); assert.deepEqual(crewOf(16, true), { calm: 4, all: 4 }); assert.deepEqual(crewOf(8, true), { calm: 3, all: 3 }); assert.deepEqual(crewOf(2, false), { calm: 1, all: 1 }); assert.deepEqual(crewOf(1, false), { calm: 1, all: 1 })
  const was = globalThis.Worker, place = (globalThis as { location?: unknown }).location, all: Quiet[] = []
  class Quiet { onmessage: ((e: { data: unknown }) => void) | null = null; onerror: unknown; got: number[] = []; constructor() { all.push(this) } postMessage(m: { ask?: boolean; n?: number }) { if (m.ask) queueMicrotask(() => this.onmessage?.({ data: { up: true, can: true } })); else this.got.push(m.n!) } terminate() {} end() { this.onmessage!({ data: { n: this.got.shift(), kind: 'colour', levels: [], took: [1, 1] } }) } }
  globalThis.Worker = Quiet as unknown as typeof Worker; Object.assign(globalThis, { location: { href: 'http://x/' } })
  let h: Helpers | null = null; try {
    h = new Helpers({ calm: 1, all: 3 }); assert.ok(await h.up); const made = Array.from({ length: 12 }, (_, i) => h!.make([`/${i}`])); made.forEach((p) => p.catch(() => {}))
    assert.deepEqual(all.map((w) => w.got), [[0, 3], [1, 4], [2, 5]], 'all three work, and each has one more'); h.hurry = false; for (const w of all) { w.end(); w.end() }
    assert.deepEqual(all.map((w) => w.got.length).sort(), [0, 0, 2], 'only one goes on beside the picture'); h.hurry = true; assert.deepEqual(all.map((w) => w.got.length).sort(), [2, 2, 2], 'then the others come back')
    h.stop(); all.length = 0; h = new Helpers({ calm: 1, all: 1 }); assert.ok(await h.up); const at = [9, 8, 6, 1.3, 4], far = (i: number) => () => at[i]; at.forEach((_, i) => h!.make([`/${i}`], 512, false, far(i)).catch(() => {})); h.make(['/less'], 512, true).catch(() => {})
    const order: number[] = [...all[0].got]; at[2] = 0.7; for (let i = 0; i < 6; i++) { all[0].end(); const n = all[0].got.at(-1); if (n !== undefined && !order.includes(n)) order.push(n) }
    assert.deepEqual(order, [0, 1, 2, 3, 4, 5], 'what is nearest when a helper is free goes first, and making room comes last')
  } finally { h?.stop(); globalThis.Worker = was; Object.assign(globalThis, { location: place }) }
})

test('a picture that is broken off leaves the line, and the helper that fetches it is told', async () => {
  const was = globalThis.Worker, place = (globalThis as { location?: unknown }).location, told: { n?: number; stop?: boolean }[] = []
  class Quiet { onmessage: ((e: { data: unknown }) => void) | null = null; onerror: unknown; postMessage(m: { ask?: boolean; n?: number; stop?: boolean }) { if (m.ask) queueMicrotask(() => this.onmessage?.({ data: { up: true, can: true } })); else { told.push(m); if (m.stop) queueMicrotask(() => this.onmessage?.({ data: { n: m.n, bad: 'stopped' } })) } } terminate() {} }
  globalThis.Worker = Quiet as unknown as typeof Worker; Object.assign(globalThis, { location: { href: 'http://x/' } }); let h: Helpers | null = null
  try { h = new Helpers({ calm: 1, all: 1 }); assert.ok(await h.up); const stops = [0, 1, 2, 3].map(() => new AbortController()), made = stops.map((s, i) => h!.make([`/${i}`], 512, false, () => i, s.signal)); made.forEach((p) => p.catch(() => {})); assert.deepEqual(told.map((m) => m.n), [0, 1])
    const before = lastByte(), some = made.map((p) => p.catch(() => 'over')); (h as unknown as { all: { worker: Quiet }[] }).all[0].worker.onmessage!({ data: { heard: true } }); assert.ok(lastByte() > before, 'the skins are heard as well'); assert.equal(await Promise.race([...some, Promise.resolve('on its way')]), 'on its way'); assert.equal(told.length, 2)
    stops[2].abort(); await assert.rejects(made[2], /broken off/); assert.equal(told.length, 2, 'it was still in the line'); stops[0].abort(); await assert.rejects(made[0], /stopped/); assert.ok(told[2].stop && told[2].n === 0); assert.equal(told[3].n, 3, 'its place goes to the next')
  } finally { h?.stop(); globalThis.Worker = was; Object.assign(globalThis, { location: place }) }
  assert.match(readFileSync(new URL('../../public/helpers/skin.js', import.meta.url), 'utf8'), /if \(data\.stop\) \{ cuts\.get\(data\.n\)\?\.abort\(\); return \}/)
})

test('a helper to which bytes still come is not given up, however slow the line; one that is silent is', async (t) => {
  const was = globalThis.Worker, place = (globalThis as { location?: unknown }).location, all: Quiet[] = []; let ended = 0
  class Quiet { onmessage: ((e: { data: unknown }) => void) | null = null; onerror: unknown; constructor() { all.push(this) } postMessage(m: { ask?: boolean }) { if (m.ask) queueMicrotask(() => this.onmessage?.({ data: { up: true, can: true } })) } terminate() { ended++ } }
  globalThis.Worker = Quiet as unknown as typeof Worker; Object.assign(globalThis, { location: { href: 'http://x/' } }); t.mock.timers.enable({ apis: ['setTimeout'] }); let h: Helpers | null = null
  try {
    h = new Helpers({ calm: 1, all: 1 }); assert.ok(await h.up); const got = h.make(['/slow']); got.catch(() => {})
    for (let k = 0; k < 5; k++) { t.mock.timers.tick(170000); all[0].onmessage!({ data: { heard: true } }) } assert.equal(ended, 0, 'fourteen minutes, and it is still on its way')
    t.mock.timers.tick(181000); await assert.rejects(got, /took too long/); assert.equal(ended, 1)
  } finally { h?.stop(); t.mock.timers.reset(); globalThis.Worker = was; Object.assign(globalThis, { location: place }) }
})

test('no file of the rooms is fetched without an end', () => {
  for (const f of ['house', 'works', 'light']) assert.doesNotMatch(readFileSync(new URL(`../../src/metal/engine/${f}.ts`, import.meta.url), 'utf8'), /await fetch\(/, f)
})

test('for a check, whatever is gone on without is a fault, but for the works that are in no archive yet', async () => {
  const { unknown } = await import('../../scripts/look/without.mjs'); assert.deepEqual(unknown([['/pieces/abc.far.glb', '404'], ['/rooms/x/room.glb', '404']], ['abc']), [['/rooms/x/room.glb', '404']])
})
