import assert from 'node:assert/strict'
import { test } from 'node:test'
import { standing } from '../../app/built'
import { normalizePiece } from '../../src/metal/content/check'
import { checkFit } from '../../src/metal/content/fit'
import { PIECES } from '../../src/metal/world/collection'
import { PLAN, PLANNED, SLOT_BY_ID } from '../../src/metal/world/plan'

const closed = PLAN.stands.find((s) => !SLOT_BY_ID[s.id])?.id, own = PIECES.find((p) => SLOT_BY_ID[p.slot])!
test('a work may be entered for a room that is not open yet: it can be saved, and no page promises it', () => {
  if (!closed) return
  const p = { ...own, slot: closed }
  assert.equal(normalizePiece({ ...p, kind: 'stone-piece' }).slot, closed); assert.deepEqual(checkFit(p, []), []); assert.deepEqual(standing([p], new Set()), []); assert.equal(standing([own], new Set()).length, 1)
})
test('a stand that the plan does not have is still refused', () => {
  assert.ok(!PLANNED.has('nowhere-1')); assert.throws(() => normalizePiece({ ...own, kind: 'stone-piece', slot: 'nowhere-1' }), /not a place/); assert.equal(checkFit({ ...own, slot: 'nowhere-1' }, [])[0].level, 'block')
})
test('the file of a work may carry an underscore in its name', () => {
  assert.equal(normalizePiece({ ...own, kind: 'stone-piece', model: '/pieces/tro-TS5253_A.near.glb' }).model, '/pieces/tro-TS5253_A.near.glb')
})
