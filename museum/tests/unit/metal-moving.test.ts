import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { MOVING, oldPlaces } from '../../scripts/plan/moving.mjs'

const { stands } = JSON.parse(readFileSync(new URL('../../src/metal/world/drawn.json', import.meta.url), 'utf8')) as { stands: { id: string; room: string; level: string }[] }

test('places that are out of date are told aloud, room by room, and no others', () => {
  const list = [{ room: 'gold', level: 'mouth' }, { room: 'iron', level: 'mouth' }, { room: 'voice-west', level: 'voice' }, { room: 'voice-hall-north', level: 'voice' }]
  const said = oldPlaces(list, ['iron', 'voice', 'brass']); assert.equal(said.length, 2); assert.match(said[0], /1 stands of iron/); assert.match(said[1], /2 stands of voice/)
})
test('every room on the list has stands in the plan, so that no name is misspelt', () => { for (const r of MOVING) assert.equal(oldPlaces(stands, [r]).length, 1, r) })
