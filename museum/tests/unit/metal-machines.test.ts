import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import type { Lang } from '../../src/metal/i18n/core'
import type { Labels } from '../../src/metal/i18n/labels'
import drawn from '../../src/metal/world/drawn.json'

/** The Fire waits, and its rooms are not in the ground plan yet. Here the museum is laid out as on the day it opens: the word is set before anything reads the plan. */
;(drawn as { finished?: string[] }).finished = ['fire']
const [{ en }, { ENGLISH, tongue, wordsOf }, { bodyOf, bookIn }, { closed, machinesShown, notBuilt, thingShown }, { placesFor, recordingAt, stopsOf, wordsAt }, { beforeStation }, { MACHINE_BY_ID, MACHINES, thingOf }, { bedsOf, PART, parted, PLANNED, SLOT_BY_ID, walkable, zoneAt }, { PIECES }, { mayPlay }] = await Promise.all([
  import('../../src/metal/i18n/en'), import('../../src/metal/i18n/core'), import('../../src/metal/i18n/labels'), import('../../src/metal/sutradhar/shown'), import('../../src/metal/tour/stops'), import('../../src/metal/world/before'), import('../../src/metal/world/machines'), import('../../src/metal/world/plan'), import('../../src/metal/world/collection'), import('../../src/metal/world/play'),
])
const json = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8')), src = (f: string) => fs.readFileSync(`src/metal/${f}`, 'utf8')
const facts = json('src/metal/i18n/labels/facts.json'), said: Labels = json('src/metal/i18n/labels/en.json'), list = json('src/metal/world/machines.json') as { id: string; title: string; text: string }[]
const beds = bedsOf(PART), round = beds.map(({ x, z, r, y0, y1 }) => ({ x, z, r, y0, y1 }))

