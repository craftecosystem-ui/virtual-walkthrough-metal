import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BufferAttribute } from 'three'
import { drumFirst, outOfDrum } from '../../src/metal/world/drum'

test('what of a flight reaches through the skin of the great Bell comes last, and only an eye in the open air goes without it', () => {
  const at = (deg: number, r: number, y: number) => [r * Math.sin((deg * Math.PI) / 180), y, r * Math.cos((deg * Math.PI) / 180)], step = (deg: number, r: number, y: number) => [...at(deg, r - 1, y), ...at(deg + 2, r, y), ...at(deg, r, y)]
  // the strip of light 40 degrees up the flight, a step within the skin, the floor of the doorway, and a flight higher up where the Bell is wide
  const p = new BufferAttribute(new Float32Array([...step(-50, 29.3, 17.5), ...step(-50, 26.5, 17.5), ...step(0, 28, 15.4), ...step(-50, 29.65, 29.4)]), 3), q = drumFirst(p, Uint16Array.from({ length: 12 }, (_, i) => i))
  assert.deepEqual([...q.index], [3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1, 2]); assert.equal(q.within, 9)
  for (const e of [[-37.1, 17.05, 41.8], [37.1, 17.05, -41.8], [0, 17.05, 34], [45, 1.65, -36], [-30, 1.7, 45], [20, 1.7, 20]]) assert.ok(outOfDrum(e[0], e[1], e[2]), `${e} is in the open air`)
  for (const e of [[0, 17.05, 0], [2, 17.05, 23.5], [0, 17.05, 27], [1, 17.05, -29], [-20, 17.05, 12]]) assert.ok(!outOfDrum(e[0], e[1], e[2]), `${e} is not`)
})
