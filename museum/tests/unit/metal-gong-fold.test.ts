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

test('neither the button that folds the card nor its disc moves when the mouse comes to the small card: it only grows downwards', () => {
  const css = fs.readFileSync('src/metal/ui/GongCard.css', 'utf8'), grown = css.split('\n').filter((l) => /\.gc:(is|not)\(:hover/.test(l)); assert.ok(grown.length > 0)
  // what changes with the mouse is only whether the floors, the voice and the switch are shown
  for (const l of grown) assert.doesNotMatch(l, /\.gc:(is|not)\(:hover[^{]*(header|gc-strike|gc-turn|h2)|\.gc:(is|not)\(:hover[^ ]*[^ ]* \{/)
  assert.match(css, /margin-block: 0 auto; max-height: var\(--room\)/); assert.match(css, /\.gf \{ top: var\(--head\); translate: none; \}/); assert.ok(css.indexOf('.gf { top: var(--head)') > css.indexOf('.gf { position: fixed'), 'the later rule wins'); assert.match(css, /\.gc header p \{ min-height: 0; padding-inline-end: 30px; \}/)
})

test('with the floors unfolded on a phone, the button that folds the card has a row of its own', () => {
  assert.match(fs.readFileSync('src/metal/ui/GongCard.css', 'utf8'), /\.gc\[data-open\]::before \{ content: ''; grid-area: 1 \/ 2; height: 36px; \}/)
})
