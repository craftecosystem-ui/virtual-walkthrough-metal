import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { House } from '../../src/metal/engine/house'
import { Picture, Pictures } from '../../src/metal/engine/light'

/* What is too coarse right beside the visitor comes before the first pictures of another room, but never while nothing is seen: then the room one waits for goes first. */
const files = (name: string) => ({ w: 2048, h: 2048, steps: [[2, `${name}-2`], [1, `${name}-1`], [0, `${name}-0`]] as [number, string][] })
const picture = (name: string, more: Partial<Picture>) => Object.assign(new Picture(files(name), 'skin', new THREE.Texture()), more)
function queue(quick: boolean, list: Picture[]) {
  const asked: string[] = [], q = Object.create(Pictures.prototype) as Pictures
  Object.assign(q, { all: new Map(list.map((p) => [p.url, p])), busy: 0, quick_: quick, helpers: { most: 4, pressed: false }, walks: false, bring(this: { busy: number }, p: Picture) { p.busy = true; this.busy++; asked.push(p.url) } }); return { q, asked }
}
const coming = (n: number) => Array.from({ length: n }, (_, i) => picture(`gold${i}`, { urgent: true, gate: 1, want: 1, near: 5 + i }))
const wall = () => picture('wall', { top: 2, want: 0, gate: 2, near: 1.6 })

test('the wall beside the visitor goes before the first pictures of another room, even when every place is taken', () => {
  const { q, asked } = queue(false, coming(12)); q.stream(6); assert.equal(asked.length, 6); const w = wall(); (q as unknown as { all: Map<string, Picture> }).all.set(w.url, w); q.stream(6)
  assert.deepEqual(asked.slice(6), [w.url]); const again = queue(false, [...coming(3), wall()]); again.q.stream(6); assert.equal(again.asked[0], w.url)
})
test('while nothing is seen the room one waits for goes first', () => {
  const { q, asked } = queue(true, [...coming(3), wall()]); q.stream(6); assert.equal(asked[0], 'gold0-2'); assert.equal(asked.at(-1), 'wall-2')
})
test('a wall that is further off waits its turn', () => {
  const far = Object.assign(wall(), { near: 6 }), { q, asked } = queue(false, [...coming(3), far]); q.stream(6); assert.equal(asked.at(-1), far.url)
})
test('under the cover on the gong what is close by comes whole before the next room, and the reserve of what is far off does not come', () => {
  const near = Object.assign(wall(), { top: 1, plain: 1, near: 4, close: true }), far = picture('far', { top: 1, plain: 1, want: 0, gate: 2, near: 25, brief: true }), { q, asked } = queue(true, [...coming(3), far, near])
  q.stream(6); assert.equal(asked[0], near.url); assert.ok(!asked.includes(far.url)); assert.equal(asked.length, 4)
})
test('at the start on the gong a picture comes in one step, and one size smaller out of the first look', () => {
  const ahead = picture('ahead', { brief: true, plain: 1, want: 0 }), up = picture('up', { brief: true, aside: true, plain: 1, want: 0 }); assert.equal(ahead.now, 1); assert.equal(up.now, 2)
  const { q, asked } = queue(true, [Object.assign(ahead, { top: 1 }), Object.assign(up, { top: 2 })]); q.stream(6); assert.deepEqual(asked, [], 'and no more of it under the cover'); up.aside = false; q.stream(6); assert.deepEqual(asked, [up.url], 'unless one turns to it')
})
test('under the cover a room that others stand in for does not wait until no other room comes', async () => {
  const h = Object.create(House.prototype) as { whole(s: object): Promise<void>; count: number }, p = Object.assign(new Picture(files('fire'), 'skin', new THREE.Texture()), { want: 2 })
  Object.assign(h, { dead: false, count: 2, awaited: new Map([['fire', new Set(['gong'])]]), e: { hidden: true, camera: new THREE.PerspectiveCamera() } })
  const done = h.whole({ id: 'fire', info: {}, pictures: [p] }).then(() => true); setTimeout(() => { p.top = 2 }, 50)
  assert.equal(await Promise.race([done, new Promise((r) => setTimeout(() => r(false), 2000))]), true); assert.equal(h.count, 2)
})
