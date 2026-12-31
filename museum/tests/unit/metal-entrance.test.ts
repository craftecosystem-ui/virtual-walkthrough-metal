import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

test('while the entrance fades away nothing on it answers, and the keyboard goes to the museum', () => {
  const door = fs.readFileSync('src/metal/ui/Threshold.tsx', 'utf8'), app = fs.readFileSync('src/metal/ui/StoneApp.tsx', 'utf8')
  // the whole sheet and not its buttons one by one: the switch of the sound, the languages and the link to the guide take the pointer back in the style sheets
  assert.match(door, /className=\{`ui-entry\$\{state\}\$\{lettered \? '' : ' is-lettering'\}`\} inert=\{leaving \|\| undefined\}/); assert.match(door, /' is-still' : ''\}`\} leaving=\{leaving\}>/); assert.match(door, /<Shell progress=\{[^}]+\} leaving=\{leaving\} hurried=\{hurried\}>/)
  assert.match(app, /<Threshold leaving=\{!outside\} hurried=/); assert.match(app, /if \(phase === 'walk' && [^)]+\) host\.current\?\.querySelector\('canvas'\)\?\.focus\(/)
})
test('under the page “The picture was interrupted” no button of the museum stands, and no key opens anything behind it', () => {
  const app = fs.readFileSync('src/metal/ui/StoneApp.tsx', 'utf8'), from = app.indexOf('!again && <>'), to = app.indexOf('</>}\n          {again ? <Applying'); assert.ok(from > 0 && to > from)
  for (const part of ['<Hud ', '<MapCard ', '<Prompt ', '<GongCard ', '<Strike ', '<Carillon ', '<Stick ', '<Hop ', '<Inspect ', '<Drawers ', '<Film ', '<PhotoMode ']) { const at = app.indexOf(part); assert.ok(at > from && at < to, part) }
  assert.match(app, /barred\.current = !!again \|\| trouble !== 'none'/); assert.match(app, /covered\(\) \|\| barred\.current\) return/)
  // the page takes the pointer itself, or a click would fall through it onto the floor of the room
  assert.match(fs.readFileSync('src/metal/ui/stone-ui.css', 'utf8'), /:is\(\.ui-entry, \.st-applying\) \{ pointer-events: auto; \}/)
  assert.match(app, /if \(trouble !== 'none'\) return <Trouble /, 'the page with the two ways on stands alone')
})
