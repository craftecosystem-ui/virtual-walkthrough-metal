import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { LATEST, waitsFor } from '../../src/metal/ui/letters'

test('the opening page waits for the letters of a language once, and never for ever', () => {
  const first = new Map<string, number>(); assert.equal(waitsFor('ne', 1000, first), LATEST); assert.equal(waitsFor('ne', 4000, first), LATEST - 3000, 'the page that takes over goes on with the same wait'); assert.equal(waitsFor('ne', 60000, first), 0); assert.equal(waitsFor('ta', 60000, first), LATEST)
})
test('while the letters are on their way the lines are laid out unseen, and rise when they are here', () => {
  const page = fs.readFileSync('src/metal/ui/Threshold.tsx', 'utf8'), css = fs.readFileSync('src/metal/ui/entry.css', 'utf8'); assert.match(page, /useLetters\(lang, inner\)/); assert.match(css, /\.ui-entry\.is-lettering \.ui-entry__inner \{ opacity: 0; animation: none; \}/); assert.doesNotMatch(css, /is-lettering[^}]*(?:display|visibility)/, 'what is not laid out asks for no letters')
})
