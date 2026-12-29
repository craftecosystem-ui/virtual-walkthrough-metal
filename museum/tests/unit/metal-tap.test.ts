import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { spendTap, tapSpent } from '../../src/metal/ui/tap'

test('the tap that folds the row of buttons does not close the work as well, and the next one does', () => {
  for (const end of ['pointerup', 'pointercancel']) {
    const page = new EventTarget(); assert.equal(tapSpent(), false)
    spendTap(page); assert.equal(tapSpent(), true, 'until the finger is lifted'); page.dispatchEvent(new Event('pointermove')); assert.equal(tapSpent(), true)
    page.dispatchEvent(new Event(end)); assert.equal(tapSpent(), false, `free again after ${end}`)
  }
  const hud = readFileSync('src/metal/ui/Hud.tsx', 'utf8'), session = readFileSync('src/metal/ui/session.ts', 'utf8')
  assert.match(hud, /\{ spendTap\(\); fold\(\) \}/); assert.match(session, /onBeside = \(\) => \{[^\n]*!tapSpent\(\)/)
  assert.doesNotMatch(/const down = [^\n]*spendTap[^\n]*/.exec(hud)![0], /stopPropagation|preventDefault/, 'a drag that begins there still turns the work')
})
