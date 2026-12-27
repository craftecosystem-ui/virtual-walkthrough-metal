import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { normalizePiece } from '../../src/metal/content/check'
import { beforeWork } from '../../src/metal/world/before'
import { PIECES } from '../../src/metal/world/collection'
import { SLOTS } from '../../src/metal/world/plan'

const read = (f: string) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'), round = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180

test('a work with a front of its own is met there, and every other one where its stand faces', () => {
  let met = 0
  for (const s of SLOTS) {
    const plain = beforeWork([], s, 0.3); assert.deepEqual(beforeWork([], s, 0.3, 0), plain); assert.deepEqual(beforeWork([], s, 0.3, undefined), plain)
    for (const front of [90, -90, 135]) { assert.deepEqual(beforeWork([], s, 0.3, front), beforeWork([], { ...s, yaw: s.yaw + front }, 0.3)); const at = beforeWork([], s, 0.3, front); if (at && Math.abs(round(at[2] - 180 - s.yaw - front)) < 1e-6) met++ }
  }
  assert.ok(met > 20, `${met} places straight before a front`)
})

test('an entry may say where the front of its work is', () => {
  const p = PIECES.find((q) => q.id === 'eca69b5a')!; assert.deepEqual(Object.fromEntries(PIECES.filter((q) => q.front).map((q) => [q.id, q.front])), { '21a87af8': -90, e2668556: 100, f76efbfc: 25, eca69b5a: 135 })
  const seen = (front: unknown) => normalizePiece({ ...p, front }).front
  assert.equal(seen(135), 135); assert.equal(seen(undefined), undefined); assert.throws(() => seen(300), /between -180 and 180/)
})

test('the close view and the proof ask the same place for the front', () => {
  assert.match(read('src/metal/engine/engine.ts'), /yaw: \(this\.faces\(q\) \* Math\.PI\) \/ 180/)
  for (const f of ['scripts/look/proof.mjs', 'scripts/look/steps.mjs']) { assert.match(read(f), /e\.faces\(q\)/); assert.doesNotMatch(read(f), /q\.slot\.yaw/) }
  for (const f of ['src/metal/engine/visitor.ts', 'src/metal/ui/session.ts', 'src/metal/tour/stops.ts', 'src/metal/world/frames.ts']) assert.doesNotMatch(read(f).replace(/import .*/g, ''), /beforeWork\((?![^;\n]*\.front\))/, f)
})
