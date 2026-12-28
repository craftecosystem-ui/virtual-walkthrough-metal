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
test('every room is drawn: by the look of the next packing, or by the early look whose files it still has', () => {
  const y = fs.readFileSync(new URL('../../../.github/workflows/rooms.yml', import.meta.url), 'utf8'), changed = /^ {6}changed: (.+)$/m.exec(y)![1], parts = JSON.parse(/^ {6}parts: '(\[.+\])'$/m.exec(y)![1]) as string[]
  const early = Object.values(JSON.parse(fs.readFileSync(new URL('../../scripts/look/early.json', import.meta.url), 'utf8')) as Record<string, string[]>).flat(), of = (start: string) => parts.filter((p) => p.startsWith(start)).flatMap((p) => shareOf(sideOf(views, p, changed), p))
  for (const kind of ['views-changed', 'own-changed']) assert.deepEqual([...of(kind), ...early].sort(), [...rooms].sort(), kind)
  assert.deepEqual(of('own-sample').sort(), [...early].sort())
  assert.throws(() => sideOf(views, 'views-changed-1-4')); assert.throws(() => sideOf(views, 'views-same-1-2', 'fire,nowhere'))
})
test('a sample holds one view in every hall, and the gate and the way in on every storey where the gong stops', () => {
  const all = JSON.parse(fs.readFileSync(new URL('../../scripts/look/views.json', import.meta.url), 'utf8')) as { room: string; name: string; fresh?: boolean }[], every = sampleOf(all), l = every.filter((v) => !v.fresh), plan = JSON.parse(fs.readFileSync(new URL('../../src/metal/world/drawn.json', import.meta.url), 'utf8')) as { order: string[] }
  assert.deepEqual(every.filter((v) => v.fresh), all.filter((v) => v.fresh))
  for (const h of HALLS) assert.equal(l.filter((v) => v.room === h).length, 1, h)
  for (const s of plan.order) if (s !== 'crown') assert.deepEqual(l.filter((v) => v.room === `shaft-${s}`).map((v) => v.name).sort(), ['gate', 'jamb'], s)
  // a room that changed may have no view in the sample, and is named all the same
  const few = every.map((v) => v.room), left = rooms.find((r) => !few.includes(r))!; assert.ok(left); assert.deepEqual(sideOf(few, 'own-sample-1-2', left, views), few); assert.throws(() => sideOf(few, 'own-sample-1-2', 'nowhere', views))
  assert.equal(l.length, HALLS.length + 2 * (plan.order.length - 1)); assert.deepEqual(sideOf(views, 'own-sample-1-2', 'fire'), sideOf(views, 'own-same-1-2', 'fire'))
})
