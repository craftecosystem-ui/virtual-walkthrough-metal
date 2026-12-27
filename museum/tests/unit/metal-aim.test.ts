import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import sizes from '../../src/metal/content/dims.json'
import { sizeOf } from '../../src/metal/engine/keys/pose'
import { beforeWork } from '../../src/metal/world/before'
import { PIECES } from '../../src/metal/world/collection'
import { SLOT_BY_ID, raise } from '../../src/metal/world/plan'

const POSE = [[0.870356, 0, 0.492424], [0.492424, 0, -0.870356], [0, 1, 0]]

test('who is sent to a work set upright looks at the middle of it, not of the scan that lies', () => {
  const s = SLOT_BY_ID['brass-3'], was = { ...s }, p = PIECES.find((q) => q.slot === s.id)!, d = (sizes as unknown as Record<string, { w: number; h: number; d: number }>)[p.id]
  raise(s.id, 1, undefined, undefined, undefined, { pose: POSE }); const tall = sizeOf(d.w, d.h, d.d, { pose: s.pose })[1]; assert.ok(tall > 4 * p.height, `${tall} m upright, ${p.height} m lying`)
  const at = beforeWork([], s, tall); assert.ok(at); const far = Math.hypot(at[0] - s.x, at[1] - s.z), hit = at[4] + 1.66 + far * Math.tan((at[3] * Math.PI) / 180); assert.ok(Math.abs(hit - (s.y + tall / 2)) < 0.01, `looks at ${hit}, the middle is ${s.y + tall / 2}`)
  for (const k of ['pose', 'shift', 'tilt'] as const) delete s[k]; Object.assign(s, was)
})

test('the way to a work from a list or a link asks for the height it stands with', () => {
  assert.match(readFileSync(new URL('../../src/metal/ui/session.ts', import.meta.url), 'utf8'), /beforeWork\(engine!\.obstacles\(\), s, engine!\.placed\.get\(id\)\?\.tall \?\? p\.height, p\.front\)/)
})
