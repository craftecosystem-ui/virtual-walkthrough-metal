import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Held, sillGates } from '../../src/metal/engine/held'
import { LAYOUT } from '../../src/metal/world/plan'
import { mayFetch, tight } from '../../src/metal/engine/hold'

/** A visitor stands still; one room behind is in no sight, and with it the budget is full. How often is it fetched in fifty rounds? */
function fetched(may: typeof mayFetch, seen = false) {
  const most = 900, rest = 700, room = 250; let here = true, freed = 0, n = 0
  for (let k = 0; k < 50; k++) { const held = rest + (here ? room : 0); if (!here && may(freed, !seen, held, most)) { here = true; freed = 0; n++ } else if (here && held >= most) { here = false; freed = room } }
  return n
}

test('a room cleared for want of memory is not fetched again at once', () => { assert.equal(fetched(mayFetch), 0) })
test('the trial sees the old rule turn in a circle', () => assert.ok(fetched(() => true) > 20))
test('a room that is seen or entered comes whatever the budget says', () => { assert.ok(mayFetch(250, false, 2000, 900)); assert.ok(fetched(mayFetch, true) > 0) })
const MB = 1048576
test('a room nobody has seen yet comes ahead only while there is place for it', () => { assert.ok(mayFetch(0, true, 400 * MB, 520 * MB)); assert.ok(!mayFetch(0, true, 480 * MB, 520 * MB)); assert.ok(mayFetch(0, false, 1472 * MB, 520 * MB), 'one that is seen comes all the same') })
test('before that place is gone the oldest makes room, so that the next ones can still come ahead', () => { for (let held = 0; held < 1500 * MB; held += 8 * MB) assert.equal(tight(held, 520 * MB), !mayFetch(0, true, held, 520 * MB)) })
test('a cleared one comes once there is place', () => { assert.ok(!mayFetch(250, true, 640, 900)); assert.ok(mayFetch(250, true, 500, 900)) })
test('the house asks this rule and remembers what a room gave back', () => {
  const text = readFileSync(new URL('../../src/metal/engine/house.ts', import.meta.url), 'utf8'); assert.match(text, /mayFetch\(this\.cost\(s\), ahead\(s\) && !held_\(s\), held \+ promised, most\)/); assert.match(text, /cost\(s: Suite\) \{ return s\.freed \|\| \(this\.farBell\(s\) \? LIGHT_BELL : likely\(s\.info\.bytes\?\.first\)\) \}/); assert.match(text, /this\.clear\(old\); old\.freed = held - this\.held/)
})
test('the gong leaves while somebody is held before the open sill of a hall, and never while they stand on the sill or in an open gate', () => {
  for (const g of sillGates(LAYOUT.doors)) {
    const at = (k: number) => ({ x: g.at[0] + g.out[0] * k, y: g.floor, z: g.at[1] + g.out[1] * k }), held = new Held(); let shut = true; const step = (t: number) => held.step(t, (id) => shut && id === g.to, () => false, () => 0, 0, false, () => true)
    step(0); assert.ok(held.shut(g.to), g.to); for (const k of [-0.05, -0.31, -1]) assert.ok(held.heldBefore(at(k)), `${g.to}, ${k}`); for (const k of [0.01, 0.4, 1]) assert.ok(!held.heldBefore(at(k)), `${g.to}: on the sill, ${k}`); assert.ok(!held.heldBefore({ ...at(-0.3), y: g.floor + 6 }))
    shut = false; step(100); assert.ok(!held.heldBefore(at(-0.31)), 'nobody is held')
  }
})
