import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BufferAttribute } from 'three'
import { amongPetals, bladesLast } from '../../src/metal/engine/blades'

/** A face of a petal `deg` degrees round the great Bell. */
const face = (deg: number, r: number, y: number) => [[deg, r, y], [deg + 1, r + 0.5, y + 0.6], [deg - 1, r, y]].flatMap(([d, q, h]) => [q * Math.sin((d * Math.PI) / 180), h, q * Math.cos((d * Math.PI) / 180)])
const three = [0, 1, 2], next = (n: number) => three.map((i) => i + 3 * n)

test('the petals of the great Bell that stand in the flights up from the Market come last, and those beside the doorways stay', () => {
  const p = new BufferAttribute(new Float32Array([...face(-60, 27.5, 17.5), ...face(-11, 27.5, 17.5), ...face(100, 28, 18), ...face(180, 28.2, 18.2)]), 3), all = Uint16Array.from({ length: 12 }, (_, i) => i), q = bladesLast('petal-gilt@core', p, all)!
  assert.deepEqual([...q.index], [...next(1), ...next(3), ...next(0), ...next(2)]); assert.equal(q.within, 6); assert.deepEqual([...all], Array.from({ length: 12 }, (_, i) => i), 'the list of the file stays as it was')
})
test('of the skin of the Bell only the band beside the stairs goes, and no other mesh is touched', () => {
  const p = new BufferAttribute(new Float32Array([...face(-60, 27.5, 17.5), ...face(-60, 29.4, 22), ...face(-60, 31.5, 17.5)]), 3), all = Uint16Array.from({ length: 9 }, (_, i) => i)
  assert.deepEqual([...bladesLast('core@core', p, all)!.index], [...next(1), ...next(2), ...next(0)]); assert.equal(bladesLast('bronze@core', p, all), null); assert.equal(bladesLast('petal-copper@gate-west', p, all), null)
})
test('an eye on the stairs or in the Bell goes without them, and every eye outside it sees the crown whole', () => {
  for (const e of [[-24.7, 16.2, 11.9], [-27.4, 18.9, 8.9], [27.4, 18.9, -8.9], [0, 17.05, 0], [1, 17.05, 23.5], [-5.8, 22.3, -27.3], [0, 22.42, -29]]) assert.ok(amongPetals(e[0], e[1], e[2]), `${e} is within`)
  // a landing, the bridges before both doors and the one above, the Hold, the ground, the bridges of the Mouth and the House, the Crown, and the gong on its way
  for (const e of [[-37.1, 17.05, 41.8], [0, 17.05, 28], [1, 17.05, -34], [0, 22.42, -34], [45, 1.65, -36], [0, 1.65, 60], [0, 1.65, 27], [0, 10.2, 27], [30, 24.6, 2], [0, 62, 0]]) assert.ok(!amongPetals(e[0], e[1], e[2]), `${e} is not`)
})
test('the house leaves them out by where the eye stands, in every form of the Outside', () => {
  const house = readFileSync(new URL('../../src/metal/engine/house.ts', import.meta.url), 'utf8')
  assert.ok(house.includes("if (s.id === 'outside') this.throughDrum(place, o, true)")); assert.ok(house.includes('const among = amongPetals(eye.x, eye.y, eye.z); for (const t of p.blades) t.g.setDrawRange(0, among ? t.within : Infinity)'))
})
