import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { apartOf, gridOf, namesFrom, namesFile, namesOf, type Beam, type Grid } from '../../src/metal/engine/beams'
import { flat, lists } from '../../src/metal/engine/cells'
import { firstOf, Gathering, gridSliced, PATIENCE } from '../../src/metal/engine/gathering'

const beams: Beam[] = Array.from({ length: 12 }, (_, i) => ({ at: [i % 4, 3, i / 3], to: [i % 3, 0, i / 4], power: [90, 60, 30], ...(i % 3 ? { cone: 30 + i, blend: 0.4 } : { size: [2, 0.2], spread: 60 + i }) })), box = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(6, 3, 5))
const looks = (t: THREE.Data3DTexture) => [t.type, t.format, t.minFilter, t.magFilter, t.wrapS, t.wrapT, t.wrapR, t.unpackAlignment, t.version, t.internalFormat, t.colorSpace, t.generateMipmaps, t.flipY, t.image.width, t.image.height, t.image.depth]
const same = (a: Grid | null, b: Grid) => { assert.ok(a); for (const k of ['vector', 'colour'] as const) { assert.deepEqual(a[k].image.data, b[k].image.data); assert.deepEqual(looks(a[k]), looks(b[k])) } assert.deepEqual([a.low, a.per], [b.low, b.per]) }
const rest = async () => {}, no = () => false, turn = () => new Promise((r) => setTimeout(r, 5))
/** A worker of the browser, on this very page: what is sent goes through the same copying as there. */
let run: ((q: unknown, back: (a: unknown) => void) => void) | null = null
class Hand { static all: Hand[] = []; static dumb = false; static mute = false; onmessage: ((e: { data: unknown }) => void) | null = null; onerror: (() => void) | null = null; gone = false; constructor() { Hand.all.push(this); if (!Hand.mute) setTimeout(() => this.onmessage?.({ data: { up: true } }), 0) } terminate() { this.gone = true }
  postMessage(q: unknown, give: Transferable[]) { const data = structuredClone(q, { transfer: give }); setTimeout(() => (Hand.dumb ? this.onerror?.() : run!(data, (a) => this.onmessage?.({ data: a }))), 0) } }

test('the lamps of the cells come out of their rows as they went in', () => { for (const l of [[], [[]], [[3, 1], [], [], [1022], [2, 0, 5], []]]) assert.deepEqual(lists(flat(l)), l) })
test('where there is no worker the page makes the grid itself, and nothing for a room nobody wants', async () => { same(await gridSliced(async () => {}, () => false, () => true, beams, box), gridOf(beams, box)); assert.equal(await gridSliced(async () => {}, () => true, () => true, beams, box), null) })
test('a worker makes the very same grid as the page, and one that breaks leaves nobody waiting', async () => {
  const self = { onmessage: null as ((e: { data: unknown }) => void) | null, postMessage: (_: unknown) => {} }; Object.assign(globalThis, { self }); await import('../../src/metal/engine/gathered.worker'); const on = self.onmessage!; run = (data, back) => { self.postMessage = (a) => back(structuredClone(a)); on({ data }) }
  Object.assign(globalThis, { Worker: Hand }); const g = new Gathering(); assert.equal(await g.make(beams, box), null, 'it has not said yet that it runs'); await turn(); const seen = apartOf(beams, box, namesFrom(namesFile(namesOf(beams, box, (n, c) => (n + c) % 3 > 0)).buffer as ArrayBuffer))!.seen; assert.ok(seen?.some((l) => l.length))
  const [plain, whom] = await Promise.all([g.make(beams, box), g.make(beams, box, 0.5, true, seen)]); same(plain, gridOf(beams, box)); same(whom, gridOf(beams, box, 0.5, true, seen)); assert.notDeepEqual(whom!.vector.image.data, plain!.vector.image.data); assert.equal(Hand.all.length, 1, 'one is enough')
  Hand.dumb = true; assert.deepEqual(await Promise.all([g.make(beams, box), g.make(beams, box)]), [null, null]); assert.ok(Hand.all[0].gone); assert.equal(await g.make(beams, box), null); assert.equal(Hand.all.length, 1)
  Hand.dumb = false; const b = new Gathering(); b.begin(); await turn(); Hand.all[1].onmessage!({ data: { down: 'broken' } }); assert.ok(Hand.all[1].gone, 'one that says it broke is not asked again'); assert.equal(await b.make(beams, box), null); assert.equal(Hand.all.length, 2)
  Hand.mute = true; const m = new Gathering(); m.begin(); await turn(); const from = performance.now(); same(await firstOf(m, rest, no, no, beams, box), gridOf(beams, box)); assert.ok(performance.now() - from < PATIENCE, 'one that stops while it loads is waited for by nobody')
})
test('a worker that lets one wait: the page begins by itself, and whichever is done first counts', async () => {
  const grid = gridOf(beams, box), from = performance.now(); same(await firstOf({ make: () => new Promise(() => {}) }, rest, no, no, beams, box), grid); const took = performance.now() - from; assert.ok(took >= PATIENCE - 20 && took < PATIENCE + 3000, String(took))
  // the page is slow here: it rests until the worker has answered
  let give: (g: Grid) => void = () => {}, rests = 0; const late = gridOf(beams, box), got = await firstOf({ make: () => new Promise((r) => { give = r }) }, async () => { rests++; give(late); await turn() }, no, no, Array.from({ length: 400 }, () => beams).flat(), new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(24, 12, 24))); assert.equal(got, late); assert.equal(rests, 1)
  assert.equal(await firstOf({ make: async () => gridOf(beams, box) }, rest, () => true, no, beams, box), null, 'nobody wants it any more')
})
