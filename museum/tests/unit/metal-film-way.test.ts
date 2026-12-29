import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { cutAfter, filmAt, GATES, gongAt, moodAt, plateAt, ridesOf } from '../../src/metal/content/course'
import { normalizeFilm } from '../../src/metal/content/check'
import { FILM_STOPS, linesOf, TOUR_STOPS } from '../../src/metal/content/film'
import type { FilmStop } from '../../src/metal/content/types'
import { around } from '../../src/metal/world/flown'
import { FLOORS, LAYOUT, SLOTS } from '../../src/metal/world/plan'

const nearOn = around(JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8'))), stop = (t: number, p: [number, number, number], more: Partial<FilmStop> = {}): FilmStop => ({ t, p, l: [p[0], p[1], p[2] - 10], ...more })

test('the eye of the film passes through no wall, leaf, rail or work', () => {
  for (const stops of [FILM_STOPS, TOUR_STOPS]) assert.deepEqual(nearOn(normalizeFilm(stops)).map((n) => `${n.t} s, ${n.distance} m, ${n.p.join(' ')}: ${n.what}`), [])
})
test('that test sees a wall, a floor, a work, the plate and a closed gate', () => {
  const says = (stops: FilmStop[]) => nearOn(stops).map((n) => n.what).join('; ')
  assert.match(says([stop(0, [15, 3, 0]), stop(4, [15, -4, 0])]), /floor|plate/)
  const s = SLOTS.find((q) => q.room === 'gold')!; assert.notEqual(says([stop(0, [s.x - 2, s.y + 0.02, s.z]), stop(4, [s.x + 2, s.y + 0.02, s.z])]), '')
  assert.match(says([stop(0, [0, 1.62, 14]), stop(4, [0, 1.62, 7], { gong: 'lamp' })]), /closed gate/)
  assert.doesNotMatch(says([stop(0, [0, 1.62, 14], { gong: 'mouth' }), stop(4, [0, 1.62, 7])]), /closed gate|rail/)
  assert.match(says([stop(0, [90, 40, 0]), stop(4, [30, 40, 0]), stop(8, [15, 40, 0])]), /./, 'through the side of the great Bell')
})
test('over a cut nothing is flown, and the pieces on both sides know nothing of each other', () => {
  const a = [stop(0, [0, 0, 0]), stop(4, [0, 0, 8]), stop(5, [500, 0, 0], { cut: true }), stop(9, [500, 0, 8])]
  for (let t = 0; t < 5; t += 0.1) assert.ok(Math.abs(filmAt(a, t).p[0]) < 1e-9, `${t}`); for (let t = 5; t <= 9; t += 0.1) assert.ok(Math.abs(filmAt(a, t).p[0] - 500) < 1e-9, `${t}`)
  assert.deepEqual(filmAt(a, 4.5).p, [0, 0, 8]); assert.deepEqual(cutAfter(a, 1), { from: 4, to: 5 }); assert.equal(cutAfter(a, 5), null)
})
test('the gong carries whoever stands on it: he keeps his height over the plate, which leaves and arrives softly', () => {
  const a = [stop(0, [0, 1.62, 7], { gong: 'mouth' }), stop(30, [2, FLOORS.lamp + 1.62, 7], { gong: 'lamp' }), stop(34, [0, FLOORS.lamp + 1.62, 7])], [r] = ridesOf(a); assert.ok(r.carries)
  let was = 0; for (let t = 0; t <= 34; t += 0.05) { const y = plateAt(a, t); assert.ok(Math.abs(filmAt(a, t).p[1] - y - 1.62) < 1e-6, `${t}`); assert.ok(y >= was - 1e-9 && (y - was) / 0.05 < 3.3, `${t}: ${(y - was) / 0.05} m/s`); was = y }
  assert.equal(gongAt(a, GATES / 2)!.at, 'mouth'); assert.equal(gongAt(a, 15)!.at, null); assert.equal(gongAt(a, 31)!.at, 'lamp')
  const beside = [stop(0, [0, 1.62, 14], { gong: 'mouth' }), stop(30, [0, 1.62, 16], { gong: 'lamp' })]; assert.ok(Math.abs(filmAt(beside, 15).p[1] - 1.62) < 1e-6, 'who stands beside the shaft stays there')
})
test('the film: long enough, its lines can be read out before the next one, and its rides are no faster than the gong goes', () => {
  assert.ok(FILM_STOPS[FILM_STOPS.length - 1].t === 24); const long = TOUR_STOPS[TOUR_STOPS.length - 1].t; assert.ok(long >= 360 && long <= 440, `${long} s`); assert.deepEqual(TOUR_STOPS.slice(0, 7).map((s) => s.p), FILM_STOPS.map((s) => s.p), 'it begins as one arrives'); const lines = linesOf(TOUR_STOPS)
  for (const l of lines) assert.ok(l.end - l.t >= l.say.split(/\s+/).length / 2.6, `“${l.say}” has ${(l.end - l.t).toFixed(1)} s`)
  for (const r of ridesOf(TOUR_STOPS)) for (let t = r.t0; t < r.t1; t += 0.1) assert.ok(Math.abs(plateAt(TOUR_STOPS, t + 0.1) - plateAt(TOUR_STOPS, t)) < 0.34, `the ride at ${r.t0} s is too fast`)
  assert.deepEqual(moodAt([stop(0, [0, 0, 0], { hour: 'gold' }), stop(3, [0, 0, 1], { sky: 'rain' })], 4), { hour: 'gold', sky: 'rain' })
})
test('on the gong a stop is measured from the plate, wherever the film has it', () => {
  const ride = (y: number) => [stop(0, [0, -7.38, 7], { gong: 'fire' }), stop(3, [0, y, 7])]; assert.equal(normalizeFilm(ride(-7.38)).length, 2); assert.throws(() => normalizeFilm(ride(-8.9)), /under the floor/)
  assert.throws(() => normalizeFilm([stop(0, [0, -7.38, 7]), stop(3, [0, -7.38, 6])]), /under the floor/, 'no stop says that it stands below')
  assert.throws(() => normalizeFilm([stop(0, [0, 1.62, 7], { gong: 'house' }), stop(3, [0, 1.62, 6])]), /under the floor/, 'the gong stands above'); assert.throws(() => normalizeFilm([stop(0, [0, 40, 200], { gong: 'fire' }), stop(3, [0, -20, 120])]), /under the floor/)
})
test('a long list and what a stop may say pass the check; what it does not know is refused', () => {
  const many = Array.from({ length: 150 }, (_, i) => stop(i, [0, 40 + i / 10, 200])); assert.equal(normalizeFilm(many).length, 150)
  const [, b] = normalizeFilm([stop(0, [0, 40, 200]), stop(2, [0, 40, 190], { sky: 'storm', cut: true, gong: 'sky', strike: true })]); assert.deepEqual([b.sky, b.cut, b.gong, b.strike], ['storm', true, 'sky', true])
  for (const bad of [{ sky: 'snow' }, { gong: 'crown' }, { cut: 'yes' }]) assert.throws(() => normalizeFilm([stop(0, [0, 40, 200]), { ...stop(2, [0, 40, 190]), ...bad }])); assert.ok(LAYOUT.rooms.length > 0)
})
