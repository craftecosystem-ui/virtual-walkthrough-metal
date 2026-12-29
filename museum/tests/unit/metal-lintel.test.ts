import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FIRST, layoutOf } from '../../src/metal/world/plan'
import { robot } from './metal-robot'

const r = robot(FIRST), { b, gong } = r
/** Runs or walks at a door from `far` metres before it, jumps, and says how slow it became on the way and how high it went. */
function leap(p: readonly [number, number], q: readonly [number, number], y: number, far: number, run: boolean) {
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l, way = { x: ux, z: uz, run }; b.lost = 0
  b.place(p[0] - ux * 1.2, y, p[1] - uz * 1.2); for (let k = 0; k < 40; k++) r.tick({ x: -ux * 0.5, z: -uz * 0.5 }) // back from the door as far as the room lets one
  const off = () => (p[0] - b.p.x) * ux + (p[1] - b.p.z) * uz, top0 = b.p.y; for (let k = 0; k < 200 && off() > far; k++) r.tick(way)
  let slow = 9, high = 0; const fast = Math.hypot(b.v.x, b.v.z); r.tick({ ...way, jump: true }); for (let k = 0; k < 40 && !b.onFloor; k++) { if (off() > -1.2) slow = Math.min(slow, Math.hypot(b.v.x, b.v.z)); high = Math.max(high, b.p.y - top0); r.tick(way) } // what stands a metre behind the door is no lintel
  return { fast, slow, high, end: off() }
}
test('who jumps through a gate of the gong keeps the speed and lands inside, from wherever the jump begins', () => {
  for (const s of gong.stops) { gong.set(s.id); for (const side of [1, -1]) for (const run of [false, true]) for (let from = 11.7; from < 15; from += 0.3) {
    b.place(0, s.y, side * 17); while (Math.abs(b.p.z) > from) r.tick({ z: -side, run }); const fast = Math.abs(b.v.z); let slow = 9, high = 0; r.tick({ z: -side, run, jump: true }); while (!b.onFloor) { slow = Math.min(slow, Math.abs(b.v.z)); high = Math.max(high, b.p.y - s.y); r.tick({ z: -side, run }) }
    assert.ok(slow > fast * 0.9, `${s.id}, ${run ? 'running' : 'walking'} from ${from.toFixed(1)} m: ${fast.toFixed(1)} fell to ${slow.toFixed(1)} m/s`); assert.ok(high > 0.25, `${s.id} from ${from.toFixed(1)}: only ${high.toFixed(2)} m high`)
  } }
})
test('under the open sky of a hall a jump is as high as ever, and so is one on the gong', () => {
  gong.set('mouth'); b.place(0, 0, 18); r.tick({ jump: true }); let high = 0; for (let k = 0; k < 40; k++) { high = Math.max(high, b.p.y); r.tick() } assert.ok(high > 1.02, `${high}`)
  b.place(0, 0, 7.4); r.tick({ jump: true }); high = 0; for (let k = 0; k < 40; k++) { high = Math.max(high, b.p.y); r.tick() } assert.ok(high > 1.02, `${high}`)
})
test('no door of the museum stops a jump by its lintel', () => {
  gong.set('mouth'); const seen: string[] = []; let through = 0
  for (const d of layoutOf(FIRST, gong).doors) { if (d.b === 'gong' || !d.y || Math.hypot(d.q[0] - d.p[0], d.q[1] - d.p[1]) < 0.05) continue
    for (const [p, q, y] of [[d.p, d.q, d.y[0]], [d.q, d.p, d.y[1]]] as const) for (const run of [false, true]) for (const far of [0.4, 1, 1.6, 2.4]) { const k = leap(p, q, y, far, run); if (b.lost || k.fast < 1.5) continue; through++; if (k.slow < k.fast * 0.6) seen.push(`${d.a} to ${d.b}, ${far} m before it: ${k.fast.toFixed(1)} to ${k.slow.toFixed(1)} m/s, ${k.high.toFixed(2)} m high, ends ${k.end.toFixed(1)}`) } }
  assert.ok(through > 100, `${through}`); assert.deepEqual(seen, [])
})
