import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
// @ts-expect-error a plain script without types
import { due, moved } from '../../scripts/deploy/measures.mjs'
// @ts-expect-error a plain script without types
import { stale } from '../../scripts/deploy/gather.mjs'

const read = (f: string) => JSON.parse(fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8')), list = read('scripts/deploy/sources.json'), waiting: Record<string, Record<string, { h: number }>> = read('scripts/deploy/measures.json'), dims = read('src/metal/content/dims.json'), pieces: { id: string; height: number }[] = read('src/metal/world/collection.json')
test('measures switch in the commit that enters their file', () => {
  assert.deepEqual(due(list, waiting), [], 'run node scripts/deploy/measures.mjs')
  for (const [zip, l] of Object.entries(waiting)) { assert.ok(!zip.includes('-draw'), zip); for (const id of Object.keys(l)) { assert.ok(pieces.some((p) => p.id === id), id); assert.ok(dims[id], id) } }
})
test('entering an archive moves its measures and no others, and the last archive counts', () => {
  const p = [{ id: 'a', height: 1, real: 1 }, { id: 'b', height: 1, real: 1 }], d = { a: { h: 1, points: [[0]] }, b: { h: 1 } }, w = { 'x-1.zip': { a: { h: 2 }, b: { h: 2 } }, 'x-2.zip': { a: { h: 3 } }, 'x-3.zip': { b: { h: 9 } } }
  const r = moved({ works: [{ zip: 'x-1.zip', without: { 'b.glb': 'not good' } }, { zip: 'x-2-check-open.zip' }] }, w, d, p)
  assert.deepEqual(r.dims, { a: { h: 3, points: [[0]] }, b: { h: 1 } }); assert.deepEqual(r.pieces, [{ id: 'a', height: 3, real: 3 }, { id: 'b', height: 1, real: 1 }]); assert.deepEqual(Object.keys(r.waiting), ['x-3.zip'])
})
test('a file that came under another name than expected is found by its size', () => {
  const p = ['a', 'b', 'c'].map((id) => ({ id, model: `/pieces/${id}` })), d = { a: { bytes: 5 }, b: { bytes: 6 }, c: { bytes: 7 } }
  assert.deepEqual(stale(p, d, { 'a.glb': 5, 'b.glb': 9, 'b.far.glb': 1 }), [{ id: 'b', is: 9, told: 6 }])
})
