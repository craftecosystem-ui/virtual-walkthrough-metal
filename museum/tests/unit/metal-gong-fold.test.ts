import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { DEFAULTS } from '../../src/metal/ui/prefs'

const card = fs.readFileSync('src/metal/ui/GongCard.tsx', 'utf8')
test('the card of the gong begins open, and the choice of folding it is kept', () => { assert.equal(DEFAULTS.folded, false); assert.match(card, /setPrefs\(\{ folded: !folded \}\)/) })
test('folded, the gong can still be struck, and the microphone does not stay on', () => {
  const small = card.slice(card.indexOf('if (folded) return ('), card.indexOf('<section ref={card} className="gc ')); assert.ok(small.length > 100); assert.match(small, /hit\(true\)/); assert.doesNotMatch(small, /GongVoice/)
  assert.match(fs.readFileSync('src/metal/ui/GongVoice.tsx', 'utf8'), /useEffect\(\(\) => stopEcho, \[\]\)/)
})

test('where the card hides its title, its first line keeps clear of the button that folds it', () => {
  const css = fs.readFileSync('src/metal/ui/GongCard.css', 'utf8'), last = css.slice(css.indexOf('/* where the card has no title'))
  for (const small of [String.raw`\.gc:not\(:hover, :focus-within, \[data-told\]\) header`, String.raw`\.gc:not\(\[data-open\]\) header`]) assert.match(last, new RegExp(`${small} \\{[^}]*padding-inline-end: 3\\dpx`))
})
