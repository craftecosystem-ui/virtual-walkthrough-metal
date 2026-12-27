import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { ownerless, saysUntold } from '../../scripts/pieces/rows.mjs'
import type { Piece } from '../../src/metal/world/collection'

const json = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8')), pieces: Piece[] = json('src/metal/world/collection.json'), facts = json('src/metal/i18n/labels/facts.json'), labels = json('src/metal/i18n/labels/en.json').works
const KEPT: string[] = [], line = { unknown: 'The page of the 3D model does not tell the maker or the museum.' }

test('an empty holder counts as no named owner, and a work is kept without one only while its label says so', () => {
  const w = [{ id: 'a', holder: null }, { id: 'b', holder: ' ' }, { id: 'c', holder: 'Owner not named by the source.' }, { id: 'd', holder: 'A museum' }]
  assert.deepEqual([...ownerless(w, ['a'], { a: line })], ['b', 'c']); assert.throws(() => ownerless(w, ['d'], { d: line }), /has a holder now/); assert.throws(() => ownerless(w, ['x'], { x: line }), /not in the list/)
  assert.throws(() => ownerless(w, ['a'], {}), /does not say/); assert.throws(() => ownerless(w, ['a'], { a: { unknown: 'The maker is not known.' } }), /does not say/)
})
test('no work stands here without a named owner', () => {
  assert.deepEqual(json('scripts/pieces/owner-untold.json'), KEPT); assert.deepEqual(pieces.filter((p) => !facts[p.id].holder?.trim()).map((p) => p.id).sort(), KEPT)
})
test('a label that says so is known by its words, and the visitor reads that line', () => {
  assert.ok(saysUntold(line)); for (const id of KEPT) assert.ok(saysUntold(labels[id]), id)
  assert.match(fs.readFileSync('src/metal/ui/LabelText.tsx', 'utf8'), /part\('unknown'\)/)
})
test('works that are not to be shown are named nowhere in what the site reads', () => {
  const no: string[] = json('scripts/pieces/refused.json'); assert.deepEqual([...no].sort(), ['024b32db', '27834259', '52a0567c', 'a0f8ccfe', 'a84c35cb', 'b18ec4cc', 'c14ac110', 'fc83df98'])
  for (const dir of ['src', 'app', 'public']) for (const f of fs.readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
    for (const id of no) assert.ok(!f.includes(id), `${dir}/${f}`)
    if (/\.(json|ts|tsx|css|svg|txt|md|html|xml)$/.test(f)) { const text = fs.readFileSync(`${dir}/${f}`, 'utf8'); for (const id of no) assert.ok(!text.includes(id), `${id} in ${dir}/${f}`) }
  }
})
