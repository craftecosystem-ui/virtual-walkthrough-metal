import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { apartOf, cellsIn, gridOf, gridSliced, namesFrom, namesFile, namesOf, type Beam } from '../../src/metal/engine/beams'
import type { Question } from '../../src/metal/engine/gathering'

const beams: Beam[] = Array.from({ length: 12 }, (_, i) => ({ at: [i % 4, 3, i / 3], to: [i % 3, 0, i / 4], power: [90, 60, 30], ...(i % 3 ? { cone: 30 + i, blend: 0.4 } : { size: [2, 0.2], spread: 60 + i }) })), box = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(6, 3, 5))
const same = (a: Awaited<ReturnType<typeof gridSliced>>, b: ReturnType<typeof gridOf>) => { assert.ok(a); assert.deepEqual(a.vector.image.data, b.vector.image.data); assert.deepEqual(a.colour.image.data, b.colour.image.data); assert.deepEqual([a.low, a.per], [b.low, b.per]) }
/** A worker of the browser, on this very page: what is sent goes through the same copying as there. */
class Hand { static all: Hand[] = []; static dumb = false; onmessage: ((e: { data: unknown }) => void) | null = null; onerror: (() => void) | null = null; gone = false; constructor() { Hand.all.push(this) } terminate() { this.gone = true }
  postMessage(q: Question & { n: number }) { const data = structuredClone(q); if (Hand.dumb) { setTimeout(() => this.onerror?.(), 0); return } void work.then((ask) => ask(data, (a) => this.onmessage?.({ data: a }))) } }
const work = (async () => { const self = { onmessage: null as ((e: { data: unknown }) => void) | null, postMessage: (_: unknown) => {} }; Object.assign(globalThis, { self }); await import('../../src/metal/engine/gathered.worker'); const on = self.onmessage!; return (data: unknown, back: (a: unknown) => void) => { self.postMessage = (a) => back(structuredClone(a)); on({ data }) } })()

test('a worker reckons the very same light as the page, and the page does nothing meanwhile', async () => {
  await work; Object.assign(globalThis, { Worker: Hand }); const { Gathering } = await import('../../src/metal/engine/gathering'), g = new Gathering(), named = namesOf(beams, box, (n, c) => (n + c) % 3 > 0), seen = apartOf(beams, box, namesFrom(namesFile(named).buffer as ArrayBuffer))!.seen; assert.ok(seen)
  const plain = await g.make({ beams, box }), whom = await g.make({ beams, box, even: true, named: { who: seen.who, more: seen.more } }), [X, Y, Z] = cellsIn(box).cells
  assert.deepEqual(plain!.cells, [X, Y, Z]); assert.deepEqual(plain!.vector, gridOf(beams, box).vector.image.data); assert.deepEqual(whom!.vector, gridOf(beams, box, undefined, true, seen).vector.image.data); assert.notDeepEqual(whom!.vector, plain!.vector); assert.equal(Hand.all.length, 1, 'one is enough')
  Hand.dumb = true; assert.equal(await g.make({ beams, box }), null, 'one that breaks leaves nobody waiting'); assert.ok(Hand.all[0].gone); assert.equal(await g.make({ beams, box }), null)
})
test('where there is no worker the page makes the grid itself', async () => { same(await gridSliced(async () => {}, () => false, () => true, beams, box), gridOf(beams, box)) })
