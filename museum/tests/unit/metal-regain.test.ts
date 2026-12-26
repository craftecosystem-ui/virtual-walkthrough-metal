import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { anew, byItself, givenBack, keep, lighter, read, SOON, stands } from '../../src/metal/ui/regain'

const box = (blocked: boolean) => { const m = new Map<string, string>(); return { getItem: (k: string) => { if (blocked) throw new Error('blocked'); return m.get(k) ?? null }, setItem: (k: string, v: string) => { if (blocked) throw new Error('blocked'); m.set(k, v) } } }
const world = (blocked: boolean, name = '') => { Object.assign(globalThis, { window: { name }, sessionStorage: box(blocked), document: { hidden: false } }) }
const place = { x: 1, y: 2, z: 3, yaw: 40, pitch: -5, light: { live: false, fixed: null, hours: 18.5 }, rain: true, torch: false }
beforeEach(() => world(false))

test('by itself the first time, and again only after two quiet minutes', () => {
  assert.ok(byItself(null, 5)); const last = { at: 1000, place, anew: false }
  assert.ok(!byItself(last, 1000)); assert.ok(!byItself(last, 1000 + SOON)); assert.ok(byItself(last, 1001 + SOON)); assert.ok(byItself(last, 0))
  assert.deepEqual([lighter('high'), lighter('medium'), lighter('low')], ['medium', 'low', null])
})
test('the two minutes begin when the museum stands again, not at the loss', () => {
  stands(5); assert.equal(read(), null, 'nothing was lost, so nothing is remembered')
  assert.ok(keep({ at: 1000, place, anew: false })); const back = 1000 + 2 * SOON; stands(back)
  assert.ok(!byItself(read(), back + SOON)); assert.ok(byItself(read(), back + SOON + 1)); assert.deepEqual(read()!.place, { ...place, light: place.light })
})
for (const blocked of [false, true]) test(`the place outlives the page${blocked ? ' where storage is blocked' : ''}, and is handed out once`, () => {
  world(blocked); assert.equal(read(), null); assert.equal(anew(), null)
  assert.ok(keep({ at: 7, place, anew: true })); assert.deepEqual(anew(), { at: 7, place, anew: true }); assert.equal(anew(), null)
  assert.ok(!byItself(read(), 8), 'the loss itself is not forgotten')
  assert.ok(keep({ at: 9, place: { ...place, storm: true }, anew: true })); assert.equal(anew()!.place!.storm, true)
})
test('a page that cannot remember does not load itself, and what somebody else wrote is not believed', () => {
  world(true, 'somebody'); assert.equal(keep({ at: 7, place, anew: true }), false); assert.equal(window.name, 'somebody')
  world(false); for (const s of ['{', '[]', '{"at":"x"}', 'null']) { sessionStorage.setItem('metal.regain', s); assert.equal(read(), null, s) }
  sessionStorage.setItem('metal.regain', JSON.stringify({ at: 7, anew: true, place: { ...place, x: null } })); assert.equal(read()!.place, null)
  sessionStorage.setItem('metal.regain', JSON.stringify({ at: 7, anew: true, place: { ...place, light: { live: false, fixed: 'noon', hours: 3 } } })); assert.equal(read()!.place!.light, undefined)
})
test('the browser is given its time, and a page in the background is not hurried', async () => {
  const canvas = () => new EventTarget() as unknown as HTMLCanvasElement
  const c = canvas(), w = givenBack(c, 60000); c.dispatchEvent(new Event('webglcontextrestored')); assert.equal(await w, true)
  assert.equal(await givenBack(canvas(), 200), false)
  Object.assign(document, { hidden: true }); const late = givenBack(canvas(), 200); assert.equal(await Promise.race([late, new Promise((k) => setTimeout(() => k('waits'), 700))]), 'waits'); Object.assign(document, { hidden: false }); assert.equal(await late, false)
})
