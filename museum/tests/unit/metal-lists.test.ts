import assert from 'node:assert/strict'
import { test } from 'node:test'
import { askedOf, cellOf, choose, FROM, laterOf, listsOf, metresOf, reach, besideIt, standing } from '../../src/metal/engine/lists'
import { wallsFrom } from '../../src/metal/engine/walls'
import { STANDLESS, stoodIn } from '../../src/metal/engine/stood'

type Choose = typeof choose
const STOREY = listsOf({ glb: 'room', distant: 'distant' }), BELL = listsOf({ glb: 'room', mid: 'mid', far: 'far' }), from = (l: { from: number }[]) => l.map((x) => x.from)

function faults(pick: Choose): string[] {
  const out: string[] = []
  for (const l of [from(STOREY), from(BELL)]) for (const far of [1, 2]) {
    let k = -1
    for (const step of [0.05, -0.05]) for (let d = step > 0 ? 0 : 80; d >= 0 && d <= 80; d += step) {
      const was = k; k = pick(l, d, k, far)
      if (d < l[k] * far - 1e-9) out.push(`list ${k} at ${d.toFixed(2)} m, allowed from ${l[k] * far}`)
      if (was >= 0 && Math.abs(k - was) > 1) out.push(`jump from ${was} to ${k}`)
    }
    for (const edge of l.slice(1)) { let n = 0; k = pick(l, edge * far - 1, -1, far); for (let i = 0; i < 200; i++) { const was = k; k = pick(l, edge * far + (i % 2 ? 0.2 : -0.2), k, far); if (k !== was) n++ } if (n > 1) out.push(`changes ${n} times on the spot at ${edge * far} m`) }
  }
  return out
}

test('a storey is drawn in full up to 16 m and from its distant list beyond', () => {
  assert.deepEqual(STOREY.map((l) => [l.name, l.from]), [['near', 0], ['distant', 16]])
  assert.equal(choose(from(STOREY), 15.9), 0); assert.equal(choose(from(STOREY), 16.1), 1)
})
test('a bell goes from near to middle to far, one without a middle list as before', () => {
  assert.deepEqual(BELL.map((l) => l.name), ['near', 'mid', 'far'])
  assert.deepEqual(from(listsOf({ glb: 'room', far: 'far' })), [0, FROM.far]); assert.deepEqual(from(listsOf({ glb: 'room' })), [0])
  assert.deepEqual(listsOf({ glb: 'room', mid: 'mid', far: 'far', from: { mid: 40, far: 25 } }).map((l) => l.name), ['near', 'far', 'mid'])
})
test('a room with cells of its own: all three files, each cell by its own distances, an unknown cell the careful way', () => {
  const lists = { files: ['near', 'room', 'far'], cells: { gate: [10, 160], 'wall-3': [70, 220], 'ring-sky': [80, 260] } }; assert.deepEqual(listsOf({ glb: 'room', lists }).map((l) => l.file), ['near', 'room', 'far'])
  assert.equal(cellOf('ring-sky@ring-sky'), 'ring-sky'); assert.equal(cellOf('floor'), ''); assert.deepEqual(metresOf('wall-3', lists), [0, 70, 220]); assert.deepEqual(metresOf('new', lists), [0, 80, 260])
  assert.deepEqual([5, 50, 200].map((d) => choose(metresOf('gate', lists), d)), [0, 1, 2]); assert.deepEqual([5, 50, 200].map((d) => choose(metresOf('wall-3', lists), d)), [0, 0, 1])
})
test('a coarser list never comes nearer than it may, and nobody sees it flicker', () => { assert.deepEqual(faults(choose), []) })
test('a leap takes the right list at once', () => { assert.equal(choose(from(BELL), 60, 0), 2); assert.equal(choose(from(BELL), 1, 2), 0) })
test('more lines in the picture push the change outwards, fewer never pull it in', () => {
  assert.ok(Math.abs(reach(1080, 60) - 1) < 1e-9); assert.ok(Math.abs(reach(2160, 60) - 2) < 1e-9); assert.equal(reach(500, 60), 1); assert.equal(reach(1080, 74), 1); assert.ok(reach(1080, 30) > 2)
})
test('broken on purpose: a choice without memory flickers and is caught', () => { assert.ok(faults((l, d, _was, far) => choose(l, d, -1, far)).some((f) => f.includes('on the spot'))) })
test('broken on purpose: a list taken too near is caught', () => { assert.ok(faults((l, d, was, far) => choose(l, d + 3, was, far)).some((f) => f.includes('allowed from'))) })
test('a flight of stairs shows its round edges only to whoever stands on it', () => {
  for (const far of [1, 1.6, 3]) for (const was of [-1, 0, 1, 2]) for (const away of [0, 0.2, 1, 5]) assert.equal(choose([0, 1, 30], besideIt([0, 1, 30], away, far), was, far), 1, `${far} ${was} ${away}`)
  assert.equal(choose([0, 1, 30], besideIt([0, 1, 30], 60), 1), 2); assert.equal(choose([0, 1, 30], 0, 1), 0); assert.equal(besideIt([0], 0.1), 0.1)
})
test('only a middle form between a near and a far one comes after the door has opened', () => {
  const of = (r: Parameters<typeof listsOf>[0]) => laterOf(listsOf(r)); assert.equal(of({ glb: 'a', mid: 'b', far: 'c' }), 1); assert.equal(of({ glb: 'a', lists: { files: ['a', 'b', 'c'], cells: {} } }), 1)
  for (const r of [{ glb: 'a' }, { glb: 'a', far: 'c' }, { glb: 'a', mid: 'b' }, { glb: 'a', distant: 'd' }, { glb: 'a', lists: { files: ['a', 'c'], cells: {} } }]) assert.equal(of(r), -1, JSON.stringify(r))
  assert.deepEqual([0, 1, 2, -2].map((k) => standing(k, 1)), [0, 0, 2, -2]); assert.deepEqual([0, 1, 2].map((k) => standing(k, -1)), [0, 1, 2])
})

