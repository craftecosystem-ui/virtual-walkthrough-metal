import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { en } from '../../src/metal/i18n/en'
import { ofRoom } from '../../src/metal/sound/captions'
import { SOUND_CREDITS } from '../../src/metal/sound/credits'
import type { Name } from '../../src/metal/sound/recorded'
import { hear, roomAt } from '../../src/metal/sound/rooms'
import { sounding, THINGS } from '../../src/metal/sound/things'
import { lay } from '../../src/metal/world/layout'
import { gongOf, LAYOUT, layoutOf, WHOLE } from '../../src/metal/world/plan'

const shelf = JSON.parse(fs.readFileSync('public/sound/index.json', 'utf8')) as Record<string, { kind: string; at?: number[][] }>
const word = (n: string) => (n === 'lid' || n === 'ladle' ? 'kitchen' : n)

test('every thing has its recording, its words and a maker who is named', () => {
  for (const q of THINGS) {
    assert.ok(shelf[q.name]?.at && shelf[q.name].at!.length > 2, q.name); assert.ok(fs.existsSync(`public/sound/${q.name}.mp3`))
    for (const z of q.zones) if (z !== 'round') assert.ok((ofRoom(z) as string[]).includes(word(q.name)), `${q.name} in ${z}`)
    assert.ok(`heard.${word(q.name)}` in en); assert.ok(SOUND_CREDITS.some((s) => s.parts.some((p) => p.as.some((a) => 'word' in a && a.word === `heard.${word(q.name)}`))), q.name)
  }
  for (const n of ['gong', 'horn-great', 'horn-soft']) assert.ok(shelf[n])
})
test('each thing stands in the zone it is said to stand in, and can be heard from there', () => {
  const whole = lay(layoutOf(WHOLE, gongOf(WHOLE))), open = (z: string) => LAYOUT.rooms.some((r) => r.zone === z)
  for (const q of THINGS) for (const [x, z, home] of q.at) { assert.equal(whole.zoneAt(x, z, q.y + 0.2), home, `${q.name} ${x} ${z}`); for (const v of q.zones) if (open(v) && open(home)) assert.ok(hear([x + 2, q.y + 0.5, z], roomAt(v, z), [x, q.y, z], roomAt(home, z)), `${q.name} from ${v}`) }
})
test('a thing rests between two times, never at one pace, and is silent elsewhere', () => {
  for (const q of THINGS) {
    const due = new Map<Name, number>(), at: number[] = []
    for (let t = 0; t < 1200; t += 0.05) { const s = sounding(q.zones[0], [q.at[0][0], q.y, q.at[0][1]], t, due).filter((k) => k.name === q.name); if (s.length) { at.push(t); assert.ok(s.every((k) => k.gain > 0 && k.gain < 1.1 && k.after < 7)) } }
    const rests = at.slice(1).map((t, i) => t - at[i]); assert.ok(at[0] >= 3 && rests.length > 15, q.name); assert.ok(Math.min(...rests) > q.rest[0] - 0.1 && Math.max(...rests) < q.rest[1] + 0.2); assert.ok(new Set(rests.map((r) => r.toFixed(1))).size > 8)
    assert.deepEqual(sounding('dancer', [0, 58, 0], 5000, due), []); assert.equal(due.size, 0)
  }
})
