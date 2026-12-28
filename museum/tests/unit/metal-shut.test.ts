import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { hallOf } from '../../src/metal/engine/until'
import { openOf, PLAN, ringDone, stopsOf, WHOLE } from '../../src/metal/world/plan'

type Done = typeof ringDone
const STOREYS = ['fire', 'house', 'market', 'field', 'voice', 'body', 'sky'], marked = (...finished: string[]) => ({ rooms: PLAN.rooms, finished })

function faults(done: Done): string[] {
  const out: string[] = []
  for (const s of STOREYS) {
    if (done(s, { rooms: PLAN.rooms })) out.push(`${s} is open without any mark`)
    if (done(s, marked())) out.push(`${s} is open with an empty list`)
    if (!done(s, marked(s))) out.push(`${s} stays closed though its ring is finished`)
    for (const other of STOREYS) if (other !== s && done(other, marked(s))) out.push(`${other} opens with ${s}`)
  }
  for (const s of ['', 'attic', 'House', 'hous', 'house-hall-north']) if (done(s, marked(...STOREYS, s))) out.push(`"${s}" is unknown and open`)
  return out
}

test('a gate stays closed until the ring behind it is marked finished', () => { assert.deepEqual(faults(ringDone), []) })

test('the check sees a rule that is wrong', () => {
  assert.ok(faults(() => true).length); assert.ok(faults(() => false).length)
  assert.ok(faults((s, plan = PLAN) => !!plan.finished?.includes(s)).some((f) => f.includes('unknown')))
  assert.ok(faults((s, plan = PLAN) => plan.rooms.some((r) => r.id === `${s}-hall-north`)).some((f) => f.includes('without any mark')))
})

test('the engine asks this rule for every piece that closes a gate', () => {
  const text = readFileSync(new URL('../../src/metal/engine/house.ts', import.meta.url), 'utf8')
  assert.match(text, /how\.startsWith\('shut:'\)\) \{ const own = node; p\.shutters\.push\(\{ node, hall: hallOf\(how\.slice\(5\), name\)/)
})
test('every storey where the gong stops and visitors may enter gives way at both gates, the Lamp too, and no other does', () => {
  const now = openOf(PLAN), stops = stopsOf(WHOLE).map((s) => s.id).filter((s) => PLAN.rooms.some((r) => r.id === `${s}-hall-north`)); assert.ok(stops.includes('lamp') && stops.length > 6)
  for (const s of stops) for (const side of ['north', 'south']) assert.equal(hallOf(s, `shutter-${side}`), now(`${s}-hall-${side}`) ? `${s}-hall-${side}` : null, `${s} ${side}`)
  assert.equal(hallOf('lamp', 'meet-north'), 'lamp-hall-north'); assert.equal(hallOf('market', 'meet-north', openOf({ rooms: PLAN.rooms, finished: ['house'] })), null); assert.equal(hallOf('lamp', 'meet-north', openOf({ rooms: PLAN.rooms })), 'lamp-hall-north')
})
test('a gate stays closed until the hall behind it is here, so that nobody sees the sky through it', () => {
  assert.equal(hallOf('market', 'shutter-north'), 'market-hall-north'); assert.equal(hallOf('lamp', 'wall-south'), 'lamp-hall-south'); assert.equal(hallOf('lamp', 'leaf'), null)
  for (const s of STOREYS) if (ringDone(s)) for (const side of ['north', 'south']) assert.ok(PLAN.rooms.some((r) => r.id === hallOf(s, `meet-${side}`)), `${s} ${side}`)
  const text = readFileSync(new URL('../../src/metal/engine/house.ts', import.meta.url), 'utf8'); assert.match(text, /standsIn\(u\.node, !!q && this\.suites\.some\(\(r\) => r\.state === 'here' && r\.places\.includes\(q\)\), u\.cell\)/)
})
