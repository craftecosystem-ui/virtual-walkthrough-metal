import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { asked, filesOf, packed, whyStale } from '../../scripts/look/landing-seen.mjs'

const index = { rooms: { crown: { archive: 'a1', skins: { floor: 'crown-floor' } }, iron: { archive: 'b1', skins: {} } }, skins: { 'crown-floor': { colour: '/x.1' } } }, works = { files: { 'w1.glb': '11', 'w1.far.glb': '12', 'w2.glb': '21' } }
const shot = { name: 'crown', at: [0, 1, 2, 3, 4], lens: 49 }, note = { program: 'p', asked: asked(shot), rooms: { crown: { archive: 'a1', packed: packed(index, 'crown') } }, works: { w1: filesOf(works, 'w1') } }
const why = (s: object, o: object) => whyStale(note, s, { index, works, rooms: [], ...o })

test('a picture of the home page is taken again only when something it shows has changed', () => {
  assert.deepEqual(why(shot, {}), []); assert.deepEqual(why({ ...shot, more: [{ at: [1] }], again: true }, {}), [])
  assert.equal(why(shot, { index: { ...index, rooms: { ...index.rooms, iron: { archive: 'b2', skins: {} } } } }).length, 0, 'a room it does not show')
  assert.match(why(shot, { index: { ...index, rooms: { ...index.rooms, crown: { archive: 'a2', skins: {} } } } })[0], /crown a1 > a2/)
  assert.equal(why(shot, { index: { ...index, skins: { 'crown-floor': { colour: '/x.2' } } } }).length, 1, 'a skin of its room')
  assert.match(why(shot, { rooms: ['crown'] })[0], /looks different/); assert.equal(why(shot, { rooms: ['iron'] }).length, 0)
  assert.match(why(shot, { works: { files: { ...works.files, 'w1.far.glb': '13' } } })[0], /work w1/); assert.equal(why(shot, { works: { files: { ...works.files, 'w2.glb': '22' } } }).length, 0)
  assert.match(why({ ...shot, lens: 50 }, {})[0], /another view/); assert.equal(whyStale(undefined, shot, { index, works, rooms: [] }).length, 1)
})
test('many pictures go in pairs to at most twenty machines, a few one to each', () => {
  const y = readFileSync('../.github/workflows/home-pictures.yml', 'utf8'); assert.match(y, /max-parallel: 20\n/); const n = /all\.length > 8 \? Math\.ceil\(all\.length \/ 2\) : all\.length/; assert.match(y, n)
})
