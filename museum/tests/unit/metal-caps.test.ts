import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { capFaults, capOf, capsOf, pairOf, thirdOf, type Cap } from '../../src/metal/engine/caps'
import { LOOK } from '../../src/metal/engine/metal'

type V3 = [number, number, number]
const axis: [number, number] = [14.6185, 35.2922], RAD = Math.PI / 180
const from = (az: number, r: number, y: number): V3 => [axis[0] + r * Math.sin(az * RAD), y, axis[1] - r * Math.cos(az * RAD)]
const one = { file: 'cap-1.npy', at: [axis[0], 3, axis[1]] as V3 }, two = { file: 'cap-2.npy', at: from(45, 7.6, 3.4) }
const gold = { 'cap-2.npy': { parts: ['hem', 'night', 'dome', 'panel'], turns: true } }
const room = { hull: { axis }, skins: { hem: {}, night: {}, dome: {}, panel: {}, drops: {}, floor: {} }, captures: [one, two] }

test('one panorama serves every skin, and nothing is mixed', () => { for (const caps of [[], [one]]) { assert.equal(capOf(caps, 'night'), 0); assert.equal(pairOf(caps), -1) } })
test('two panoramas without parts are mixed by distance, as before', () => { assert.equal(capOf([one, two], 'night'), 0); assert.equal(pairOf([one, two]), 1) })
test('the wall of the Gold Bell takes the second panorama and all else the first', () => {
  const caps = capsOf(room, gold); for (const k of ['hem', 'night', 'dome', 'panel']) assert.equal(capOf(caps, k), 1, k); for (const k of ['drops', 'floor', 'jewels']) assert.equal(capOf(caps, k), 0, k)
  assert.equal(pairOf(caps), -1, 'a panorama for parts is never mixed into the room'); assert.deepEqual(caps[1].turns, axis); assert.equal(caps[0].turns, undefined); assert.deepEqual(capFaults(room, gold), [])
})
test('what the room says itself goes before the choice kept here', () => assert.deepEqual(capsOf({ ...room, captures: [one, { ...two, parts: ['floor'] }] }, gold)[1].parts, ['floor']))
test('a choice that cannot hold stops the packing', () => {
  const told = (...captures: object[]) => capFaults({ ...room, captures: captures as Cap[] }).join()
  assert.match(told(one, { ...two, parts: ['wall'] }), /no skin "wall"/); assert.match(told({ ...one, parts: ['hem'] }), /first one/); assert.match(told(one, { ...two, parts: ['hem'] }, { ...two, file: 'cap-3.npy', parts: ['hem'] }), /already mirrors "cap-2\.npy"/)
  assert.match(told({ ...one, turns: true }), /no bearing/); assert.match(told(one, { ...two, parts: [] }), /empty/); assert.match(capFaults({ ...room, hull: null }, gold).join(), /no axis/); assert.match(capFaults({ ...room, captures: [one] }, gold).join(), /"cap-2\.npy" is not in the room/)
})

