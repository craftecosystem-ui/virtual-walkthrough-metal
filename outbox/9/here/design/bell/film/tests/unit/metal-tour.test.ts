import assert from 'node:assert/strict'
import test from 'node:test'
import { bundledContent } from '../../src/metal/content/seed'
import { ENGLISH, tongue } from '../../src/metal/i18n/core'
import { FILM_CUES, FILM_STOPS, filmAt, linesOf } from '../../src/metal/content/film'
import { by, Lead } from '../../src/metal/tour/lead'
import { openFrom, shutOn, spaceAt } from '../../src/metal/tour/open'
import { doneText, LENGTHS, lookAt, placesFor, staying, stopsOf, wordsAt } from '../../src/metal/tour/stops'
import { Opening, pressed } from '../../src/metal/xr/opening'
import { REST } from '../../src/metal/world/body'
import { FIRST, PLAN } from '../../src/metal/world/plan'
import { Stroll } from '../../src/metal/world/way'
import { robot, say } from './metal-robot'

const EN = tongue('en', ENGLISH), obstacles = PLAN.stands.filter((s) => FIRST(s.room)).map((s) => ({ x: s.x, z: s.z, r: s.r, y0: s.floor - 0.2, y1: s.floor + 2.4 })), places = placesFor(bundledContent().pieces, 'short', { obstacles }), DT = 1 / 30, HUSHED = 2.2
const r = robot(FIRST); r.c.posts = obstacles
const at = () => ({ x: r.b.p.x, y: r.b.p.y, z: r.b.p.z })
function lead(to: { x: number; y: number; z: number }): { bad: string; secs: number } {
  const route = r.way.find(at(), to); if (!route?.whole) return { bad: `no way from ${say(at())} to ${say(to)}`, secs: 0 }
  const l = new Lead(r.way, route.path); let t = 0, asked = 0, walk: Stroll | null = null, still = 0, seen = at()
  for (; t < 90; t += DT) {
    if (by(r.b.p, l.end, 0.3, r.g)) return { bad: Math.abs(r.b.p.y - to.y) < 0.8 ? '' : `at the wrong height: ${say(at())}`, secs: t }
    asked -= DT; if (asked <= 0) { asked = 0.12; walk = new Stroll([l.next(r.b.p)], r.b.p, walk?.time ?? 0) }
    const ask = { ...REST }; walk!.step(r.b, DT, ask); r.tick(ask, DT); if (r.b.lost || r.b.fell) return { bad: `fell near ${say(r.b.lostAt)} on the way to ${say(to)}`, secs: t }
    still += DT; if (Math.hypot(r.b.p.x - seen.x, r.b.p.z - seen.z) > 0.25) { seen = at(); still = 0 } if (still > 2.5) return { bad: `stuck at ${say(at())} on the way to ${say(to)}`, secs: t }
  }
  return { bad: `too long on the way to ${say(to)}`, secs: t }
}

