/** The home page: a card for every room and feature, a picture for each that is shown, and every word of it in every language. */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import captured from '../../app/landing/captured.json'
import { broadFeatures, broadRooms, FEATURE_GROUPS, ROOM_GROUPS } from '../../app/landing/cards'
import { moreToCome, openFeatures, openRooms, packedAs, wayInto, worksIn } from '../../app/landing/rooms'
import { ENGLISH_PAGE, pageWords, relaid, SAID } from '../../app/landing/words'
// @ts-expect-error a plain script
import { PANELS, SHOTS } from '../../scripts/look/landing-shots.mjs'
// @ts-expect-error a plain script
import { faults as faultsOf } from '../../scripts/languages/faults.mjs'
import type { Lang } from '../../src/metal/i18n/core'
import { en } from '../../src/metal/i18n/en'
import { LANGUAGES } from '../../src/metal/i18n/languages'
import { NAMES } from '../../src/metal/world/base'
import { PIECES } from '../../src/metal/world/collection'
import { EVERY_STATION, gongOf, layoutOf, PLAN, SLOT_BY_ID, WHOLE } from '../../src/metal/world/plan'
import index from '../../public/rooms/index.json'
import { NEAREST } from '../../src/metal/closer/scale'
import { HOURS_OPEN } from '../../src/metal/sky/sun'

const cards = FEATURE_GROUPS.flat(), rooms = ROOM_GROUPS.flat(), taken = [...SHOTS, ...PANELS].map((s: { name: string }) => s.name), all = new Set(Object.keys(NAMES))
const PACKED = { copper: { covers: ['copper'] }, bronze: { covers: ['bronze'], waits: true }, lamp: { covers: ['lamp-hall-south', 'lamp-west'] }, crown: { covers: ['crown'] }, outside: { covers: ['chain'] } }

