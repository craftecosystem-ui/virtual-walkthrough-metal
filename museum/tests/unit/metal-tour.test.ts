import assert from 'node:assert/strict'
import test from 'node:test'
import { bundledContent } from '../../src/metal/content/seed'
import { ENGLISH, tongue } from '../../src/metal/i18n/core'
import { by, Lead } from '../../src/metal/tour/lead'
import { lookAt, placesFor, staying, STOPS, wordsAt } from '../../src/metal/tour/stops'
import { REST } from '../../src/metal/world/body'
import { FIRST, PLAN } from '../../src/metal/world/plan'
import { Stroll } from '../../src/metal/world/way'
import { robot, say } from './metal-robot'

const EN = tongue('en', ENGLISH), places = placesFor(bundledContent().pieces), DT = 1 / 30, HUSHED = 2.2
const r = robot(FIRST); r.c.posts = PLAN.stands.filter((s) => FIRST(s.room)).map((s) => ({ x: s.x, z: s.z, r: s.r, y0: s.floor - 0.2, y1: s.floor + 2.4 }))
const at = () => ({ x: r.b.p.x, y: r.b.p.y, z: r.b.p.z })
function lead(to: { x: number; y: number; z: number }): { bad: string; secs: number } {
  const route = r.way.find(at(), to); if (!route?.whole) return { bad: `no way from ${say(at())} to ${say(to)}`, secs: 0 }
  const l = new Lead(r.way, route.path); let t = 0, asked = 0, walk = null as Stroll | null, still = 0, seen = at()
  for (; t < 90; t += DT) {
    if (by(r.b.p, l.end, 0.3, r.g)) return { bad: Math.abs(r.b.p.y - to.y) < 0.8 ? '' : `at the wrong height: ${say(at())}`, secs: t }
    asked -= DT; if (asked <= 0) { asked = 0.12; walk = new Stroll([l.next(r.b.p)], r.b.p, walk?.time ?? 0) }
    const ask = { ...REST }; walk!.step(r.b, DT, ask); r.tick(ask, DT); if (r.b.lost || r.b.fell) return { bad: `fell near ${say(r.b.lostAt)} on the way to ${say(to)}`, secs: t }
    still += DT; if (Math.hypot(r.b.p.x - seen.x, r.b.p.z - seen.z) > 0.25) { seen = at(); still = 0 } if (still > 2.5) return { bad: `stuck at ${say(at())} on the way to ${say(to)}`, secs: t }
  }
  return { bad: `too long on the way to ${say(to)}`, secs: t }
}

test('every stop of the short tour is there, stands on a floor and has its words', () => {
  assert.equal(places.length, STOPS.length)
  for (const p of places) {
    const [x, z, , , y] = p.pose, w = wordsAt(p, EN); assert.ok(w.title, p.stop.id); assert.ok(w.text || p.stop.id === 'leaves', p.stop.id)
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
