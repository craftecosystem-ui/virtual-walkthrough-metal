import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { Air, calmer, TREMBLE } from '../../src/metal/engine/keys/tremble'

const walk = (air: Air, seconds: number, pace: number, dt = 1 / 60, x = 0) => { for (let i = 0; i < Math.round(seconds / dt); i++) air.step((x += pace * dt), 1.6, 0, dt); return x }
const stand = (air: Air, seconds: number, x: number, dt = 1 / 60) => { for (let i = 0; i < Math.round(seconds / dt); i++) air.step(x, 1.6, 0, dt); return air.stirred }

test('the air is stirred at once by a walk and quite calm four seconds after it', () => {
  const air = new Air(), x = walk(air, 1, 1.4); assert.equal(air.stirred, 1); const after = [1, 1, 1, 0.9].map((s) => stand(air, s, x)); after.reduce((a, b) => { assert.ok(b < a && b > 0, after.join(' ')); return b }, 1)
  assert.ok(after[1] > 0.1 && after[1] < 0.3, after.join(' ')); assert.equal(stand(air, 0.2, x), 0)
})
test('it falls alike on a fast and on a slow machine', () => { const of = (n: number) => { let w = 1; for (let i = 0; i < n; i++) w = calmer(w, 2 / n); return w }; for (const n of [1, 20, 60, 288]) assert.ok(Math.abs(of(n) - of(2)) < 1e-9); assert.equal(calmer(1, 60), 0); assert.equal(calmer(0, 0.1), 0) })
test('a slow step stirs a little, and standing still nothing', () => { const air = new Air(); walk(air, 1, 0.3); assert.ok(Math.abs(air.stirred - 0.3) < 1e-6); assert.equal(stand(new Air(), 1, 5), 0) })
test('a jump into the room is no passing, not even after a walk elsewhere', () => {
  const air = new Air(); assert.equal(air.step(40, 1.6, 40, 1 / 60), 0, 'the first sight'); walk(air, 1, 1.4, 1 / 60, 40); assert.ok(air.stirred > 0.9)
  assert.equal(air.step(10, 1.6, -30, 1 / 60), 0, 'the jump'); assert.equal(air.step(10, 1.6, -30, 1 / 60), 0); assert.ok(air.step(10.02, 1.6, -30, 1 / 60) > 0.9, 'the first step after it counts again')
})
test('a room that was out of sight begins calm, and a stopped picture changes nothing', () => {
  const air = new Air(), x = walk(air, 1, 1.4), was = air.stirred; assert.equal(air.step(x + 1, 1.6, 0, 0), was); air.rest(); assert.equal(air.stirred, 0); assert.equal(air.step(x + 1, 1.6, 0, 1 / 60), 0)
})
test('the swing is that of the Gold Bell: same reach, same measures, no angle asked of the axis itself', () => {
  for (const t of ['smoothstep(.8,3.4,', 'air=.0025+.020*near*uVisitor.w', 'sin(time*4.6+turn*41.)', 'sin(time*6.1+turn*67.+1.7)', '(away*a+along*b*.6)*air*deep', 'atan(from.x,-from.y)']) assert.ok(TREMBLE.includes(t), t)
  const guard = TREMBLE.indexOf('if(dot(from,from)<1e-8)'); assert.ok(guard > 0 && guard < TREMBLE.indexOf('atan('))
})
test('each room keeps its own time and its own air, and both stop when nobody sees it', () => {
  const s = fs.readFileSync(new URL('../../src/metal/engine/house.ts', import.meta.url), 'utf8')
  assert.match(s, /if \(!on\) \{ p\.air\.rest\(\); continue \}/, 'a room behind the core goes on: a polished floor may still mirror it'); assert.match(s, /if \(calm\) p\.air\.rest\(\); else \{ p\.air\.step\(local\.x, local\.y, local\.z, dt\); p\.shake\.uTime\.value \+= dt \}/)
  const m = fs.readFileSync(new URL('../../src/metal/engine/metal.ts', import.meta.url), 'utf8'); assert.match(m, /\.\.\.u, \.\.\.NO_FIRE, \.\.\.light, \.\.\.shake/, "the room's time goes before the clock of the engine")
})
