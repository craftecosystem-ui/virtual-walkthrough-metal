import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import type { Facts } from '../../src/metal/i18n/labels'
import type { Piece } from '../../src/metal/world/collection'
import { mayPlay } from '../../src/metal/world/play'

const free = { sacred: false, weapon: false, grave: false }, json = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'))
test('a work that is told to be none of these may appear in a game', () => assert.ok(mayPlay({}, free)))
test('sacred works, arms, things from graves and marked works never appear in a game', () => {
  assert.ok(!mayPlay({ sacred: true }, free)); for (const k of ['sacred', 'weapon', 'grave']) assert.ok(!mayPlay({}, { ...free, [k]: true }), k); assert.ok(!mayPlay({}, { ...free, game: false }))
})
test('what is not told counts as no', () => {
  assert.ok(!mayPlay({}, null)); for (const k of ['sacred', 'weapon', 'grave'] as const) { const f: Partial<typeof free> = { ...free }; delete f[k]; assert.ok(!mayPlay({}, f), k) }
})
test('no sacred work of the collection may play, whatever its facts say', () => {
  const pieces: Piece[] = json('src/metal/world/collection.json'), facts: Record<string, Facts> = json('src/metal/i18n/labels/facts.json'), sacred = pieces.filter((p) => p.sacred)
  assert.ok(sacred.length > 30); for (const p of sacred) { assert.ok(!mayPlay(p, facts[p.id]), p.id); assert.ok(!mayPlay(p, { ...facts[p.id], ...free }), p.id) }
})
test('the import hands on what decides it', () => assert.match(fs.readFileSync('scripts/words/labels.mjs', 'utf8'), /\['sacred', 'weapon', 'grave'\]/))
