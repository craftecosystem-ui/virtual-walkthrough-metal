import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { LANGS, load } from '../../src/metal/i18n/core'
import type { Key } from '../../src/metal/i18n/en'
import { SETTINGS } from '../../src/metal/sutradhar/lines'
import { BELLS } from '../../src/metal/ui/plan2d'
import { onBell, widthOf } from '../../src/metal/ui/planNames'
import { DEFAULTS, readView } from '../../src/metal/ui/prefs'

const src = (f: string) => readFileSync(`src/metal/${f}`, 'utf8')
test('the dial is the map one meets first, and what was chosen is kept', () => {
  assert.equal(DEFAULTS.map, 'dial'); assert.equal(DEFAULTS.hand, 'dial'); assert.equal(SETTINGS.map.fields.view.built, 'dial'); const v = SETTINGS.map.fields.view; assert.deepEqual('options' in v ? (v.options as readonly (readonly [string, string])[]).map((o) => o[0]) : [], ['dial', 'plan', 'near'])
  assert.deepEqual(readView({}), {}); assert.deepEqual(readView({ map: 'whole' }), {}, 'the whole map of before is the dial now'); assert.deepEqual(readView({ map: 'round' }), { map: 'near' })
  assert.deepEqual(readView({ map: 'plan', hand: 'plan' }), { map: 'plan', hand: 'plan' }); assert.deepEqual(readView({ map: 'near', hand: 'plan' }), { map: 'near', hand: 'plan' }, 'near stays in the hand chosen last'); assert.deepEqual(readView({ map: 7, hand: 'x' }), {})
})
test('the same three views stand on the card, in the menu, in the settings and in the full plan', () => {
  assert.match(src('ui/MapSwitch.tsx'), /map === 'near' \? \{\} : \{ hand: map \}/); assert.match(src('ui/Map.tsx'), /<CardSwitch \/>/); assert.match(src('ui/Map.tsx'), /<ViewChoice \/>/); assert.match(src('ui/Menus.tsx'), /MapPart = \(\) => <ViewChoice card \/>/); assert.match(src('ui/Help.tsx'), /<ViewChoice card \/>/)
})
test('each view has a name of its own in every language', async () => {
  for (const { id } of LANGS) { const { t } = await load(id), n = (['map.dial', 'map.plan', 'map.near', 'map.button'] as const).map((k) => t(k)); assert.equal(new Set(n).size, 4, `${id}: ${n}`); assert.ok(n.every((s) => s.length <= 22), `${id}: ${n}`) }
})
test('no two names of the bells meet across the middle line of the dial, in any language, and none is lost', async () => {
  for (const { id } of LANGS) { const { t } = await load(id); for (const size of [5.5, 4.55]) for (const b of BELLS) {
    const name = t(`map.short.${b.id}` as Key), n = onBell(name, b.x, size); assert.ok(n.lines.every((l) => widthOf(l, n.size) <= Math.abs(b.x) * 1.95), `${id} ${b.id}`)
    assert.equal(n.lines.join('').replace(/\s/g, ''), name.replace(/\s/g, '')); assert.ok(n.size > size * 0.6, `${id} ${b.id} ${n.size}`)
  } }
})