test('each bed of a great machine has its machine, its label and its facts, and no other thing calls itself ours', () => {
  assert.equal(MACHINES.length, 8); assert.equal(beds.length, 8); assert.equal(list.length, 8); assert.ok(MACHINES.every((m) => PLANNED.has(m.id)))
  assert.deepEqual(Object.keys(facts).filter((id) => facts[id].ours).sort(), MACHINES.map((m) => m.id).sort())
  for (const m of list) assert.deepEqual([m.title, m.text], [said.works[m.id].title, bodyOf(said.works[m.id])], m.id)
})
test('a machine is no work: not in the collection, in no game, and nobody is named as its holder, maker or licence', async () => {
  const book = await bookIn('en')
  for (const { id } of MACHINES) {
    assert.ok(!PIECES.some((p) => p.id === id || p.slot === id), id); assert.ok(!mayPlay({}, facts[id]), id); assert.equal(book.facts(id), null); assert.ok(book.ours(id)!.sources.length)
    for (const k of ['holder', 'author', 'number', 'licence', 'licenceLink', 'link']) assert.ok(!(k in facts[id]), `${id} ${k}`); assert.ok(!said.works[id].maker && !said.works[id].date && !said.works[id].place, id)
  }
  assert.equal(book.ours(PIECES[0].id), null); assert.ok(book.facts(PIECES[0].id))
})
test('one can stand before every machine, in its own room and with nothing between, and look at it', () => {
  for (const m of MACHINES) {
    const at = beforeStation(round, m.id); assert.ok(at, m.id); const [x, z, yaw, , y] = at, dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz), a = (yaw * Math.PI) / 180
    assert.ok(walkable(x, z, y, round) && zoneAt(x, z, y) === m.zone, m.id); assert.ok(d - m.r > 0.3 && d - m.r < 4.6, `${m.id}: ${d - m.r}`); assert.ok(!parted({ x, y, z }, m), m.id); assert.ok((dx * Math.sin(a) - dz * Math.cos(a)) / d > 0.99, m.id)
  }
})
test('while the Fire waits, or where its bed is bare, no prompt, click, list, map, walk or link knows of a machine', () => {
  assert.equal(machinesShown().length, 8); const m = MACHINES[0], slot = SLOT_BY_ID[m.id]
  try { notBuilt([m.zone]); assert.ok(closed(m.zone)); assert.deepEqual(machinesShown(), []); assert.ok(!thingShown(m.id)); assert.deepEqual(stopsOf([m.id], PIECES, round), []) } finally { notBuilt([]) }
  try { slot.bare = true; assert.ok(!thingShown(m.id)); assert.equal(machinesShown().length, 7) } finally { delete slot.bare }
  for (const f of ['engine/walkto.ts', 'ui/session.ts', 'ui/Sheets.tsx', 'ui/mapParts.ts', 'tour/stops.ts']) assert.match(src(f), /machinesShown\(\)/, f)
  assert.match(src('ui/session.ts'), /out\.station && !thingShown\(out\.station\)/)
})
test('a walk of the curators can stop at a machine, and tells its words whole in one language', () => {
  const id = 'steam hammer', [stop] = stopsOf([id], PIECES, round), [place] = placesFor(PIECES, [stop]), m = MACHINE_BY_ID[id]; assert.equal(stop.machine, id); assert.equal(place.piece, undefined); assert.equal(recordingAt(place, 'hi'), '')
  const a = wordsAt(place, tongue('en', ENGLISH), PIECES); assert.equal(a.title, m.title); assert.equal(a.text, m.text)
  const HI = { title: 'शीर्षक', text: 'पाठ।' }, b = wordsAt(place, tongue('hi', { ...ENGLISH, works: { [m.title]: HI.title, [m.text]: HI.text } }), PIECES); assert.deepEqual([b.title, b.text, b.langs, b.aloud], [HI.title, HI.text, { title: 'hi', text: 'hi' }, { lang: 'hi', text: `${HI.title}. ${HI.text}` }])
  assert.match(src('tour/GuideCard.tsx'), /machine \? openStation\(machine\)/)
})
test('the card says first that it is ours, shows its sources in plain sight, and has no row for a holder or a licence', async () => {
  assert.equal(en['ours.head'], 'Our reconstruction'); const card = src('ui/StationPanel.tsx'), text = src('ui/LabelText.tsx'), own = text.slice(text.indexOf('export function OursLabel'))
  assert.match(card, /ui-kicker">\{t\('ours\.head'\)\}/); assert.match(own, /known\.sources\.map/); assert.doesNotMatch(own, /<details|holder|licence\b.*\{|none\./)
  for (const l of ['en', 'hi', 'bn'] as Lang[]) { const w = tongue(l, await wordsOf(l)), book = await bookIn(l); for (const m of MACHINES) { assert.ok(w.work(m).title && w.work(m).text); assert.ok(book.work(m.id)?.unknown?.s) } }
  assert.equal(thingOf('trip hammer')?.kind, 'ours'); assert.equal(thingOf('nothing'), undefined)
})

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'metal-ours-')), out = path.join(root, 'src/metal/i18n/labels'); test.after(() => fs.rmSync(root, { recursive: true, force: true }))
for (const d of ['scripts/words', 'scripts/pieces', 'src/metal/i18n/labels']) fs.mkdirSync(path.join(root, d), { recursive: true }); for (const f of ['scripts/words/labels.mjs', 'scripts/pieces/licence.mjs']) fs.copyFileSync(f, path.join(root, f))
const take = (work: object = {}, fact: object = {}) => { const f = path.join(root, 'in.json'); fs.writeFileSync(f, JSON.stringify({ words: {}, works: { a: { title: 'Hammer', making: 'Ours.', ...work } }, facts: { a: { room: 'r', stand: 'a', ours: true, game: false, sacred: false, weapon: false, credit: 'Reconstruction: our own model.', sources: [['A page', 'https://example.org']], ...fact } } })); const r = spawnSync(process.execPath, [path.join(root, 'scripts/words/labels.mjs'), 'en', f], { encoding: 'utf8' }); return { code: r.status, said: r.stdout + r.stderr } }
test('the import takes what is ours without a licence, and refuses it with a holder, a maker or no source', () => {
  assert.equal(take().code, 0); assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'facts.json'), 'utf8')).a.ours, true)
  for (const f of [{ holder: 'A museum' }, { licence: 'CC0 1.0' }, { author: 'Somebody' }, { sources: [] }, { credit: '' }, { game: true }]) assert.equal(take({}, f).code, 1, JSON.stringify(f)); assert.equal(take({ maker: 'A works' }).code, 1)
  const r = take({}, { ours: false }); assert.equal(r.code, 1); assert.match(r.said, /no licence/)
})
