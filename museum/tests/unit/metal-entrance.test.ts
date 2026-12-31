import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

test('while the entrance fades away nothing on it answers, and the keyboard goes to the museum', () => {
  const door = fs.readFileSync('src/metal/ui/Threshold.tsx', 'utf8'), app = fs.readFileSync('src/metal/ui/StoneApp.tsx', 'utf8')
  // the whole sheet and not its buttons one by one: the switch of the sound, the languages and the link to the guide take the pointer back in the style sheets
  assert.match(door, /className=\{`ui-entry\$\{state\}`\} inert=\{leaving \|\| undefined\}/); assert.match(door, /' is-still' : ''\}`\} leaving=\{leaving\}>/); assert.match(door, /<Shell progress=\{[^}]+\} leaving=\{leaving\} hurried=\{hurried\}>/)
  assert.match(app, /<Threshold leaving=\{!outside\} hurried=/); assert.match(app, /if \(phase === 'walk' && [^)]+\) host\.current\?\.querySelector\('canvas'\)\?\.focus\(/)
})
