import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { heardAs, SECOND, twoNotes } from '../src/almond.ts'
import { CARILLON, LIP, mayPlay, partialsOf, SA, strike } from '../src/carillon.ts'
import { blow, blowsBetween, furnace, HEAT, PLACES } from '../src/fire.ts'
import { FRESH, mayMake, next, silentAfter, sounding, type Event, type State } from '../src/gate.ts'
import { blowing, EDGES, gustAt, windAt } from '../src/lip.ts'
import { LOWEST_HEARD, METALS, primeOf, widthFor, type Metal } from '../src/metals.ts'
import { clearOf, maySound, NEVER_STRUCK, type Work } from '../src/never.ts'
import { faults, SCORE, type Place } from '../src/score.ts'
import { FLOORS, nextOf, step, VARIANTS, type Zone } from '../src/steps.ts'
import { RATE } from '../src/tone.ts'
import { falls, level, power, strongest, whole } from './measure.ts'

const read = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'))
const plan = read('../../plan.json'), list = read('../../works.json'), works: Work[] = Array.isArray(list) ? list : (Object.values(list).find(Array.isArray) as Work[]), words = read('../words.en.json')
const zones = Object.keys(FLOORS) as Zone[]
const turnsRed = (f: () => void) => assert.throws(f, assert.AssertionError)

test('the two ritual bells, every sacred work and everything in the lamp ring and the crown stay unstruck', () => {
  const check = (may: (w: Work) => boolean) => { for (const id of NEVER_STRUCK) { const w = works.find((q) => q.id === id); assert.ok(w, id); assert.equal(may(w), false, id) } for (const w of works) if (w.sacred || w.room === 'lamp' || w.room === 'crown') assert.equal(may(w), false, w.id) }
  check(maySound); assert.ok(works.filter((w) => w.sacred).length > 20); assert.equal(maySound({ id: '39a6a95b', room: 'bronze', sacred: false }), true)
  assert.equal(maySound({ id: '40fd0379', room: 'voice', sacred: false }), false)
  turnsRed(() => check((w) => !w.sacred))
})

test('the small bell of the highest ring sounds away from every stand of the outer side', () => {
  const stands = plan.stands.filter((s: { level: string; id: string }) => s.level === 'lamp' && /-(1[2-7])$/.test(s.id)).map((s: { x: number; z: number; floor: number }) => [s.x, s.floor + 1.2, s.z]), check = (at: number[]) => assert.ok(clearOf(at, stands))
  assert.equal(stands.length, 12); for (const z of [-17, 17]) check([0, plan.floors.lamp + 3, z]); turnsRed(() => check([-19, 57.2, 4]))
})

test('nothing sounds before a press of the visitor, and one press ends it', () => {
  const run = (l: Event[], s: State = FRESH) => l.reduce(next, s), check = (step: typeof next) => { const go = (l: Event[]) => l.reduce(step, FRESH); assert.equal(mayMake(go([{ k: 'seen', on: true }, { k: 'sound', on: true }, { k: 'press', own: false }])), false) }
  check(next); assert.equal(sounding(run([{ k: 'press', own: true }])), true)
  assert.equal(sounding(run([{ k: 'press', own: true }, { k: 'sound', on: false }])), false)
  assert.equal(sounding(run([{ k: 'sound', on: false }, { k: 'press', own: true }])), false)
  assert.equal(sounding(run([{ k: 'press', own: true }, { k: 'seen', on: false }])), false)
  assert.equal(sounding(run([{ k: 'press', own: true }, { k: 'leave' }, { k: 'press', own: true }])), false)
  assert.ok(silentAfter() < 0.9); turnsRed(() => check((s, e) => (e.k === 'press' ? { ...s, pressed: true } : next(s, e))))
})

test('every place of the walk has its line, and what means something is told in words', () => {
  assert.equal(zones.length, 35); assert.deepEqual(faults(SCORE, zones, words), [])
  const { steps: _, ...less } = SCORE, silent: Place = { ...SCORE.fire, now: SCORE.fire.now.map((p) => ({ ...p, says: null })) }, struck: Place = { ...SCORE.images, touch: SCORE.copper.touch }
  assert.equal(faults(less, zones, words).length, 1); assert.equal(faults({ ...SCORE, fire: silent }, zones, words).length, 1); assert.equal(faults({ ...SCORE, images: struck }, zones, words).length, 1)
  assert.ok(faults(SCORE, zones, { ...words, 'heard.hammers': '' }).length > 0)
})

