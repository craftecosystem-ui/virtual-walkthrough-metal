import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ofMoment } from '../../src/metal/sound/captions'
import { leafRests } from '../../src/metal/sound/leaf'
import { hearsLeaf, LEAF, Leaves, type Leaf } from '../../src/metal/world/gates'
import { Gong } from '../../src/metal/world/gong'
import { GONG, stopsOf } from '../../src/metal/world/plan'

const stops = stopsOf(() => true), off = { aboard: false, between: false }
function run(g: Gong, w: Leaves, secs: number, who: { aboard: boolean; between: boolean } | ((t: number) => { aboard: boolean; between: boolean }) = off, from = 0) { const out: (Leaf & { t: number })[] = []; for (let t = 0; t < secs; t += 1 / 30) { g.step(1 / 30, typeof who === 'function' ? who(t) : who); const l = w.look(g, from + t); if (l) out.push({ ...l, t: from + t }) } return out }
const said = (l: Leaf[]) => l.map((q) => `${q.part} ${q.open ? 'open' : 'shut'} ${q.y}`)

test('nothing is heard at entering, nor of whoever is set down on a floor', () => {
  const g = new Gong(stops, GONG, 1, GONG.dock), w = new Leaves(g); assert.deepEqual(run(g, w, 5), []); g.set(stops[3].id); assert.deepEqual(run(g, w, 5), []); g.lift(); assert.deepEqual(run(g, w, 5), []); g.set(stops[2].id); assert.deepEqual(run(g, w, 5), [])
})
test('one ride: it closes where it leaves and opens where it comes, each heard once from the first move to the last', () => {
  const g = new Gong(stops, GONG, 1, GONG.dock), w = new Leaves(g); g.send(stops[3].id); const l = run(g, w, 60, { aboard: true, between: false }), a = stops[1].y, b = stops[3].y
  assert.deepEqual(said(l), [`go shut ${a}`, `end shut ${a}`, `go open ${b}`, `end open ${b}`]); for (const i of [0, 2]) assert.ok(Math.abs(l[i + 1].t - l[i].t - LEAF.moves) < 0.1)
})
test('under the Crown the gong has no gate that could be heard', () => { const g = new Gong(stops, GONG, stops.length - 1, GONG.dock), w = new Leaves(g); g.send('dock'); const up = run(g, w, 60); assert.ok(g.aloft); assert.equal(up.filter((q) => q.open).length, 0); g.send(stops.at(-1)!.id); assert.deepEqual(said(run(g, w, 60, off, 100)).map((q) => q.split(' ').slice(0, 2).join(' ')), ['go open', 'end open']) })
test('who steps to and fro in the gate does not make it sound again and again', () => {
  const g = new Gong(stops, GONG, 1, GONG.dock), w = new Leaves(g); g.send(stops[3].id); const l = run(g, w, 20, (t) => ({ aboard: true, between: Math.floor(t / 0.3) % 2 === 1 })); assert.ok(l.length <= 6, String(l.length)); assert.equal(l.filter((q) => q.open).length, 0)
})
test('it is heard on its own floor, in the hall round the gong and on the gong, and nowhere else', () => {
  assert.ok(hearsLeaf({ x: 3, y: 8.6, z: 14 }, 8.6)); assert.ok(hearsLeaf({ x: 3, y: 8.6, z: -5 }, 8.6)); assert.ok(!hearsLeaf({ x: 3, y: 15.4, z: 14 }, 8.6)); assert.ok(!hearsLeaf({ x: 0, y: 0, z: 44 }, 0))
  for (const a of stops) for (const b of stops) if (a !== b) assert.ok(!hearsLeaf({ x: 0, y: a.y, z: 12 }, b.y), `${a.id} ${b.id}`)
  assert.equal(ofMoment({ k: 'gate', open: true, part: 'go', y: 0 }), null); assert.equal(ofMoment({ k: 'gate', open: true, part: 'end', y: 0 }), 'gate')
})
test('the sound itself: only as it comes to rest, never too loud, silent at its end; while it runs over the stroke of the gong nothing rattles', () => {
  for (const open of [true, false]) for (const [d, top] of [[leafRests(24000, open), 0.8]] as const) { let p = 0; for (const v of d) { assert.ok(Number.isFinite(v)); p = Math.max(p, Math.abs(v)) } assert.ok(p <= top + 1e-6 && p > top * 0.8, String(p)); assert.ok(Math.abs(d[d.length - 1]) < 1e-3) }
  // one knock and its ring: after the first tenths of a second it only dies away
  const d = leafRests(24000, true), part = (a: number, b: number) => { let s = 0; for (let i = Math.floor(a * 24000); i < b * 24000; i++) s += d[i] ** 2; return s / (b - a) }; assert.ok(part(0, 0.3) > part(0.3, 0.6) && part(0.3, 0.6) > part(0.6, 0.9) && part(0.6, 0.9) > part(0.9, 1.2))
})
