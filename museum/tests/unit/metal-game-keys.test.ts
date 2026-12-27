import assert from 'node:assert/strict'
import test from 'node:test'
import { keyIn } from '../../src/metal/games/keys'

const press = (key: string, on: 'button' | 'page' | 'INPUT') => { const e = { key, stopped: false, prevented: false, target: { tagName: on === 'INPUT' ? on : 'DIV', closest: () => (on === 'button' ? {} : null) }, stopPropagation() { this.stopped = true }, preventDefault() { this.prevented = true } }; const heard: string[] = []; keyIn(e as unknown as KeyboardEvent, (k) => { heard.push(k.key); return true }, false); return { ...e, heard } }
test('a button that is reached with Tab hears Space and Enter when they are pressed, not only when they are let go', () => { for (const k of [' ', 'Enter']) { const e = press(k, 'button'); assert.equal(e.stopped, false); assert.equal(e.prevented, false); assert.deepEqual(e.heard, []) } })
test('every other key belongs to the game and not to the museum; Escape is left to the dialog', () => {
  for (const [k, on] of [[' ', 'page'], ['ArrowLeft', 'button'], ['b', 'page']] as const) { const e = press(k, on); assert.ok(e.stopped && e.prevented); assert.deepEqual(e.heard, [k]) }
  const typed = press('b', 'INPUT'); assert.ok(typed.stopped && !typed.prevented); assert.equal(press('Escape', 'page').stopped, false)
})
