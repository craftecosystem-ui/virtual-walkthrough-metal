import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LANGS, load } from '../../src/metal/i18n/core'
import { PIECES } from '../../src/metal/world/collection'
import { PARTS, partOf } from '../../src/metal/world/gathering'

const at = (place: string) => partOf({ place })
test('the list of works has two parts: India and its neighbours, and the rest of the world', () => {
  for (const p of ['Hampi, Karnataka, India', 'Bhaktapur, Nepal', 'Central Tibet', 'Kashmir, India', "Mint of Pushkalavati, in today's Pakistan", 'Indo-Greek kingdom', 'Dhaka, Bangladesh', 'Kandy, Sri Lanka', 'Thimphu, Bhutan']) assert.equal(at(p), 'india', p)
  for (const p of ['Java, Indonesia', 'Indiana, United States', 'China', 'Cyprus', 'Kraków, Poland', 'Ballarat, Australia']) assert.equal(at(p), 'world', p)
})
test('a work whose place is not told stands in neither, only among all; every other one stands in one of them by its own entry', () => {
  assert.equal(at(''), null); assert.equal(partOf({ place: 'India', license: 'Workshop' }), null)
  for (const p of PIECES) if (p.license !== 'Workshop') assert.equal(partOf(p) === null, !p.place, `${p.id} ${p.place}`)
  for (const g of PARTS) assert.ok(PIECES.some((p) => partOf(p) === g), g)
})
test('the row speaks every language', async () => {
  for (const { id: l } of LANGS) { const { t } = await load(l); for (const k of ['works.from', 'works.all', ...PARTS.map((g) => `works.${g}` as const)] as const) assert.ok(t(k).trim() && t(k) !== k, `${l} ${k}`) }
})