test('the carillon hangs on the lip, clear of the stands, and speaks in the tones of the house', () => {
  const free = (l: typeof CARILLON) => { for (const b of l) { const r = Math.hypot(b.at[0], b.at[2]); assert.ok(r - b.width / 2 > LIP.from && r + b.width / 2 < LIP.to, `${b.n} off the lip`); for (const s of plan.stands.filter((q: { level: string }) => q.level === 'lip')) assert.ok(Math.hypot(b.at[0] - s.x, b.at[2] - s.z) > 1 + s.r + b.width / 2, `${b.n} at ${s.id}`) } l.forEach((b, i) => { if (i) assert.ok(Math.hypot(b.at[0] - l[i - 1].at[0], b.at[2] - l[i - 1].at[2]) - (b.width + l[i - 1].width) / 2 > 0.8, `${b.n} too near`) }) }
  assert.deepEqual([plan.lip.y, plan.lip.from, plan.lip.to], [LIP.y, LIP.from, LIP.to]); free(CARILLON); assert.equal(CARILLON.length, 15); assert.equal(CARILLON[0].hz, SA * 2); assert.equal(CARILLON[14].hz, SA * 8)
  turnsRed(() => free(CARILLON.map((b) => ({ ...b, at: [58.5, b.at[1], 24.2] as [number, number, number] }))))
})

test('each bell of the carillon gives its own pitch, five tuned partials, and dies away without a click', () => {
  const pitch = (b: (typeof CARILLON)[number], s: Float32Array) => { const n = Math.min(32768, s.length - 4800); for (const r of [0.5, 1, 1.2, 2]) { const f = strongest(s, b.hz * r * 0.97, b.hz * r * 1.03, RATE, 2400, n); assert.ok(Math.abs(1200 * Math.log2(f / (b.hz * r))) < 12, `${b.n} at ${r}: ${f}`) } }
  for (const b of [CARILLON[0], CARILLON[7], CARILLON[14]]) { const s = strike(b); assert.ok(whole(s), `${b.n}`); pitch(b, s); assert.ok(level(s, 0, 4800) > 3 * level(s, s.length - 24000)) }
  assert.ok(partialsOf(CARILLON[0], 0.2)[10 * 2].gain < partialsOf(CARILLON[0], 1)[10 * 2].gain)
  assert.equal(mayPlay({ 3: 10 }, 3, 10.1), false); assert.equal(mayPlay({ 3: 10 }, 4, 10.1), true); assert.equal(mayPlay({}, 15, 0), false)
  turnsRed(() => pitch(CARILLON[0], strike({ ...CARILLON[0], hz: CARILLON[0].hz * 1.02 })))
})

test('a step tells metal from burnt earth, and shoes from bare feet', () => {
  const long = (g: Parameters<typeof step>[0], sole: 'shoe' | 'bare' = 'shoe') => { let s = 0; for (let n = 0; n < VARIANTS; n++) { const b = step(g, sole, n); assert.ok(whole(b), `${g} ${n}`); s += falls(b, RATE, 30) } return s / VARIANTS }
  const bright = (b: Float32Array) => { let hi = 0, all = 0; for (let f = 60; f < 7000; f += 40) { const p = power(b, f, RATE, 0, 4096) ** 2; all += p; if (f > 1500) hi += p } return hi / all }
  const order = (loam: number) => { assert.ok(long('bronze') > loam * 1.2, `bronze ${long('bronze')} loam ${loam}`) }
  order(long('loam')); assert.ok(long('gong') > long('bronze')); assert.ok(long('bronze') > long('gold'))
  assert.ok(bright(step('bronze', 'shoe', 1)) > 2 * bright(step('bronze', 'bare', 1))); turnsRed(() => order(long('bronze')))
  for (let last = 0; last < VARIANTS; last++) for (const r of [0, 0.3, 0.7, 0.999]) { const n = nextOf(last, r); assert.ok(n !== last && n >= 0 && n < VARIANTS) }
  for (const z of ['lamps', 'images', 'steps', 'dancer'] as Zone[]) assert.equal(FLOORS[z].sole, 'bare')
})

