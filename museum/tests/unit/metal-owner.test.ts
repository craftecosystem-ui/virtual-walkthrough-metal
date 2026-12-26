import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { ownerless, saysUntold } from '../../scripts/pieces/rows.mjs'
import type { Piece } from '../../src/metal/world/collection'

const json = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8')), pieces: Piece[] = json('src/metal/world/collection.json'), facts = json('src/metal/i18n/labels/facts.json'), labels = json('src/metal/i18n/labels/en.json').works
const KEPT = ['024b32db', 'd9b3c2dd'], line = { unknown: 'The page of the 3D model does not tell the maker or the museum.' }

test('an empty holder counts as no named owner, and a work is kept without one only while its label says so', () => {
  const w = [{ id: 'a', holder: null }, { id: 'b', holder: ' ' }, { id: 'c', holder: 'Owner not named by the source.' }, { id: 'd', holder: 'A museum' }]
  assert.deepEqual([...ownerless(w, ['a'], { a: line })], ['b', 'c']); assert.throws(() => ownerless(w, ['d'], { d: line }), /has a holder now/); assert.throws(() => ownerless(w, ['x'], { x: line }), /not in the list/)
  assert.throws(() => ownerless(w, ['a'], {}), /does not say/); assert.throws(() => ownerless(w, ['a'], { a: { unknown: 'The maker is not known.' } }), /does not say/)
})
test('two works and no other stand here without a named owner', () => {
  assert.deepEqual(json('scripts/pieces/owner-untold.json'), KEPT); assert.deepEqual(pieces.filter((p) => !facts[p.id].holder?.trim()).map((p) => p.id).sort(), KEPT)
})
test('the label of both says that the museum is not told, and the visitor reads that line', () => {
  for (const id of KEPT) assert.ok(saysUntold(labels[id]), id)
  assert.match(fs.readFileSync('src/metal/ui/LabelText.tsx', 'utf8'), /part\('unknown'\)/)
})
