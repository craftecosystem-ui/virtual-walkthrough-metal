import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { PLAN, ringDone } from '../../src/metal/world/plan'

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
  assert.match(text, /how\.startsWith\('shut:'\)\) node\.visible = !P\.ringDone\(how\.slice\(5\)\)/)
})
