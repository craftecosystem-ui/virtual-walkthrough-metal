import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { FEATURE_GROUPS } from '../../app/landing/cards'
import { FILM_STOPS } from '../../src/metal/content/film'
import { STOPS, placesFor, stopsOf } from '../../src/metal/tour/stops'
import { PIECES } from '../../src/metal/world/collection'
import * as P from '../../src/metal/world/plan'
import { ROOM_ONLY, roomOnly } from '../../src/metal/world/roomOnly'

const src = (f: string) => fs.readFileSync(f, 'utf8')
test('the Vicarello goblet is on the list, with its enlargement and its twin', () => { assert.ok(roomOnly('5228e610') && roomOnly('5228e610*') && roomOnly('5228e610~')); assert.ok(!roomOnly(PIECES.find((p) => !ROOM_ONLY.includes(p.id))!.id)) })
test('no guided walk stops before it, neither ours nor one the curators put together', () => {
  const stand = P.SLOT_BY_ID['silver-11']; assert.ok(stand); const goblet = { ...PIECES.find((p) => p.slot.startsWith('silver-'))!, id: '5228e610', slot: 'silver-11' }, all = [...PIECES.filter((p) => p.slot !== 'silver-11'), goblet], round = [] as never
  assert.deepEqual(stopsOf(['5228e610'], all, round), []); assert.ok(STOPS.every((s) => !s.piece || !roomOnly(s.piece))); const own = { ...STOPS.find((s) => s.piece)!, piece: '5228e610' }; assert.ok(placesFor(all, [own]).every((q) => q.piece === undefined))
})
test('no picture that is made to be shared, and no film, draws it; the photograph of a visitor does', () => {
  const works = src('src/metal/engine/works.ts'); assert.match(works, /away = this\.forShow \|\| this\.e\.film\.playing/); assert.match(works, /!\(away && roomOnly\(q\.piece\.id\)\)/)
  assert.match(src('src/metal/engine/engine.ts'), /this\.works\.forShow = true; try \{ this\.frame\(1e-4\) \} finally \{ this\.works\.forShow = false \}/)
  assert.match(src('src/metal/ui/Card.tsx'), /e\.pictured\(\)/); assert.doesNotMatch(src('src/metal/ui/Card.tsx'), /e\.frame\(/); assert.doesNotMatch(src('src/metal/ui/session.ts'), /pictured|forShow/); assert.match(src('src/metal/engine/engine.ts'), /async photograph\([^\n]*\n[^\n]*this\.frame\(1e-4\)/); assert.match(src('src/metal/ui/Inspect.tsx'), /offered\('card'\) && !roomOnly\(p\.id\)/)
  assert.match(src('scripts/look/home.mjs'), /works\.forShow = true/); const at = P.SLOT_BY_ID['silver-11']; for (const k of FILM_STOPS) assert.ok(Math.hypot(k.p[0] - at.x, k.p[2] - at.z) > 40, `the film passes at ${k.t} s`)
})
test('neither the home page nor a game names it', () => {
  assert.ok(FEATURE_GROUPS.flat().every((d) => !ROOM_ONLY.some((id) => JSON.stringify(d).includes(id)))); const l = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? l(`${d}/${f.name}`) : [`${d}/${f.name}`]))
  for (const f of l('src/metal/games').filter((f) => /\.tsx?$/.test(f))) { assert.doesNotMatch(src(f), /world\/collection|\/pieces\//, `${f}: a game that takes works of the collection has to leave out ROOM_ONLY`); for (const id of ROOM_ONLY) assert.ok(!src(f).includes(id), f) }
})
