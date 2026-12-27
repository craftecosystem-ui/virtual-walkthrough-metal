import assert from 'node:assert/strict'
import { test } from 'node:test'
import { strikeBell, struck } from '../../src/metal/engine/carillon'
import { onMoment } from '../../src/metal/engine/events'
import { RATIO, SA } from '../../src/metal/sound/tuning'
import { bellOn, CARILLON, middleOf, OCTAVE, VOICES } from '../../src/metal/world/carillon'
import { PLAN } from '../../src/metal/world/plan'

test('eight bells from Sa to the upper Sa, each as wide as its note asks for', () => {
  assert.equal(CARILLON.length, 8); assert.deepEqual(VOICES.map((v) => SA * OCTAVE * RATIO[v]), [264, 297, 330, 352, 396, 440, 495, 528])
  CARILLON.forEach((b, i) => assert.ok(Math.abs(b.across - CARILLON[0].across / RATIO[VOICES[i]]) < 0.002, `bell ${i + 1}`))
})
test('they hang over the east half of the lip, out of reach and in sight', () => {
  const walk = PLAN.rooms.find((r) => r.id === 'lip-east')!, on = (x: number, z: number) => walk.p.reduce((c, [ax, az], i) => { const [bx, bz] = walk.p[(i + 1) % walk.p.length]; return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !c : c }, false)
  assert.equal(walk.name, 'The Carillon')
  for (const [i, { at, across }] of CARILLON.entries()) { assert.ok(on(at[0], at[2]), `bell ${i + 1}`); assert.ok(at[1] - across - walk.y > 2.2, 'nobody walks into it') }
})
test('who points at a bell from the walk means that bell, and who points past it none', () => {
  const eyes = [[62, 17.02, -8], [62, 17.02, 10], [61, 17.02, 1]] as const
  for (const e of eyes) for (let i = 0; i < 8; i++) { const m = middleOf(i), d = [m[0] - e[0], m[1] - e[1], m[2] - e[2]] as [number, number, number]; assert.equal(bellOn([...e], d)?.i, i, `bell ${i + 1} from ${e}`) }
  assert.equal(bellOn([62, 17, -8], [0, -1, 0.4]), null); assert.equal(bellOn([62, 17, -8], [0, 0, -1]), null); assert.equal(bellOn([-62, 17, 0], [1, 0.02, 0]), null, 'not across the whole museum')
})
test('a stroke is told once for each bell, and a number that is no bell is left alone', () => {
  const told: number[] = [], off = onMoment((m) => { if (m.k === 'chime') told.push(m.n) }), was = struck.strokes
  for (const n of [1, 5, 8, 0, 9, 2.5, NaN]) strikeBell(n); off(); assert.deepEqual(told, [1, 5, 8]); assert.equal(struck.strokes, was + 3); assert.equal(struck.i, 7)
})