test('every joined game has its card on the home page', () => { for (const s of EVERY_STATION) if (s.kind === 'game' && s.id !== 'game-strike') assert.equal(cards.some((f) => f.game?.id === s.id), !s.waits, s.id) })
test('there is a card only for a room a visitor may enter: packed, looked at and not closed', () => {
  const open = new Set(all), of = () => openRooms(PACKED, open).flat().map((c) => [c.room, c.zone, c.named])
  assert.deepEqual(of(), [['outside', 'chain', 'chain'], ['copper', 'copper', 'copper'], ['lamp', 'lamps', 'lamps'], ['crown', 'dancer', 'dancer']])
  open.delete('lamps'); assert.equal(wayInto(PACKED, open, 'lamp'), 'images'); open.delete('copper'); assert.deepEqual(of().map(([r]) => r), ['outside', 'lamp', 'crown'])
})
test('the number of works is that of the rooms one may enter, and of the cards together', () => {
  const at = (open: Set<string>) => { const places = openRooms(PACKED, open); return { n: worksIn(PIECES, places).length, cards: places.flat().map((c) => PIECES.filter((p) => c.covers.has(SLOT_BY_ID[p.slot]?.room ?? '')).length) } }
  const whole = at(all), less = at(new Set([...all].filter((z) => z !== 'copper'))), stands = (room: string) => PIECES.filter((p) => SLOT_BY_ID[p.slot]?.room === room).length
  assert.ok(whole.n > 0 && whole.n < PIECES.length); assert.equal(whole.n, whole.cards.reduce((a, b) => a + b, 0)); assert.ok(stands('copper') > 0); assert.equal(whole.n - less.n, stands('copper'))
  assert.ok(stands('lamp-west') > 0); assert.equal(whole.n - at(new Set([...all].filter((z) => z !== 'images'))).n, stands('lamp-west')) // one half of a packed room is closed
  const covers /* the shaft has no stands, and every storey packs its part of it */ = Object.values(index.rooms as Record<string, { covers?: string[] }>).flatMap((r) => r.covers ?? []).filter((id) => id !== 'shaft'); assert.equal(new Set(covers).size, covers.length, 'a room of the plan lies in two packed ones: its works would be counted twice')
})
test('with every room open the page no longer promises more, and every room of the plan with works has its card', () => {
  const plan = layoutOf(WHOLE, gongOf(WHOLE)), zones = new Map(plan.rooms.map((r) => [r.id, r.zone])), level = (id: string) => PLAN.rooms.find((r) => r.id === id)!.level, own = new Set(rooms.map((r) => r.room))
  const full: Record<string, { covers: string[]; waits?: boolean }> = Object.fromEntries(rooms.map((c) => [c.room, { covers: PLAN.rooms.filter((r) => (own.has(r.id) ? r.id : r.id.startsWith('hold-') ? 'hold' : own.has(level(r.id)) && r.id.startsWith(`${level(r.id)}-`) ? level(r.id) : r.id === 'chain' ? 'outside' : '') === c.room).map((r) => r.id) }]))
  assert.equal(moreToCome(full, zones), false); assert.equal(moreToCome({ ...full, lip: { ...full.lip!, waits: true } }, zones), true); const { lip: _, ...without } = full; assert.equal(moreToCome(without, zones), true)
  assert.equal(moreToCome(full, new Map([...zones].filter(([id]) => !id.startsWith('lip')))), true) // packed, but its floor is not open
  const held = new Set(Object.values(full).flatMap((r) => r.covers)); assert.deepEqual([...new Set(PLAN.stands.map((s) => s.room))].filter((r) => !held.has(r)), [])
})
test('the Hold has one card, though it is packed in parts, and it shows those that are ready', () => {
  const parts = { 'hold-engine': { covers: ['hold-engine'] }, 'hold-west': { covers: ['hold-west', 'hold-bridge-west'] }, 'hold-water': { covers: ['hold-water'], waits: true } }
  assert.deepEqual(packedAs(parts, 'hold'), { covers: ['hold-engine', 'hold-west', 'hold-bridge-west'], waits: false }); assert.equal(packedAs({ 'hold-water': parts['hold-water'] }, 'hold')!.waits, true); assert.equal(packedAs({}, 'hold'), undefined)
})
test('a feature is shown only with its picture, and only while its rooms are open', () => {
  const ids = (r: Parameters<typeof openFeatures>[0], have: (n: string) => boolean = () => true) => openFeatures(r, all, have).flat().map((f) => f.id)
  assert.ok(ids(PACKED).includes('bell') && !ids(PACKED).includes('games') && !ids(PACKED).includes('gong') && !ids(PACKED).includes('night')); assert.ok(!ids({}).includes('bell') && ids({}).includes('sound')); assert.deepEqual(ids(PACKED, (n) => n === 'f-sound'), ['sound'])
})
test('every row of cards is full from two cards on, however many rooms are open', () => {
  for (let n = 2; n < 25; n++) { assert.equal((n + broadRooms(n)) % 4, 0, `${n} rooms`); assert.equal((2 * n + broadFeatures(n)) % 6, 0, `${n} features`) }
})
test('every card has a name and a line, and every line a card', () => {
  for (const r of rooms) { assert.ok(r.name || r.room in NAMES || r.room === 'outside', r.room); assert.ok(r.line ? en[r.line] : r.room in ENGLISH_PAGE.rooms, r.room) }
  for (const f of cards) { if (f.game) { assert.ok(EVERY_STATION.some((s) => s.id === f.game!.id && s.name === f.game!.called && !s.waits), f.id); assert.ok(!f.title && !f.text); continue } const own = (ENGLISH_PAGE.features as Record<string, unknown>)[f.id]; assert.ok(Array.isArray(own) ? !f.title && !f.text : f.title && !!f.text !== (typeof own === 'string'), f.id) }
  assert.deepEqual(Object.keys(ENGLISH_PAGE.features).filter((k) => !cards.some((f) => f.id === k)), []); assert.deepEqual(Object.keys(ENGLISH_PAGE.rooms).filter((k) => !rooms.some((r) => r.room === k)), [])
  assert.equal(new Set([...rooms.map((r) => r.room), ...cards.map((f) => f.image)]).size, rooms.length + cards.length)
  assert.equal(new Set([...rooms.map((r) => r.room), ...cards.map((f) => f.id)]).size, rooms.length + cards.length, 'the curators choose the picture of a card by its name: a room and a feature may not share one')
})
test('the list of pictures says what lies there, and what is missing will be taken', () => {
  const there = fs.readdirSync('public/brand/landing').filter((f) => /\.(webp|webm|mp4)$/.test(f)).sort(); assert.deepEqual(captured.files, there)
  const asks = [...rooms.map((r) => r.room), ...cards.map((f) => f.image), 'hero-gold', 'hero-gold-tall', 'f-walk', 'f-languages']; assert.deepEqual(asks.filter((n) => !there.includes(`${n}.webp`) && !taken.includes(n)), [])
  assert.deepEqual(taken.filter((n) => !asks.includes(n)), []); assert.equal(new Set(taken).size, taken.length)
})
test('every card of the home page has its picture, and so have the first picture and those beside the text', () => {
  // the night's card is on the page only while the museum has hours of the day
  const asks = [...rooms.map((r) => r.room), ...cards.filter((f) => !f.hours || HOURS_OPEN).map((f) => f.image), 'hero-gold', 'hero-gold-tall', 'f-walk', 'f-languages']
  const size = (n: string) => { try { return fs.statSync(`public/brand/landing/${n}.webp`).size } catch { return 0 } }
  assert.deepEqual(asks.filter((n) => size(n) < 8000 || !captured.files.includes(`${n}.webp`)), [], 'cards without a picture: take them with scripts/look/home.mjs')
})
const flat = (o: unknown, at = ''): [string, string][] => (typeof o === 'string' ? [[at, o]] : Object.entries(o as object).flatMap(([k, v]) => flat(v, at ? `${at}.${k}` : k)))
for (const l of LANGUAGES.filter((x) => x.id !== 'en')) test(`${l.name}: every word of the page is there, clean and in its own letters`, async () => {
  const file = new Map(flat(JSON.parse(fs.readFileSync(`app/landing/home/${l.id}.json`, 'utf8')))), wrong: string[] = []
  for (const [k, v] of SAID) { const s = file.get(k); if (s === undefined) wrong.push(`${k}: missing`); else for (const f of (faultsOf as (a: string, b: string, c: unknown) => string[])(v, s, l)) wrong.push(`${k}: ${f}`) }
  for (const k of file.keys()) if (!SAID.some(([q]) => q === k)) wrong.push(`${k}: no longer on the page`)
  assert.deepEqual(wrong, []); assert.equal((await pageWords(l.id as Lang)).about.title, file.get('about.title'))
})
test('the words of the curators are laid over those of the page, and the others stay', () => {
  assert.equal(relaid(ENGLISH_PAGE, {}), ENGLISH_PAGE); const w = relaid(ENGLISH_PAGE, { 'about.title': 'New', 'visit.steps.0.1': 'Newer', 'no.such': 'x' })
  assert.deepEqual([w.about.title, w.visit.steps[0][1], w.visit.steps[1]], ['New', 'Newer', ENGLISH_PAGE.visit.steps[1]]); assert.notEqual(ENGLISH_PAGE.about.title, 'New')
})
test('what the page says of the museum is so', () => { assert.equal(NEAREST, 16); assert.match(ENGLISH_PAGE.features.closer[1], /sixteen/); assert.ok(!/mountain|stone|canyon|swim|carv/i.test(JSON.stringify(ENGLISH_PAGE))) })
