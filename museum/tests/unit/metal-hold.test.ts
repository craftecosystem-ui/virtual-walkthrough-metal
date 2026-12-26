import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { mayFetch } from '../../src/metal/engine/hold'

/** A visitor stands still; one room behind is in no sight, and with it the budget is full. How often is it fetched in fifty rounds? */
function fetched(may: typeof mayFetch, seen = false) {
  const most = 900, rest = 700, room = 250; let here = true, freed = 0, n = 0
  for (let k = 0; k < 50; k++) { const held = rest + (here ? room : 0); if (!here && may(freed, !seen, held, most)) { here = true; freed = 0; n++ } else if (here && held >= most) { here = false; freed = room } }
  return n
}

test('a room cleared for want of memory is not fetched again at once', () => { assert.equal(fetched(mayFetch), 0) })
test('the trial sees the old rule turn in a circle', () => assert.ok(fetched(() => true) > 20))
test('a room that is seen or entered comes whatever the budget says', () => { assert.ok(mayFetch(250, false, 2000, 900)); assert.ok(fetched(mayFetch, true) > 0) })
test('a room never cleared comes ahead as before, and a cleared one once there is place', () => { assert.ok(mayFetch(0, true, 899, 900)); assert.ok(!mayFetch(250, true, 640, 900)); assert.ok(mayFetch(250, true, 500, 900)) })
test('the house asks this rule and remembers what a room gave back', () => {
  const text = readFileSync(new URL('../../src/metal/engine/house.ts', import.meta.url), 'utf8'); assert.match(text, /mayFetch\(s\.freed, ahead\(s\), held, most\)/); assert.match(text, /this\.clear\(old\); old\.freed = held - this\.held/)
})
