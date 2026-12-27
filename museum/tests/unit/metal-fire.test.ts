import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { colourLevels } from '../../scripts/rooms/skins.mjs'
import { mirrored } from '../../scripts/rooms/names.mjs'
import { cellIn } from '../../src/metal/engine/lists'
import { bedGoes, awaitedIn, standFirst, standsIn, under, usable } from '../../src/metal/engine/until'
import { ECHOES, echoOf, FORGE, PORTALS } from '../../src/metal/sound/rooms'
import { PIECES } from '../../src/metal/world/collection'
import { lay } from '../../src/metal/world/layout'
import { outline } from '../../src/metal/world/outline'
import * as P from '../../src/metal/world/plan'
import { sightOf } from '../../src/metal/world/sight'
import { robot } from './metal-robot'

const src = (f: string) => fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8')
const marked = (...finished: string[]) => P.openOf({ rooms: P.PLAN.rooms, finished }), OPEN = marked('fire'), SHUT = P.openOf({ rooms: P.PLAN.rooms })
const ids = (part: P.Part) => P.PLAN.rooms.filter((r) => part(r.id)).map((r) => r.id)
/** The rule as it stood before the word. */
const before: P.Part = (id) => {
  const r = P.PLAN.rooms.find((q) => q.id === id); if (!r) return false
  if (id.startsWith('hold-')) return false // the Hold has a word of its own
  if (r.ramp) return r.ramp.from !== 'fire'
  if (r.level === 'fire' || r.level === 'lip') return false
  return ['mouth', 'lamp', 'crown'].includes(r.level) || /^[a-z]+-(north|south)$/.test(r.id)
}
const low = P.PLAN.rooms.filter((r) => r.level === 'fire' || r.ramp?.from === 'fire').map((r) => r.id)

test('without the word nothing is different: rooms, stops, stands, places to arrive, sound', () => {
  for (const part of [SHUT, marked(), marked('lip', 'mouth', 'House', 'Fire')]) { assert.deepEqual(ids(part), ids(before)); assert.deepEqual(P.gongOf(part).stops.map((s) => s.id), ['mouth', 'lamp']); assert.deepEqual(P.bedsOf(part), []) }
  assert.ok(!P.PLAN.finished?.includes('fire'), 'the Fire opens only after it has been seen; this line and the next go away with it')
  assert.deepEqual(ids(P.FIRST), ids(before)); assert.ok(!P.ZONES.some((z) => z.id === 'fire' || z.id === 'ironworks')); assert.ok(!P.SLOTS.some((s) => low.includes(s.room))); assert.ok(!ECHOES.includes(FORGE)); assert.ok(!PORTALS.some((q) => q.a === 'fire' || q.b === 'fire'))
})
test('the word opens the lowest floor whole, and nothing else', () => {
  assert.equal(low.length, 8); assert.deepEqual(ids(OPEN).filter((id) => !before(id)).sort(), [...low].sort()); assert.deepEqual(ids(before).filter((id) => !OPEN(id)), [])
  const gong = P.gongOf(OPEN); assert.deepEqual(gong.stops.map((s) => s.id), ['fire', 'mouth', 'lamp']); assert.equal(gong.y, 0, 'the gong still waits at the Round'); assert.equal(P.bedsOf(OPEN).length, 8)
})
test('one arrives on free floor in the right room', () => {
  for (const z of ['fire', 'ironworks'] as const) {
    const [id, [x, y]] = P.ARRIVE[z]!, r = P.PLAN.rooms.find((q) => q.id === id)!; assert.equal(P.zoneNamed(r.name), z); assert.ok(outline({ k: 'poly', p: r.p }).holds(x, y, 0.8), z)
    for (const s of P.PLAN.stands.filter((q) => q.level === 'fire')) assert.ok(Math.hypot(s.x - x, s.z - y) > s.r + 0.6, `${z} arrives in ${s.id}`)
  }
})
test('down with the gong, out into the hall, and up by either stair', () => {
  const r = robot(OPEN); r.c.posts = P.PLAN.stands.filter((s) => OPEN(s.room)).map((s) => ({ x: s.x, z: s.z, r: s.r, y0: s.floor - 0.2, y1: s.floor + 2.4 })); r.gong.set('mouth'); r.b.place(0, 0, 7.4); assert.ok(r.gong.send('fire')); let t = 0, most = 0
  for (; !(r.gong.still && r.gong.y === P.FLOORS.fire) && t < 60; t += 1 / 60) { r.tick({}, 1 / 60); most = Math.max(most, Math.abs(r.b.p.y - r.gong.y)) } assert.ok(t < 60); assert.ok(most < 0.05, `${most} m off the floor of the gong`); assert.equal(r.b.lost, 0)
  for (const s of [1, -1]) { assert.equal(r.go({ x: 0, y: P.FLOORS.fire, z: s * 15 }), ''); assert.equal(r.go({ x: 0, y: 0, z: s * -19 }), ''); assert.equal(r.go({ x: 0, y: P.FLOORS.fire, z: s * 15 }), '') }
})

