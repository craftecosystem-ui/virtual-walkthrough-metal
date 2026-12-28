import assert from 'node:assert/strict'
import { test } from 'node:test'

type Route = { path: { x: number; y: number; z: number }[]; whole: boolean } | null
/** Somebody at 0, 0 who presses on the floor 10 m ahead, and what the finder of ways answers. */
const press = async (way: Route, o: Record<string, unknown> = {}) => {
  const { Visitor } = await import('../../src/metal/engine/visitor'), { onMoment } = await import('../../src/metal/engine/events')
  const said: unknown[] = [], v = Object.create(Visitor.prototype) as { travel(t: unknown, dt: number, ask: unknown): void }, off = onMoment((m) => { if ((m.k as string) === 'noway') said.push((m as unknown as { nearer: boolean }).nearer) })
  const t = { to: { x: 0, y: 0, z: 10 }, hit: null, n: null, walk: null, search: { next: () => ({ done: true, value: way }) }, blind: false, face: null, then: null, id: '', tries: 0, quiet: false, told: false, ...o }
  Object.assign(v, { body: { wet: 'dry', onFloor: true, jammed: 0, p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, c: { floor: () => 0 } }, trip: t, marks: null, yaw: 0, pitch: 0, to: { yaw: 0, pitch: 0 } }); try { v.travel(t, 1 / 60, { x: 0, z: 0, pitch: 0 }) } finally { off() } return { said, goes: (v as unknown as { trip: unknown }).trip !== null }
}
const to = (z: number, whole: boolean): Route => ({ path: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z }], whole })

test('a press on a place no way leads to is answered in words, once, and says whether one comes nearer', async () => {
  assert.deepEqual(await press(null), { said: [true], goes: true }, 'no way is found: one walks straight on')
  assert.deepEqual(await press(to(6, false)), { said: [true], goes: true }, 'the way ends before it: as near as it leads')
  assert.deepEqual(await press(to(0.4, false)), { said: [false], goes: false }, 'it would not come nearer: one stays')
})
test('no words where the way is whole, was looked for again, was told already, or nobody pressed', async () => {
  assert.deepEqual((await press(to(10, true))).said, []); assert.deepEqual((await press(to(6, false), { tries: 1 })).said, [])
  for (const way of [null, to(6, false)]) for (const o of [{ told: true }, { quiet: true }]) assert.deepEqual((await press(way, o)).said, [])
})
