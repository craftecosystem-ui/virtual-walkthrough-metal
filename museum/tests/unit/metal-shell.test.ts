import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BufferAttribute } from 'three'
import { PLAN } from '../../src/metal/world/plan'
import { roomMaterial, type Cover } from '../../src/metal/engine/metal'
import { parted, unfinished, type Outer } from '../../src/metal/world/shell'

const index = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, { outer?: Outer; hull?: { axis: [number, number]; profile: [number, number][] }; skins: Record<string, string>; far?: string }> }
const hull = { axis: [10, 20] as [number, number], profile: [[12, 0], [11, 2.2], [9, 8], [7, 13], [2, 16]] as [number, number][] }
const wall = (r: number, y: number, way: 1 | -1) => { const at = (a: number, h: number) => [10 + r * Math.sin(a), h, 20 - r * Math.cos(a)], p = [at(0, y), at(0.2, y), at(0, y + 1)]; return { p, i: way > 0 ? [0, 2, 1] : [0, 1, 2] } }
const mesh = (...l: ReturnType<typeof wall>[]) => ({ at: new BufferAttribute(new Float32Array(l.flatMap((w) => w.p.flat())), 3), i: l.flatMap((w, k) => w.i.map((q) => q + k * 3)) })

test('only what looks out above the lip belongs to the open air', () => {
  const out = wall(10.6, 5, 1), m = mesh(out), first = parted(m.at, m.i, hull), way = first.open.length ? 1 : -1
  const all = mesh(wall(10.6, 5, way), wall(10.6, 5, -way as 1 | -1), wall(4, 5, way), wall(11.6, 0.5, way)), r = parted(all.at, all.i, hull)
  assert.deepEqual([...r.open].sort((a, b) => a - b), [0, 1, 2]); assert.equal(r.room.length, 9)
})

test('each packed bell has an outer skin, and both skins it names are in its room', () => {
  for (const b of PLAN.bells) { const r = index.rooms[b.id]; if (!r) continue; assert.ok(r.outer, `${b.id}: nothing told of its outer skin`); assert.ok(r.hull, b.id); if ('all' in r.outer) continue; assert.ok(r.skins[r.outer.of] && r.skins[r.outer.wears], b.id); assert.ok(r.far, b.id) }
})

const u = (value: unknown) => ({ value }), flat: Cover = { colour: u(null), normal: u(null), orm: u(null), rm: false, metres: [1, 1], normalScale: 1, tint: [1, 1, 1], rough: 0.5, metal: 1, f0: 0.04, cut: 0, glow: null, glowAll: null, twoSided: false }
const made = (outer: { axis: [number, number]; shell: boolean } | null) => roomMaterial({}, { uFrame: u(null) } as never, u(null), flat, u(null), null, outer)

test('the open air makes programs of its own, and leaves those of the rooms as they are', () => {
  const room = made(null), shell = made({ axis: [1, 2], shell: true }), whole = made({ axis: [1, 2], shell: false })
  assert.ok(!('OUTER' in room.defines) && !('SHELL' in room.defines)); assert.ok('OUTER' in shell.defines && 'SHELL' in shell.defines); assert.ok('OUTER' in whole.defines && !('SHELL' in whole.defines))
  assert.deepEqual(shell.uniforms.uBell.value.toArray(), [1, 2, 0]); assert.deepEqual(whole.uniforms.uBell.value.toArray(), [1, 2, 1])
})

test('from the open air nobody sees a bell that is not accepted there, nor a plain dome in its place', () => {
  const bells = ['gold', 'silver', 'bronze']; assert.deepEqual([...unfinished(bells, { gold: { outer: { of: 'a', wears: 'a', accepted: true } }, silver: { outer: { all: true } } })], ['silver', 'bronze'])
  const h = readFileSync('src/metal/engine/house.ts', 'utf8'), p = readFileSync('src/metal/engine/plain.ts', 'utf8'); assert.match(h, /if \(this\.outdoors && p\.covers\.every\(\(c\) => this\.raw\.has\(c\)\)\) return false/); assert.match(h, /veiled = new Set<string>\(this\.outdoors \? this\.raw : \[\]\)/); assert.match(p, /m\.visible = !this\.gone\.has\(id\) && !this\.veiled\.has\(id\)/)
})
test('nothing plain is drawn once the finished open air stands about the visitor', () => {
  const p = readFileSync('src/metal/engine/plain.ts', 'utf8'); assert.match(p, /done = air && this\.gone\.has\('chain'\)/); assert.equal(p.split('!done &&').length, 5)
})
test('the open air is exposed as it was rendered', () => assert.equal((JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: { outside: { expose?: number } } }).rooms.outside.expose, 1.35))
test('a room that was baked keeps its own light: only a bell without a bake is lit all over by the open air', () => {
  const added = JSON.parse(readFileSync('scripts/rooms/added.json', 'utf8')) as Record<string, { outer?: Outer }>, baked = JSON.parse(readFileSync('scripts/deploy/sources.json', 'utf8')).rooms as Record<string, unknown>
  for (const id of Object.keys(baked)) assert.ok(!added[id]?.outer || !('all' in added[id].outer!), id)
})