const gong = P.gongOf(OPEN), tube = { r: P.SHAFT.r, out: P.SHAFT.r + P.SHAFT.wall, top: P.FLOORS.crown, leaf: 1, opening: 2.6, gong }, HALLS = ['fire-hall-north', 'fire-hall-south', 'fire-east', 'fire-west']
const made = (pit = true) => { const s = sightOf(lay(P.layoutOf(OPEN, gong)), P.isAir, tube); if (pit) s.pit(HALLS, -1, ['round']); return s }
test('the pit is seen from the edge of the Round once the gong has risen, not from a gong above it nor from afar', () => {
  const s = made(), fire = (x: number, y: number, z: number) => HALLS.filter((h) => s.look({ x, y, z })?.rooms.has(h)).length; gong.set('lamp'); assert.equal(fire(0, 1.62, 12), 4); assert.equal(fire(0, P.FLOORS.lamp + 1.62, 7.4), 0)
  const far = P.PLAN.bells.find((b) => b.id === 'gold')!.centre; assert.equal(fire(far[0], 1.62, far[1]), 0)
  gong.y = 20; assert.equal(fire(0, 21.62, 7.4), 0, 'the gong closes the shaft below it'); gong.y = -5; assert.equal(fire(0, -3.38, 7.4), 4, 'on the way down it opens'); gong.set('mouth')
  assert.equal(fire(0, 1.62, 12), 4, 'through the ring around the docked gong'); assert.equal(fire(0, 1.62, 16), 0)
})
test('from the hall one looks up the shaft and into the Round', () => {
  gong.set('lamp'); const s = made(), up = s.look({ x: 0, y: -7.38, z: 15 })!; assert.ok(up.rooms.has('shaft') && up.rooms.has('round')); assert.ok(up.high > 20, `up to ${up.high.toFixed(0)} m`); assert.equal(up.low, -Infinity); gong.set('mouth')
})
test('a museum without such a pit sees what it saw', () => {
  const a = sightOf(lay(P.LAYOUT), P.isAir, { ...tube, gong: P.THE_GONG }); for (const e of [{ x: 0, y: 1.62, z: 12 }, { x: 0, y: 1.62, z: 7.4 }, { x: 0, y: 1.62, z: 19.6 }]) { const p = a.look(e)!, q = P.SIGHT.look(e)!; assert.deepEqual([[...p.rooms].sort(), p.low, p.high], [[...q.rooms].sort(), q.low, q.high]) }
})

