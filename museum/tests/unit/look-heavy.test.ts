import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { MOST, tooMany } from '../../scripts/look/heavy.mjs'

test('no view of a ring or a bell draws more than a million triangles unless its reason is named', () => {
  assert.equal(MOST, 1000000); assert.equal(tooMany('market-door', 999999, {}), null); assert.match(tooMany('market-door', 2590753, {})!, /no reason is named/)
  const named = { 'silver-fountain': { most: 1400000, why: 'the fountain' } }; assert.equal(tooMany('silver-fountain', 1331289, named), null); assert.match(tooMany('silver-fountain', 1500000, named)!, /more than the 1400000/); assert.match(tooMany('a-b', 5, { 'a-b': { most: 2000000, why: '' } })!, /without a reason/)
  const high = { 'lamp-door': { high: 1062000, why: 'High only' } }; assert.equal(tooMany('lamp-door', 1011271, high, 'high'), null); assert.match(tooMany('lamp-door', 1100000, high, 'high')!, /more than the 1062000/); assert.match(tooMany('lamp-door', 1011271, high, 'medium')!, /no reason is named but for High/); assert.match(tooMany('lamp-door', 1011271, high)!, /no reason/); assert.match(tooMany('a-b', 5, { 'a-b': { most: 1200000, high: 1100000, why: 'x' } })!, /without a reason/)
  const views = new Set((JSON.parse(fs.readFileSync('scripts/look/views.json', 'utf8')) as { room: string; name: string }[]).map((v) => `${v.room}-${v.name}`)); for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync('scripts/look/heavy.json', 'utf8')) as Record<string, { most?: number; high?: number; why: string }>)) { assert.ok(views.has(k), k); assert.equal(tooMany(k, 0, { [k]: v }), null) }
  assert.match(fs.readFileSync('scripts/look/views.mjs', 'utf8'), /tooMany\(.*NAMED, tier\)/)
})
