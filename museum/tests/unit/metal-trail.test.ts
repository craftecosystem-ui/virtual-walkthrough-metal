/** The family trail "Find the animals": what can be judged without a browser. */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { afterEach, test } from 'node:test'
import { standing } from '../../app/built'
import { en } from '../../src/metal/i18n/en'
import { LANGUAGES } from '../../src/metal/i18n/languages'
import { wordsOf, type Lang } from '../../src/metal/i18n/core'
import type { Facts } from '../../src/metal/i18n/labels'
import { hold } from '../../src/metal/sutradhar/settings'
import { offered } from '../../src/metal/sutradhar/shown'
import { BEASTS, beastOf, NAMED, NONE, present, restore } from '../../src/metal/trail/beasts'
import { PIECES } from '../../src/metal/world/collection'
import { SLOT_BY_ID } from '../../src/metal/world/plan'
import { mayPlay } from '../../src/metal/world/play'
import { roomOnly } from '../../src/metal/world/roomOnly'

const facts: Record<string, Facts> = JSON.parse(fs.readFileSync('src/metal/i18n/labels/facts.json', 'utf8')), row = (key: string, json: unknown) => ({ scope: 'museum', key, json }), work = (b: keyof typeof BEASTS) => PIECES.find((p) => p.id === BEASTS[b])!
afterEach(() => hold(undefined))

test('every animal is a work on view, in seven rooms at least', () => {
  assert.equal(NAMED.length, 8); assert.deepEqual(present(PIECES), NAMED); const there = new Set(standing(PIECES).map((p) => p.id)); assert.deepEqual(NAMED.filter((b) => !there.has(BEASTS[b])), [])
  assert.ok(new Set(NAMED.map((b) => SLOT_BY_ID[work(b).slot].zone)).size >= 7); for (const b of NAMED) assert.equal(beastOf(BEASTS[b]), b); assert.equal(beastOf('nobody'), undefined)
})
test('no sacred work, no arms, nothing from a grave and nothing that is shown in its room only', () => { for (const b of NAMED) assert.ok(mayPlay(work(b), facts[BEASTS[b]]) && !roomOnly(BEASTS[b]), b) })
test('one that cannot be seen is left out: put away, on a bare stand, or in a closed room', () => {
  assert.ok(!present(PIECES.map((p) => (p.id === BEASTS.turtle ? { ...p, held: true } : p))).includes('turtle'))
  const s = SLOT_BY_ID[work('bears').slot], was = s.bare; try { s.bare = true; assert.ok(!present(PIECES).includes('bears')) } finally { if (was === undefined) delete s.bare; else s.bare = was }
  hold([row('rooms.closed', ['copper'])]); assert.deepEqual(present(PIECES), NAMED.filter((b) => b !== 'cranes'))
})
test('the curators can take the trail away', () => { assert.ok(offered('trail')); hold([row('games.trail', false)]); assert.ok(!offered('trail')) })
test('spoiled storage is no harm', () => {
  assert.deepEqual(restore('{"on":true,"found":["stag","stag","nobody",3]}'), { on: true, found: ['stag'], last: null }); for (const s of ['{', 'null', '3', '{"found":7}', null]) assert.deepEqual(restore(s), NONE, String(s))
})
test('the trail speaks every language: each line is there, with its places for numbers and names', async () => {
  const keys = Object.keys(en).filter((k) => k.startsWith('trail.')) as (keyof typeof en)[], holes = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join(); for (const b of NAMED) assert.ok(`trail.${b}` in en, b); assert.equal(keys.length, 22)
  for (const { id } of LANGUAGES) { if (id === 'en') continue; const { text } = await wordsOf(id as Lang); for (const k of keys) { assert.ok(text[k]?.trim() && text[k] !== en[k], `${id} ${k}`); assert.equal(holes(text[k]!), holes(en[k]), `${id} ${k}`) } }
})
