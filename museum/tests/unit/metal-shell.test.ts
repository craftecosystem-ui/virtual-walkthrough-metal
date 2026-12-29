import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BufferAttribute } from 'three'
import { PLAN } from '../../src/metal/world/plan'
import { roomMaterial, type Cover } from '../../src/metal/engine/metal'
import { aboveRim, beneath, JOINTED, layersOf, outsideOf, parted, turnedOut, unfinished, wornBy, type Outer } from '../../src/metal/world/shell'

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
  const h = readFileSync('src/metal/engine/house.ts', 'utf8'), p = readFileSync('src/metal/engine/plain.ts', 'utf8'); assert.match(h, /if \(this\.outdoors && p\.covers\.every\(\(c\) => this\.raw\.has\(c\)\)\) return false/); assert.match(h, /veiled = new Set<string>\(this\.outdoors \? this\.raw : \[\]\)/); assert.match(p, /m\.visible = this\.kept \? this\.kept\.has\(id\) : !this\.gone\.has\(id\) && !this\.veiled\.has\(id\)/)
})
test('nothing plain is drawn once the finished open air stands about the visitor', () => {
  const p = readFileSync('src/metal/engine/plain.ts', 'utf8'); assert.match(p, /done = this\.afar \|\| \(air && this\.gone\.has\('chain'\)\)/); assert.equal(p.split('!done &&').length, 5)
})
test('the open air is exposed as it was rendered', () => assert.equal((JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: { outside: { expose?: number } } }).rooms.outside.expose, 1.35))
test('a room that was baked keeps its own light: only a bell without a bake is lit all over by the open air', () => {
  const added = JSON.parse(readFileSync('scripts/rooms/added.json', 'utf8')) as Record<string, { outer?: Outer }>, baked = JSON.parse(readFileSync('scripts/deploy/sources.json', 'utf8')).rooms as Record<string, unknown>
  for (const id of Object.keys(baked)) assert.ok(!added[id]?.outer || !('all' in added[id].outer!), id)
})
test('a wall of one layer gets an outer face: every triangle turned round, every normal with it, and all of it looks into the open air', () => {
  const out = wall(10.6, 5, 1), m = mesh(out), way = parted(m.at, m.i, hull).open.length ? 1 : -1, inward = mesh(wall(10.6, 5, -way as 1 | -1)), normal = new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0.6, 0, 0.8]), 3)
  assert.equal(parted(inward.at, inward.i, hull).open.length, 0); const t = turnedOut(inward.at, normal, inward.i, 0.03, (i) => inward.at.getY(i)); assert.equal(turnedOut(inward.at, normal, inward.i, 0.03, () => 1).index.length, 0); assert.equal(parted(inward.at, t.index, hull).open.length, 3)
  t.normal.forEach((v, i) => assert.equal(v, -normal.array[i])); assert.deepEqual([...t.index].sort((a, b) => a - b), [...inward.i].sort((a, b) => a - b))
  t.at.forEach((v, i) => assert.ok(Math.abs(v - inward.at.array[i] + 0.03 * normal.array[i]) < 1e-5))
})
test('two pieces of a wall that meet at an angle part where they go out, and the face behind them closes the joint', () => {
  // two flat pieces, 5 degrees apart, share the upright line x = 0, z = 10; the outside lies along z
  const a = (2.5 * Math.PI) / 180, piece = (side: 1 | -1) => ({ at: new BufferAttribute(new Float32Array([0, 5, 10, 0, 6, 10, side * Math.cos(a), 5, 10 - Math.sin(a)]), 3), normal: new BufferAttribute(new Float32Array([1, 2, 3].flatMap(() => [-side * Math.sin(a), 0, -Math.cos(a)])), 3) })
  const gap = (by: number) => { const [right, left] = ([1, -1] as const).map((s) => { const p = piece(s); return turnedOut(p.at, p.normal, [0, 1, 2], by, () => 5).at[0] }); return right - left }
  assert.deepEqual(layersOf('iron'), [0.05, 0]); assert.deepEqual(layersOf('bidri'), [0.05]); assert.ok(gap(0.05) > 0.004, 'open before'); assert.equal(gap(0), 0)
  const added = JSON.parse(readFileSync('scripts/rooms/added.json', 'utf8')) as Record<string, { outer?: Outer }>; for (const id of JOINTED) { const o = added[id]?.outer; assert.ok(o && 'of' in o && o.walls, id) }
  assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /for \(const m of walls\) for \(const by of layersOf\(s\.id\)\)/)
})
test('the outer face of a wall wears a skin of its room', () => {
  const added = JSON.parse(readFileSync('scripts/rooms/added.json', 'utf8')) as Record<string, { outer?: Outer }>, closed = Object.entries(added).filter(([, a]) => a.outer && 'of' in a.outer && a.outer.walls); assert.ok(closed.length >= 2)
  for (const [id, a] of closed) { const r = index.rooms[id]; if (JSON.stringify(r?.outer) === JSON.stringify(a.outer)) for (const pair of wornBy(a.outer)) for (const n of pair) assert.ok(r.skins[n], `${id}: ${n}`) }
  assert.deepEqual(wornBy({ all: true }), []); assert.deepEqual(wornBy({ of: 'a', wears: 'b' }), [['a', 'b']])
})
test('who stands under the bell is not troubled by its outer face; one step outside its edge it is there', () => {
  const at = (r: number, y: number) => beneath(hull, 10 + r * 0.6, y, 20 - r * 0.8); assert.ok(at(0, 1.6)); assert.ok(at(10.9, 1.6)); assert.ok(!at(11.2, 1.6)); assert.ok(!at(28, 1.6)); assert.ok(!at(1, 40))
})

test('above its rim a closed shell wears the skin of the wall', () => {
  const y = [2, 2, 2.2, 2.2, 6, 6], at = { getX: () => 0, getY: (i: number) => y[i], getZ: () => 0 }
  assert.deepEqual(aboveRim(at, [0, 1, 2, 3, 4, 5]), { rim: [0, 1, 2], wall: [3, 4, 5] }); assert.deepEqual(aboveRim(at, []), { rim: [], wall: [] })
})

test('a slit of a bell belongs to its outside as deep as the bell says', () => {
  const y = [5, 5, 6], x = [-0.5, 0.5, 0], at = { getX: (i: number) => x[i], getY: (i: number) => y[i], getZ: () => 9 }, hull = { axis: [0, 0] as [number, number], profile: [[10, 0], [10, 14]] as [number, number][] }
  assert.deepEqual(parted(at, [0, 1, 2], hull), { room: [0, 1, 2], open: [] }); assert.deepEqual(parted(at, [0, 1, 2], hull, 1.4), { room: [], open: [0, 1, 2] })
})

test('the closed far shape wears the outer skin also where a flat face cuts into the wall; a near shape keeps what stands in the room', () => {
  const one = mesh(wall(10.6, 5, 1)), way = parted(one.at, one.i, hull).open.length ? 1 : -1, back = -way as 1 | -1, line = 11 + ((9 - 11) * (5.33 - 2.2)) / 5.8
  const cut = wall(line - 0.5, 5, way), shell = mesh(cut, wall(10.6, 5, way), wall(9.4, 5, back)); assert.equal(parted(shell.at, shell.i, hull).open.length, 3, 'black before'); assert.deepEqual([...outsideOf(shell.at, shell.i, hull).open].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5])
  const near = mesh(cut, ...Array.from({ length: 12 }, () => wall(9.4, 5, back))); assert.equal(outsideOf(near.at, near.i, hull).open.length, 0)
})