test('the disc that stands for the melt goes exactly while the melt itself is shown', () => {
  const cell = { at: 1, lists: [['a'], ['b']] }; assert.equal(standsIn('a', false, null), true); assert.equal(standsIn('a', true, null), false); assert.equal(standsIn('b', false, cell), true); assert.equal(standsIn('a', false, cell), false, 'another step is shown'); assert.equal(standsIn('b', true, cell), false); assert.equal(standsIn('b', false, { ...cell, at: -1 }), false)
  const s = src('src/metal/engine/house.ts'); assert.ok(s.indexOf('u.node.visible = standsIn(') > s.indexOf('p.root.visible = on'), 'asked after the rooms of this picture are known'); assert.match(s, /q\.places\.some\(\(r\) => r\.root\.visible \|\| r\.hid\) \|\| under\(q\.info\.above, eye\.y\)/)
})
test('from above either the stand-in or the room is there, and the plain walls only for who is below', () => {
  assert.ok(!under(-2, 1.62) && under(-2, -7.4) && !under(undefined, -7.4)); const s = src('src/metal/engine/house.ts'), p = src('src/metal/engine/plain.ts')
  assert.ok(s.indexOf('this.e.plain?.veil(veiled)') > s.indexOf('u.node.visible = standsIn(')); assert.match(s, /q\.state !== 'here' && p\.root\.visible && u\.node\.visible/, 'no stand-in drawn, no veil'); assert.match(p, /!hidden\(s\.of, this\.gone, this\.veiled\)/); assert.match(p, /if \(!turned\.length\) return/, 'built anew only when it changes')
})
const picture = (top: number, want: number, steps = [2, 1, 0]) => ({ top, want, aim: (k: number) => steps.find((q) => q <= k) ?? 0 })
test('a picture may replace a stand-in when it is there and at most one step too coarse', () => {
  assert.ok(!usable(picture(99, 2)), 'nothing there'); assert.ok(!usable(picture(99, 99)), 'nothing there, though nobody asks'); assert.ok(usable(picture(2, 99))); assert.ok(usable(picture(2, 5)), 'from afar the coarsest will do'); assert.ok(usable(picture(2, 1))); assert.ok(!usable(picture(2, 0)), 'two steps too coarse'); assert.ok(usable(picture(1, 0)))
})
test('the room waits for that as long as anything moves, and lets others load meanwhile', () => {
  const s = src('src/metal/engine/house.ts'), whole = s.slice(s.indexOf('private async whole('), s.indexOf('private async bring(')); assert.match(whole, /usable\(p\) \|\| without\.has\(p\.url\)/); assert.match(whole, /!s\.pictures\.every\(here\) && !patience\.ended\(/); assert.match(whole, /this\.count--; try .* finally \{ this\.count\+\+ \}/); assert.ok(!/i < \d|failed/.test(whole), 'no number of tries, and a picture that failed once does not count as there')
  assert.ok(s.indexOf('await this.whole(s)') < s.indexOf("s.state = 'here'")); assert.match(s, /catch \(x\) \{ if \(!this\.dead\) \{ console\.warn\('\[metal\] room not here', s\.id, x\); s\.gave = fell\(s\.id, x\) \} this\.clear\(s\)/, 'a room that fails goes back to away, and its stand-in stays')
})
test('the room with the stand-in comes before the room it stands in for', () => {
  const by = awaitedIn({ 'shaft-mouth': { moves: { 'pit-embers': 'until:fire', 'pit-lining': 'until:fire', leaf: { degrees: 90 }, gate: 'shut:house' } }, round: {} }); assert.deepEqual([...by].map(([k, v]) => [k, [...v]]), [['fire', ['shaft-mouth']]])
  const list = (...l: [string, number][]) => l.map(([id, k]) => ({ k, s: { id } })), first = (...l: [string, number][]) => standFirst(list(...l), by)?.s.id
  assert.equal(first(['fire', 2], ['round', 3], ['shaft-mouth', 9]), 'shaft-mouth'); assert.equal(first(['round', 1], ['fire', 2], ['shaft-mouth', 9]), 'round'); assert.equal(first(['fire', -90], ['shaft-mouth', 9]), 'fire', 'who stands in the Fire gets it first'); assert.equal(first(['fire', 2], ['round', 3]), 'fire', 'a holder that is here or failed holds up nobody'); assert.equal(first(), undefined)
})
test('lamps nobody may see in metal are left out of the highlights, and a changed bake is noticed', () => {
  const lamp = (size: number[], power = [44, 8.8, 0.88]) => ({ at: [0, 0, 0], size, power }), rim = Array.from({ length: 10 }, () => lamp([6, 0.3])), foot = lamp([3.4, 1]), half = lamp([1, 0.95], [155, 200, 250]), dim = lamp([1, 0.95], [229.4, 296, 370]), all = [lamp([15, 15], [3469.33, 1762.42, 664.38]), ...rim, foot, half, dim, dim, dim], dark = [{ size: [15, 15], count: 1 }, { size: [6, 0.3], count: 10 }, { size: [1, 0.95], power: [229.4, 296, 370], count: 3 }]
  assert.deepEqual(mirrored(all, dark), [foot, half]); assert.deepEqual(mirrored(all), all, 'a room that names none keeps all'); assert.deepEqual(mirrored([foot, { ...half, dark: true }]), [foot]); assert.throws(() => mirrored(all.slice(1), dark), /means 1 lamps and fits 0/)
})
test('a lamp may be named by its place, and none that is left out was ever a light of the works', () => {
  const lamp = (x: number) => ({ at: [x, 9.5, 0], power: [1, 1, 1] }), all = [lamp(21.52), lamp(-21.52), lamp(10.76)]; assert.deepEqual(mirrored(all, [{ at: [21.52, 9.5, 0], count: 1 }]), all.slice(1)); assert.throws(() => mirrored(all, [{ at: [20, 9.5, 0], count: 1 }]), /fits 0/)
  const m = src('src/metal/engine/metal.ts'), work = m.slice(m.indexOf('const WORK_VS'), m.indexOf('const GLASS_VS')); assert.ok(work.length > 1000 && !/uBeam/.test(work), 'the shader of the works reads no beam')
})
test('seen from above the whole room shows its last step', () => { assert.match(src('src/metal/engine/house.ts'), /over = s\.info\.above !== undefined && eye\.y > s\.info\.above/); const a = JSON.parse(src('scripts/rooms/added.json')) as Record<string, object>; assert.deepEqual(a.fire, { above: -2, pit: -1, sees: ['round'] }) })
test('both rooms sound alike, of brick and earth', () => { assert.equal(echoOf('fire'), 'forge'); assert.equal(echoOf('ironworks'), 'forge'); assert.equal(echoOf('lamps'), 'hall') })
test('no work of the collection is named for a machine, so no label can name its maker', () => { const beds = new Set(P.PLAN.stands.filter(P.isBed).map((s) => s.id)); assert.equal(beds.size, 8); assert.deepEqual(PIECES.filter((p) => beds.has(p.slot)).map((p) => p.id), []) })
test('the timing script takes the mouth by its name, not by its place in the row', () => { const s = src('scripts/look/time.mjs'); assert.match(s, /stops\.filter\(\(q\) => q\.id !== 'mouth'\)/); assert.ok(!s.includes('stops.slice(')) })
test('a glow finer than its colour keeps its points', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glow-')), at = (n: string) => path.join(dir, n), grey = (n: number, f: (i: number) => number) => sharp(Buffer.from(Uint8Array.from({ length: n * n }, (_, i) => f(i))), { raw: { width: n, height: n, channels: 1 } }).png()
  try {
    await grey(8, () => 40).toFile(at('c.png')); await grey(16, (i) => (i % 2 ? 255 : 0)).toFile(at('g.png')); await grey(4, () => 200).toFile(at('s.png'))
    const [a] = await colourLevels(at('c.png'), { glow: at('g.png') }), [b] = await colourLevels(at('c.png'), { glow: at('s.png') }); assert.equal(a.w, 16); assert.ok(a.data[3] === 255 && a.data[7] === 0, 'the thin lines are not blurred'); assert.equal(b.w, 8, 'a coarser glow changes nothing')
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})
test('taking a new plan keeps the word', () => assert.match(src('scripts/plan/take.mjs'), /\.\.\.\(had && \{ finished: had \}\)/))

test('the embers that stand for the Fire from outside give way to it on the gong, on the stairs and in the hall, and stay for who is outside', () => {
  for (const e of [{ x: 0, z: 7.6 }, { x: 0, z: 11.9 }, { x: 23.9, z: 0 }]) { assert.equal(bedGoes(e, true), true); assert.equal(bedGoes(e, false), false, 'the true Fire is not there yet') } assert.equal(bedGoes({ x: 0, z: 40 }, true), false)
  const s = src('src/metal/engine/house.ts'); assert.match(s, /c\.id === 'fire' && this\.inside \? -2/); assert.match(s, /if \(s\.id === 'outside'\) for \(const f of p\.flames\.children\) f\.visible = !this\.inside/)
})
test('the bed of embers has a cell with a name, so that the rule for it finds it', () => {
  assert.equal(cellIn('ember@fire', 'ember@fire_1'), 'fire'); assert.equal(cellIn('', 'gilt@wall-3'), 'wall-3'); assert.equal(cellIn('ring-house', 'mesh', { 'ring-house': {} }), 'ring-house'); assert.equal(cellIn('floor', 'mesh', { 'ring-house': {} }), '')
  assert.match(src('src/metal/engine/house.ts'), /const id = cellIn\([^;]+\); let c = cells\.get\(id\); if \(!c\) cells\.set\(id, \(c = \{ id, /)
})
