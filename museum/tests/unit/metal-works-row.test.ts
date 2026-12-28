import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pageWords } from '../../app/landing/words'
import { LANGS, fill, load } from '../../src/metal/i18n/core'
import { PIECES } from '../../src/metal/world/collection'
import { PARTS, partOf } from '../../src/metal/world/gathering'

const at = (place: string) => partOf({ place })
test('the list of works tells India and its neighbours from the rest of the world', () => {
  for (const p of ['Hampi, Karnataka, India', 'Bhaktapur, Nepal', 'Central Tibet', 'Kashmir, India', "Mint of Pushkalavati, in today's Pakistan", 'Indo-Greek kingdom', 'Dhaka, Bangladesh', 'Kandy, Sri Lanka', 'Thimphu, Bhutan']) assert.equal(at(p), 'india', p)
  for (const p of ['Java, Indonesia', 'Indiana, United States', 'China', 'Cyprus', 'Kraków, Poland', 'Ballarat, Australia']) assert.equal(at(p), 'world', p)
})
test('a work whose place is not told has a part of its own, every other one stands by its own entry, and the three parts are all works', () => {
  assert.equal(at(''), 'untold'); assert.equal(partOf({ place: 'India', license: 'Workshop' }), null)
  for (const p of PIECES) if (p.license !== 'Workshop') assert.equal(partOf(p) === 'untold', !p.place, `${p.id} ${p.place}`)
  const many = PARTS.map((g) => PIECES.filter((p) => partOf(p) === g).length); assert.ok(many.every((n) => n > 0), many.join()); assert.equal(many.reduce((a, n) => a + n, 0), PIECES.length)
})
test('the row speaks every language', async () => {
  for (const { id: l } of LANGS) { const { t } = await load(l); for (const k of ['works.from', 'works.all', 'count.nature1', 'count.nature', ...PARTS.map((g) => `works.${g}` as const)] as const) assert.ok(t(k).trim() && t(k) !== k, `${l} ${k}`) }
})
test('the list counts ore and native metal in the words of the home page', async () => {
  for (const { id: l } of LANGS) { const { t } = await load(l), said = t('count.nature', { n: 6 }), home = fill((await pageWords(l)).facts.nature!, { n: 6 }, l); /* in Malayalam the word for "and" is also the ending of the last one */ if (l !== 'ml') assert.ok(home.endsWith(said) && home.length > said.length, `${l}: ${home} / ${said}`) }
})
