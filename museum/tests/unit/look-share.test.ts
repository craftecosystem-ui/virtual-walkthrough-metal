import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { HALLS, sampleOf, shareOf, sideOf } from '../../scripts/look/share.mjs'

const views = (JSON.parse(fs.readFileSync(new URL('../../scripts/look/views.json', import.meta.url), 'utf8')) as { room: string }[]).map((v) => v.room), rooms = [...new Set(views)]
test('the shares of a look hold every room once, each with about as many views', () => {
  assert.deepEqual(shareOf(views), rooms); assert.deepEqual(shareOf(views, 'views'), rooms)
  for (const n of [2, 3]) {
    const l = Array.from({ length: n }, (_, i) => shareOf(views, `views-${i + 1}-${n}`)), size = l.map((s) => views.filter((v) => s.includes(v)).length)
    assert.deepEqual(l.flat().sort(), [...rooms].sort()); assert.ok(Math.max(...size) - Math.min(...size) < views.length / n / 3, size.join(', '))
  }
  assert.throws(() => shareOf(views, 'views-4-3'))
})
test('the look of the next packing draws every room, the changed ones and the others', () => {
  const y = fs.readFileSync(new URL('../../../.github/workflows/rooms.yml', import.meta.url), 'utf8'), changed = /^ {6}changed: (.+)$/m.exec(y)![1], parts = JSON.parse(/^ {6}parts: '(\[.+\])'$/m.exec(y)![1]) as string[]
  const of = (start: string) => parts.filter((p) => p.startsWith(start)).flatMap((p) => shareOf(sideOf(views, p, changed), p)).sort()
  assert.deepEqual(of('views'), [...rooms].sort()); assert.deepEqual([...of('own'), ...of('linux-own')].sort(), [...rooms].sort())
  assert.throws(() => sideOf(views, 'views-changed-1-4')); assert.throws(() => sideOf(views, 'views-same-1-2', 'fire,nowhere'))
})
test('a sample holds one view in every hall, and the gate and the way in on every storey where the gong stops', () => {
  const all = JSON.parse(fs.readFileSync(new URL('../../scripts/look/views.json', import.meta.url), 'utf8')) as { room: string; name: string }[], l = sampleOf(all), plan = JSON.parse(fs.readFileSync(new URL('../../src/metal/world/drawn.json', import.meta.url), 'utf8')) as { order: string[] }
  for (const h of HALLS) assert.equal(l.filter((v) => v.room === h).length, 1, h)
  for (const s of plan.order) if (s !== 'crown') assert.deepEqual(l.filter((v) => v.room === `shaft-${s}`).map((v) => v.name).sort(), ['gate', 'jamb'], s)
  assert.equal(l.length, HALLS.length + 2 * (plan.order.length - 1)); assert.deepEqual(sideOf(views, 'own-sample-1-2', 'fire'), sideOf(views, 'own-same-1-2', 'fire'))
})
