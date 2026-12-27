import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LANGS, load } from '../../src/metal/i18n/core'
import { en } from '../../src/metal/i18n/en'
import { MAP_STYLE } from '../../src/metal/ui/mapStyle'
import { ARROW, beneath, fewNamesOn, HIGH, layOf, namesOn, near, on, PAPER, wallsOn, WIDE } from '../../src/metal/ui/paper2d'
import { GROUND, PLACES, RIM } from '../../src/metal/ui/plan2d'
import { LEAD, meet, widthOf } from '../../src/metal/ui/planNames'
import { gatheringOf } from '../../src/metal/world/gathering'
import { NAMES, PLAN, type ZoneId } from '../../src/metal/world/plan'

const FLOORS = RIM.map((f) => f.id)
test('the map is on paper, and every room of every floor is on its sheet', () => {
  assert.equal(MAP_STYLE, 'paper')
  for (const id of FLOORS) {
    assert.deepEqual(PAPER[id].zones.map((z) => z.place), PLACES[id]); assert.ok(PAPER[id].zones.every((z) => /^M[\d.-]/.test(z.d) && !/NaN|undefined/.test(z.d)), id)
    for (const p of PLACES[id]) for (const r of p.rings) for (const [x, z] of r) { const [a, b] = on(layOf(id), x, z); assert.ok(a > 1 && a < WIDE - 1 && b > 1 && b < HIGH - 1, `${id} ${p.id}`) }
  }
  assert.equal(beneath(GROUND).length + beneath('fire').length, 0); assert.ok(beneath('house').length > 8, 'the bells lie pale under a storey')
})
test('the storeys are drawn to one scale, so that the bell grows narrower upwards', () => { assert.equal(new Set(FLOORS.filter((f) => f !== GROUND).map((f) => layOf(f).k)).size, 1); assert.ok(layOf(GROUND).k < layOf('fire').k) })
test('the switch names the floor that is shown between its neighbours, and always the visitor\'s own', () => {
  for (const shown of FLOORS) for (const here of FLOORS) {
    const rows = near(shown, here), ids = rows.map((r) => r.id), at = ids.map((i) => FLOORS.indexOf(i)); assert.ok(ids.includes(shown) && ids.includes(here) && rows.length >= 3 && rows.length <= 4); assert.deepEqual(at, [...at].sort((a, b) => a - b), 'from the crown down')
    const i = FLOORS.indexOf(shown); for (const k of [i - 1, i + 1]) if (FLOORS[k]) assert.ok(ids.includes(FLOORS[k]), 'every floor is reached step by step')
  }
  assert.deepEqual(near('body', 'body'), [{ id: 'sky', way: 'up' }, { id: 'body' }, { id: 'voice', way: 'down' }]); assert.deepEqual(near('crown', 'crown').map((r) => r.way), [undefined, undefined, 'down']); assert.deepEqual(near('fire', 'fire').map((r) => r.way), ['up', undefined, undefined])
})
const inFrame = (b: { x0: number; x1: number; z0: number; z1: number }) => b.x0 >= 0 && b.x1 <= WIDE && b.z0 >= 0 && b.z1 <= HIGH
test('on the large plan every room of a floor has its name, inside the sheet and on no other, in every language', async () => {
  const wrong: string[] = []
  for (const { id: lang } of LANGS) { const v = await load(lang); for (const floor of FLOORS) {
    const all = namesOn(5.4, (z) => v.room(z)?.name ?? NAMES[z], floor), rooms = new Set(PLACES[floor].filter((p) => p.id !== 'gong').map((p) => p.id)); if (new Set(all.map((n) => n.id)).size !== rooms.size || all.length !== rooms.size) wrong.push(`${lang} ${floor}: ${all.length} names for ${rooms.size} rooms`)
    all.forEach((a, i) => { if (!inFrame(a.box)) wrong.push(`${lang} ${floor}: ${a.id} leaves the sheet`); for (const b of all.slice(i + 1)) if ((a.parts ?? [a.box]).some((p) => (b.parts ?? [b.box]).some((q) => meet(p, q)))) wrong.push(`${lang} ${floor}: ${a.id} on ${b.id}`) })
  } }
  assert.deepEqual(wrong, [])
})
test('on the small map a name lies on no other and across no wall but its own, and every bell has its name in every language', async () => {
  const wrong: string[] = []
  for (const { id: lang } of LANGS) { const v = await load(lang), short = (z: ZoneId) => (`map.short.${z}` in en ? v.t(`map.short.${z}` as never) : (v.room(z)?.name ?? NAMES[z]).replace(/^The /, '')); for (const size of [8.6, 4.6]) for (const floor of FLOORS) {
    const all = fewNamesOn(size, short, floor), walls = wallsOn(floor)
    if (lang === 'en' || floor === GROUND) { const must = floor === GROUND ? PLAN.bells.map((b) => b.id) : PLACES[floor].filter((p) => !['treasury', 'drawers', 'steps', 'gong'].includes(p.id)).map((p) => p.id); const out = must.filter((z) => !all.some((n) => n.id === z)); if (out.length) wrong.push(`${lang} ${size} ${floor}: ${out} stay out`) }
    all.forEach((a, i) => {
      if (!inFrame(a.box) || meet(a.box, ARROW)) wrong.push(`${lang} ${floor}: ${a.id} leaves the sheet`)
      for (const b of all.slice(i + 1)) if ((a.parts ?? [a.box]).some((p) => (b.parts ?? [b.box]).some((q) => meet(p, q)))) wrong.push(`${lang} ${size} ${floor}: ${a.id} on ${b.id}`)
      if (a.curve) return
      const at: Record<string, number> = {}; let n = 0; a.lines.forEach((l, k) => { const w = widthOf(l, size) / 2, z = a.box.z0 + (k + 0.5) * LEAD * size; for (let x = a.x - w + 0.8; x <= a.x + w - 0.8; x++) for (const dz of [-0.3, 0, 0.3]) { const ids = walls.filter((q) => q.out.holds(x, z + dz * size)).map((q) => q.id); n++; const on = ids.includes(a.id) ? 'own' : ids[0] ?? 'rock'; at[on] = (at[on] ?? 0) + 1 } })
      // between a landing and its flight there is a joint of a few centimetres
      const bell = floor === GROUND && PLAN.bells.some((b) => b.id === a.id), own = at.own ?? 0, rock = at.rock ?? 0
      if (bell ? (own < n * 0.3 && rock < n * 0.9) || Object.keys(at).some((z) => z !== a.id && PLAN.bells.some((b) => b.id === z)) : Math.max(own, rock) < n * 0.9) wrong.push(`${lang} ${size} ${floor}: ${a.id} lies on ${JSON.stringify(at)}`)
    })
  } }
  assert.deepEqual(wrong, [])
})
test('the colour of a dot tells where a work comes from, and nothing is said of one whose place is not known', () => {
  assert.equal(gatheringOf({ place: 'Bidar, Karnataka, India' }), 'india'); assert.equal(gatheringOf({ place: 'Bhaktapur, Nepal' }), 'india'); assert.equal(gatheringOf({ place: 'Indiana, United States' }), 'world'); assert.equal(gatheringOf({ place: 'Cyprus' }), 'world'); assert.equal(gatheringOf({ place: '' }), 'india'); assert.equal(gatheringOf({ place: 'India', license: 'Workshop' }), 'workshop')
})