test('walls and floors are asked of a shape that is there: never of the one still on its way', () => {
  const r = { glb: '/b', lists: { files: ['/a', '/b', '/c'], cells: {} } }, late = laterOf(listsOf(r)); assert.equal(late, 1); assert.equal(askedOf(r, late), 0); assert.equal(askedOf(r, -1), 1, 'once it is here it answers itself'); assert.equal(askedOf({ glb: '/a', far: '/c' }, -1), 0)
})

test('a work of the crown is drawn only while the form with its stand is drawn; no other room is asked', () => {
  const crown = listsOf({ glb: 'room', far: 'far' }), asked = askedOf({ glb: 'room', far: 'far' }, laterOf(crown))
  assert.equal(asked, 0); assert.deepEqual([...STANDLESS], ['crown'])
  assert.ok(stoodIn('crown', true, [0], asked)); assert.ok(!stoodIn('crown', true, [1], asked), 'light form'); assert.ok(!stoodIn('crown', false, [0], asked), 'room not drawn'); assert.ok(!stoodIn('crown', true, [0, 1], asked))
  for (const forms of [[1], [2], [0]]) assert.ok(stoodIn('market', true, forms, 0) && stoodIn('market', false, forms, 0))
  /* The floor of the crown lies 7.2 m over the eye of whoever stands at the Lamp: the light form, on an ordinary screen. In the crown it is the full one, coming and going. */
  const at = from(crown); assert.equal(choose(at, 7.2, -1), 1); assert.equal(choose(at, 0, 1), 0); assert.equal(choose(at, 7.2, 0), 1)
})

test('the outer walls of the Bell keep their middle form as far as the film begins, and nothing else changes', () => {
  const walls = wallsFrom('outside', 'wall-4', [0, 45, 220]); assert.deepEqual(walls, [0, 45, 260]); assert.deepEqual([40, 219, 253, 261].map((d) => choose(walls, d)), [0, 1, 1, 2]); assert.deepEqual(wallsFrom('outside', 'wall-4', [0, 45, 300]), [0, 45, 300], 'never nearer')
  for (const [room, cell] of [['outside', 'crown'], ['outside', 'rib-3'], ['outside', 'wall-top'], ['lip', 'wall-4']]) assert.deepEqual(wallsFrom(room, cell, [0, 45, 220]), [0, 45, 220]); assert.deepEqual(wallsFrom('outside', 'wall-0', [0]), [0])
})
