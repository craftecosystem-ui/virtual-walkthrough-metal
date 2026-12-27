import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { shareOf } from '../../scripts/look/share.mjs'

const views = (JSON.parse(fs.readFileSync(new URL('../../scripts/look/views.json', import.meta.url), 'utf8')) as { room: string }[]).map((v) => v.room), rooms = [...new Set(views)]
test('the shares of a look hold every room once, each with about as many views', () => {
  assert.deepEqual(shareOf(views), rooms); assert.deepEqual(shareOf(views, 'views'), rooms)
  for (const n of [2, 3]) {
    const l = Array.from({ length: n }, (_, i) => shareOf(views, `views-${i + 1}-${n}`)), size = l.map((s) => views.filter((v) => s.includes(v)).length)
    assert.deepEqual(l.flat().sort(), [...rooms].sort()); assert.ok(Math.max(...size) - Math.min(...size) < views.length / n / 3, size.join(', '))
  }
  assert.throws(() => shareOf(views, 'views-4-3'))
})