test('every stop of the short tour is there, stands on a floor and has its words', () => {
  assert.equal(places.length, stopsOf('short').length)
  for (const p of places) {
    const [x, z, , , y] = p.pose, w = wordsAt(p, EN); assert.ok(w.title, p.stop.id); assert.ok(w.text, p.stop.id)
    r.gong.set(y > 1 ? 'lamp' : 'mouth'); const f = r.way.stand(x, z, y); assert.ok(Math.abs(f - y) < 0.3, `${p.stop.id} stands at ${f}, not at ${y}`)
  }
})
test('the short tour is walked from the last link to the dancer, never leaves the floor, and takes four to six minutes', () => {
  r.gong.set('mouth'); const [x, z, , , y] = places[0].pose; r.b.place(x, y, z); r.b.lost = r.b.fell = 0; r.metres = 0
  let walked = 0, stood = 0; const bad: string[] = [], lines: string[] = []
  places.forEach((p, i) => {
    const to = { x: p.pose[0], y: p.pose[4], z: p.pose[1] }, stay = staying(p, wordsAt(p, EN).text); let go = 0, here = stay
    if (p.stop.ride) {
      assert.ok(r.gong.aboard(r.b.p), 'on the gong'); assert.ok(r.gong.send(p.stop.ride)); let t = 0, most = 0
      while (!(r.gong.still && r.gong.stops[r.gong.at].id === p.stop.ride) && t < 60) { r.tick({}, DT); t += DT; most = Math.max(most, Math.abs(r.b.p.y - r.gong.y)) }
      assert.ok(t < 60); assert.ok(most < 0.05); here = t + HUSHED
    } else if (i) { const l = lead(to); if (l.bad) { bad.push(`${p.stop.id}: ${l.bad}`); if (to.y > 1) r.gong.set('lamp'); r.b.place(to.x, to.y, to.z); r.b.lost = r.b.fell = 0 } go = l.secs }
    for (let t = 0; t < 1; t += DT) r.tick({}, DT)
    walked += go; stood += here; lines.push(`${p.stop.id.padEnd(7)} on the way ${go.toFixed(1).padStart(5)} s, there ${here.toFixed(1).padStart(5)} s, at ${say(at())}`)
  })
  console.log(lines.join('\n')); console.log(`${r.metres.toFixed(0)} m, ${((walked + stood) / 60).toFixed(1)} minutes: ${walked.toFixed(0)} s on the way, ${stood.toFixed(0)} s standing`)
  assert.deepEqual(bad, []); assert.equal(r.b.lost, 0); assert.ok(walked + stood > 240 && walked + stood < 360)
})
test('the head turns only while one stands there, slowly, and comes to rest before the words end', () => {
  for (const p of places) {
    const stay = p.stop.ride ? 30 : staying(p, wordsAt(p, EN).text); let was = lookAt(p.stop.looks, 0), most = 0
    for (let t = DT; t < stay; t += DT) { const now = lookAt(p.stop.looks, t); most = Math.max(most, Math.hypot(now.yaw - was.yaw, now.pitch - was.pitch) / DT); was = now }
    const end = p.stop.looks[p.stop.looks.length - 1]; assert.ok(Math.abs(was.yaw - end.yaw) < 0.5 || Math.abs(Math.abs(was.yaw - end.yaw) - 360) < 0.5, `${p.stop.id} still turning`); assert.ok(most < 80, `${p.stop.id} turns at ${most.toFixed(0)} degrees a second`)
  }
})
test('the walk keeps out of closed rooms and tells nothing of them', () => {
  const pieces = bundledContent().pieces, two = openFrom(['bidri', 'crown']), none = openFrom([]); for (const l of LENGTHS) { assert.equal(placesFor(pieces, l, { open: none, obstacles }).length, 0); const q = placesFor(pieces, l, { open: two, obstacles }); assert.ok(q.length); for (const p of q) assert.ok(['bidri', 'crown'].includes(p.stop.space), p.stop.id) }
  assert.ok(!doneText(EN, two).includes('gong')); assert.equal(openFrom(['gong'])('gong'), false); assert.equal(openFrom(['gong', 'shaft'])('gong'), true); assert.equal(openFrom(['crown'], ['crown'])('crown'), false)
  assert.equal(spaceAt({ x: 0, y: 0, z: 100 }), 'chain'); assert.equal(shutOn({ x: 0, y: 0, z: 150 }, [{ x: 0, y: 0, z: 60 }], openFrom(['start', 'gate'])), 'chain'); assert.equal(shutOn({ x: 0, y: 0, z: 150 }, [{ x: 0, y: 0, z: 60 }], openFrom(['start', 'chain', 'gate'])), null)
})
test('the longer walks have more stops, each once, and every work is there', () => {
  const n = LENGTHS.map((l) => placesFor(bundledContent().pieces, l, { obstacles })); assert.ok(n[0].length < n[1].length && n[1].length < n[2].length)
  LENGTHS.forEach((l, i) => { assert.equal(n[i].length, stopsOf(l).length, l); assert.equal(new Set(n[i].map((p) => p.stop.id)).size, n[i].length, l) })
})
test('the film lasts a minute at most and ends where the visitor stands', () => {
  const end = FILM_STOPS[FILM_STOPS.length - 1], [x, , z] = filmAt(FILM_STOPS, end.t).p; assert.ok(end.t <= 60); assert.ok(Math.hypot(x, z - 150) < 0.01); assert.equal(linesOf(FILM_STOPS).length, 5); assert.ok(FILM_CUES.every((c) => c.t < end.t))
})
test('the opening in a headset turns only in the dark and can be left at any moment', () => {
  const o = new Opening(); let t = 0, turns = 0; for (; o.on && t < 60; t += DT) { const dark = o.shade; if (o.step(DT)) { turns++; assert.ok(dark > 0.85, `turned at ${dark}`) } } assert.equal(turns, 2); assert.ok(t < 20)
  for (const from of [0, 0.2, 3, 6.8, 7.1, 12]) { const q = new Opening(); for (let k = 0; k < from; k += DT) q.step(DT); q.leave(); let more = 0; while (q.on && more < 9) { q.step(DT); more += DT } assert.ok(more < 0.8, `${from}: ${more}`) }
  assert.equal(pressed([{ gamepad: { buttons: [{ pressed: false }], axes: [0, 0.2] } }]), false); assert.equal(pressed([{ gamepad: { buttons: [{ pressed: false }, { pressed: true }], axes: [] } }]), true)
})
