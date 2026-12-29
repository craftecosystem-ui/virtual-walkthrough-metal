import assert from 'node:assert/strict'
import fs from 'node:fs'
import { afterEach, test } from 'node:test'
import { normalizePiece } from '../../src/metal/content/check'
import { hold } from '../../src/metal/sutradhar/settings'
import { KEY_LIGHT, RIM_LIGHT, RoomLight } from '../../src/metal/sutradhar/light'
import { PIECES } from '../../src/metal/world/collection'

const src = (p: string) => fs.readFileSync(`src/metal/${p}`, 'utf8'), coin = PIECES.find((p) => p.slot === 'brass-3')!
afterEach(() => hold(undefined))

test('a work keeps its own turn and points together with the fields the curators set', () => {
  const p = normalizePiece({ ...coin, kind: 'stone-piece', confirmed: true, height: 0.0014, below: 0.2, mount: 0.1, sacred: true, own: { turn: [0, 90, 0], points: true, centre: [0.1, 0] } })
  assert.deepEqual(p.own, { turn: [0, 90, 0], points: true, centre: [0.1, 0] }); assert.equal(p.height, 0.0014); assert.equal(p.below, 0.2); assert.equal(p.mount, 0.1); assert.equal(p.sacred, true)
})
test('the common exposure is shared until a brightness is set for the rooms, then a room has its own', () => {
  const common = { value: 1.4 }; assert.equal(new RoomLight().expo('brass', common), common)
  hold([{ scope: 'museum', key: 'rooms.light', json: 1.2 }]); const u = new RoomLight().expo('brass', common); assert.notEqual(u, common); assert.ok(Math.abs((u.value as number) - 1.4 * 1.2) < 1e-6)
})
test('every work, enlargements too, is made with the exposure of its room and the lamps as they were', () => {
  const s = src('engine/works.ts'); assert.equal(s.split('private made(').length - 1, 1); assert.match(s, /private made\(.*\n.*\n.*uExpo: this\.e\.lights\.expo\(slot\.zone, this\.e\.u\.uExpo\).*KEY_LIGHT.*RIM_LIGHT.*finish.*dims: null/); assert.deepEqual([KEY_LIGHT, RIM_LIGHT], [[1.5, 1.24, 0.92], [0.2, 0.24, 0.32]])
})
test('an enlargement shares the lamps and the finish of its coin, steps, panes, the hall behind the door, a closed way, the closed mouth of a bell and the sand of a bell the exposure of their room', () => {
  assert.match(src('engine/works.ts'), /q\.finish !== coin\.finish/); assert.match(src('engine/works.ts'), /q\.uniforms\.uKey = coin\.uniforms\.uKey; q\.uniforms\.uRim = coin\.uniforms\.uRim/)
  assert.equal(src('engine/house.ts').split('this.given(p').length - 1, 16); assert.ok(!src('engine/house.ts').includes('roomMaterial(this.e.u'))
})
test('a work that is not to be opened is not opened through its case either', () => { assert.match(src('engine/engine.ts'), /pickCase\(.*pressOf\(plainId\(q\.piece\.id\)\) !== 'none'/) })
test('the flames keep their own loudness under what is set for the room', () => { assert.match(src('sound/index.ts'), /q\.loud \* this\.set\(l\)\.own/) })