/** The turn as the shader has it, read from its own text. */
const body = /vec3 round_\(vec3 p,vec3 r,vec3 at\)\{vec2 a=normalize\(p\.xz-uTurn\.xy\),b=normalize\(at\.xz-uTurn\.xy\);float c=dot\(a,b\),s=([^;]+);return vec3\(([^;]+)\);\}/.exec(LOOK)
const round = (p: V3, r: V3, at: V3): V3 => {
  assert.ok(body, 'the turn is written in another way now'); const flat = (q: V3) => { const x = q[0] - axis[0], y = q[2] - axis[1], l = Math.hypot(x, y); return { x: x / l, y: y / l } }, a = flat(p), b = flat(at), c = a.x * b.x + a.y * b.y
  const s = new Function('a', 'b', `return ${body[1]}`)(a, b) as number; return new Function('c', 's', 'r', `return [${body[2]}]`)(c, s, { x: r[0], y: r[1], z: r[2] }) as V3
}
const near = (a: V3, b: V3, what: string) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${what}: ${a} is not ${b}`))
test('the skins a maker names for a panorama are its parts; the first serves the rest, and a choice kept here goes before', () => {
  const r = { skins: { floor: {}, clothn: {}, lampglow: {} }, captures: [{ file: 'cap-1.npy', at: [0, 1, 0], for: ['floor'] }, { file: 'cap-2.npy', at: [1, 1, 0], for: ['clothn', 'gone'] }] } as never
  const c = capsOf(r); assert.equal(c[0].parts, undefined); assert.deepEqual(c[1].parts, ['clothn']); assert.equal(pairOf(c), -1); assert.equal(capOf(c, 'lampglow'), 0); assert.ok(!('for' in c[0])); assert.deepEqual(capFaults(r), [])
  assert.deepEqual(capsOf(r, { 'cap-2.npy': { parts: ['floor'] } })[1].parts, ['floor'])
})
test('a point of the wall sees the panorama from the bearing where it was taken', () => {
  const at = two.at, out = (az: number): V3 => [Math.sin(az * RAD), 0, -Math.cos(az * RAD)], along = (az: number): V3 => [Math.cos(az * RAD), 0, Math.sin(az * RAD)]
  for (const az of [0, 45, 100, 225, 330]) {
    const p = from(az, 10.4, 6); near(round(p, out(az), at), out(45), `outwards at ${az}`); near(round(p, along(az), at), along(45), `along at ${az}`); near(round(p, [0, 1, 0], at), [0, 1, 0], 'upwards')
    const q = round(p, [p[0] - axis[0], p[1], p[2] - axis[1]], at); near([q[0] + axis[0], q[1], q[2] + axis[1]], from(45, 10.4, 6), 'the point itself')
  }
})
test('point and ray are both turned, so height and distance still count', () => {
  assert.equal(LOOK.match(/p=round_\(p,p-x,(?:at|uCapAt)\)\+x;/g)?.length, 2); assert.ok(LOOK.indexOf('r=round_(p,r,at);') < LOOK.indexOf('p=round_(p,p-x,at)+x;'), 'the ray is turned from where the point was')
})
test('where a room brings more panoramas by place, the two that are named serve its halves and the others are only kept', () => {
  const four = { captures: ['a', 'b', 'c', 'd'].map((f, i) => ({ file: `${f}.npy`, at: [i, 1, 0] as [number, number, number] })) }, pair = { pair: ['c.npy', 'b.npy'] as [string, string] }, caps = capsOf(four, pair)
  assert.deepEqual(caps.map((c) => [c.file, !!c.spare]), [['c.npy', false], ['b.npy', false], ['a.npy', true], ['d.npy', true]]); assert.equal(capOf(caps, 'wall'), 0); assert.equal(pairOf(caps), 1); assert.deepEqual(capFaults(four, pair), []); assert.match(capFaults(four, { pair: ['c.npy', 'x.npy'] }).join(), /x\.npy" is not in the room/); assert.equal(capFaults(four, { pair: ['c.npy', 'c.npy'] }).length, 1)
})
test('a third panorama serves the region that neither of the two lies near, and only a room that names it has one', () => {
  const room = { captures: ['a', 'b', 'c', 'd'].map((f, i) => ({ file: `${f}.npy`, at: [i, 1, 0] as [number, number, number] })) }, trio = { pair: ['c.npy', 'b.npy', 'd.npy'] as [string, string, string] }, caps = capsOf(room, trio)
  assert.deepEqual(caps.map((c) => [c.file, !!c.spare]), [['c.npy', false], ['b.npy', false], ['d.npy', false], ['a.npy', true]]); assert.equal(pairOf(caps), 1); assert.equal(thirdOf(caps), 2); assert.deepEqual(capFaults(room, trio), []); assert.equal(thirdOf(capsOf(room, { pair: ['c.npy', 'b.npy'] })), -1); assert.equal(thirdOf([]), -1)
  assert.equal(capFaults(room, { pair: ['c.npy', 'b.npy', 'c.npy'] }).length, 1)
})
/** The shares as the shader has them, worked out by hand; its text is held to it below. */
const soft_ = (x: number) => { const t = Math.min(1, Math.max(0, (x - 0.36) / 0.28)); return t * t * (3 - 2 * t) }
const shares = (p: V3, at: V3[]) => { const d = at.map((a) => a.reduce((s, v, i) => s + (p[i] - v) ** 2, 1e-4)), w = d.map((x, i) => d.reduce((s, y, j) => (i === j ? s : s * soft_(y / (x + y))), 1)), sum = w.reduce((a, b) => a + b, 0); return w.map((x) => x / Math.max(sum, 1e-4)) }
test('the shares of the three always make one whole and run without a step', () => {
  assert.ok(LOOK.includes('w=smoothstep(.36,.64,e/(d+e))*smoothstep(.36,.64,f/(d+f));return w/max(w.x+w.y+w.z,1e-4);')); const at: V3[] = [[11.6, 57.7, -11.6], [-11.6, 57.7, -11.6], [0, 57.7, 16.8]]
  assert.ok(shares([0, 57, 15], at)[2] > 0.99); assert.ok(shares([11, 57, -11], at)[0] > 0.99); let was: number[] | null = null
  for (let a = 0; a <= 360; a += 0.25) { const w = shares([17 * Math.sin((a * Math.PI) / 180), 57, -17 * Math.cos((a * Math.PI) / 180)], at); assert.ok(Math.abs(w[0] + w[1] + w[2] - 1) < 1e-9, `${a}`); if (was) w.forEach((v, i) => assert.ok(Math.abs(v - was![i]) < 0.03, `${a}: ${v} after ${was![i]}`)); was = w }
})
test('a panorama with far walls is mirrored by direction alone, and only the skins it names have it', () => {
  const door = { file: 'cap-2.npy', at: [0, 1.4, 23.98] as V3, parts: ['hem'], far: true }, caps = capsOf({ ...room, captures: [one, door] }), house = readFileSync('src/metal/engine/house.ts', 'utf8')
  assert.equal(caps[0].far, undefined); assert.equal(caps[1].far, true); assert.equal(capOf(caps, 'hem'), 1); assert.equal(capOf(caps, 'floor'), 0); assert.equal(pairOf(caps), -1); assert.deepEqual(capFaults({ ...room, captures: [one, door] }), [])
  assert.match(capFaults({ ...room, captures: [{ ...one, far: true }] }).join(), /only for a panorama that names its parts/)
  assert.match(house, /if \(s\.info\.captures!\[k\]\.far\) \{ const \{ uHull, uAxis \} = lighting\(this\.cubes\.in\); Object\.assign\(l, \{ uHull, uAxis \}\) \}/)
  assert.match(house, /export const lighting = .*uHull: \{ value: Array\.from\(\{ length: 4 \}, \(\) => new THREE\.Vector4\(1e3, 0, 0, 0\)\) \}, uAxis: \{ value: new THREE\.Vector4\(0, 0, -1e3, 1e3\) \}/, 'the walls of a new lighting are far')
  assert.match(readFileSync('scripts/rooms/pack.mjs', 'utf8'), /\.\.\.\(c\.far && \{ far: true \}\)/)
})
