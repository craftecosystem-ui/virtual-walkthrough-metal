import assert from 'node:assert/strict'
import { test } from 'node:test'
import { waiting } from '../../scripts/deploy/pieces.mjs'
import { readContent } from '../../src/metal/content/load'
import { bundledContent, bundledPieces } from '../../src/metal/content/seed'
import { arrived, WAITING } from '../../src/metal/content/waiting'

test('a work whose files the release does not hold is told to the page, and one that lacks only its finer form is not', () => {
  assert.deepEqual(waiting({ files: {}, missing: [{ id: 'b', slot: 's', no: ['.far.glb', '.glb', '.full.glb'] }, { id: 'a', slot: 's', no: ['.full.glb'] }] }), ['b']); assert.deepEqual(waiting({ files: {} }), [])
})
test('the page neither shows it nor asks for it, whether its works come from the site or from the panel', () => {
  const l = bundledPieces(), out = l[3].id, set = WAITING as Set<string>, had = new Set(set); try {
    assert.ok(bundledContent().pieces.some((p) => p.id === out)); set.add(out); assert.equal(arrived({ id: out }), false); const c = bundledContent(); assert.ok(!c.pieces.some((p) => p.id === out)); assert.ok(c.pieces.length > 100)
    const read = readContent({ ...c, release: 3, source: 'published', pieces: l.slice(0, 8) }); assert.ok(read && read.pieces.length >= 5); assert.ok(!read.pieces.some((p) => p.id === out)); assert.ok(bundledPieces().some((p) => p.id === out), 'the panel still knows it')
  } finally { set.clear(); for (const id of had) set.add(id) }
})