test('hammers fall in heats with long rests between, and stand where the plan puts the machines', () => {
  const rests = (l: { at: number }[]) => { let most = 0, long = 0; for (let i = 1, run = 1; i < l.length; i++) { const d = l[i].at - l[i - 1].at; if (d > HEAT.rest[0]) { long++; run = 1 } else run++; most = Math.max(most, run) } assert.ok(long >= 15 && most <= 21, `${long} rests, ${most} blows`) }
  const l = blowsBetween(0, 600); rests(l); assert.deepEqual(blowsBetween(100, 200), l.filter((b) => b.at >= 100 && b.at < 200))
  const trip = plan.stands.find((s: { id: string }) => s.id === 'trip hammer'); assert.ok(Math.hypot(trip.x - PLACES.trip[0], trip.z - PLACES.trip[2]) < 0.1)
  for (const w of ['smith', 'light', 'trip'] as const) assert.ok(whole(blow(w, 0, 1)), w); const f = furnace(10.2); assert.ok(f.every(Number.isFinite)); assert.ok(Math.abs(f[0] - f[f.length - 1]) < 0.05)
  turnsRed(() => rests(Array.from({ length: 900 }, (_, i) => ({ at: i * 0.62 }))))
})

test('the wind at the lip grows with the gust, sings only when it is strong, and is still in the lee', () => {
  const grows = (f: typeof blowing) => { for (let g = 0.1; g <= 1; g += 0.1) { assert.ok(f(g).gain > f(g - 0.1).gain); assert.ok(f(g).cut > f(g - 0.1).cut) } }
  grows(blowing); assert.ok(blowing(0).tones.every((t) => t.gain === 0)); assert.ok(blowing(1).tones.every((t) => t.gain > 0)); assert.ok(blowing(1, 1).gain < blowing(1).gain / 5)
  assert.ok(Math.abs(blowing(1).tones[0].hz - (0.2 * 11) / EDGES[0].thick) < 1); for (let t = 0; t < 600; t += 0.5) { const g = gustAt(t); assert.ok(g >= 0 && g <= 1) }
  assert.ok(whole(windAt(6))); turnsRed(() => grows((g) => blowing(1 - g)))
})

test('a bell as wide as a room would sound below hearing, so the notes of the house are chosen, not reckoned', () => {
  const low = (width: number) => { for (const m of Object.keys(METALS) as Metal[]) assert.ok(primeOf(width, m) / 2 < LOWEST_HEARD, m) }
  low(23.4); assert.ok(Math.abs(widthFor(132) - 3.1) < 0.05); assert.ok(primeOf(1, 'iron') > primeOf(1, 'bronze') && primeOf(1, 'gold') < primeOf(1, 'silver')); turnsRed(() => low(3))
})

test('the almond of the bronze bell has two notes, one at the face and one at the side', () => {
  const both = (f: typeof twoNotes) => { assert.ok(f(0).side < 1e-6 && f(45).face < 1e-6); for (let a = 0; a < 90; a += 5) { const t = f(a); assert.ok(Math.abs(t.face ** 2 + t.side ** 2 - 1) < 1e-9) } }
  both(twoNotes); assert.equal(heardAs(5), 're'); assert.equal(heardAs(40), 'ma'); assert.ok(Math.abs((9 / 8) * SECOND - 4 / 3) < 1e-12); turnsRed(() => both(() => ({ face: 1, side: 0 })))
})

test('the list of recordings holds only allowed licences, each with its page, and nothing from worship', () => {
  const rows = read('../recordings.json'), check = (l: Record<string, string | number>[]) => { for (const r of l) { assert.match(String(r.licence), /^(CC0|CC BY [34]\.0|Public domain|Public Domain Mark 1\.0)$/, String(r.file)); assert.match(String(r.page), /^https:\/\/(commons\.wikimedia\.org\/wiki\/File:|archive\.org\/details\/)/); assert.ok(r.maker && Number(r.seconds) > 0 && Number(r.kB) > 0 && r.struck && r.where); assert.doesNotMatch(`${r.file} ${r.struck}`, /ghanta|temple|prayer|puja|knell/i) } }
  check(rows); assert.ok(rows.length > 25); assert.equal(new Set(rows.map((r: { page: string }) => r.page)).size, rows.length)
  turnsRed(() => check([{ ...rows[0], licence: 'CC BY-SA 4.0' }])); turnsRed(() => check([{ ...rows[0], struck: 'bells of a temple' }]))
})
