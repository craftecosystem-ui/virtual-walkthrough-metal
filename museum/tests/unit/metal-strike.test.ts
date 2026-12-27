import { readFileSync } from 'node:fs'
/** The game at the anvil: the iron keeps its volume, gives way only when hot, burns when too hot, and a whole hook can be made by a plain way of working. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as R from '../../src/metal/games/strike/rules'
import { PIECES } from '../../src/metal/world/collection'
import { before } from '../../src/metal/world/before'
import { lay } from '../../src/metal/world/layout'
import * as P from '../../src/metal/world/plan'

const volume = (q: R.Iron) => q.l.reduce((s, l, i) => s + l * q.a[i] * q.b[i], 0), DT = 1 / 30
/** Blows the fire and waits until the worked end glows yellow. */
function heat(q: R.Iron, far: boolean, to = 1180) { let fire = 0.3, s = 0; while (R.heatAt(q, 25, far, 20) < to && s < 60) { fire = R.kindle(fire, R.fireHeat(fire) < to + 170, DT); R.pass(q, 'fire', { dt: DT, fire, far }); s += DT } return s }
/** Plays a step as somebody would: heats when the iron is no longer orange, strikes every 0.7 s. */
function work(q: R.Iron, step: R.Step, n: R.Tally, place: (blow: number) => number, turns = false) {
  const far = R.farEnd(step); let blow = 0
  while (R.progress(q, step) < R.ENOUGH + (step === 'punch' ? 0.28 : step === 'draw' ? 0.22 : 0.1) && blow < 200) {
    const mm = place(blow); if (R.heatAt(q, mm, far) < 900) { heat(q, far); n.heats++ }
    if (step === 'punch') R.turnOver(q); const b = R.strike(q, step, mm, turns && blow % 2 === 1); n.blows++; if (b.kind === 'cold') n.cold++; blow++; for (let t = 0; t < 0.7; t += DT) R.pass(q, 'anvil', { dt: DT, far })
  }
  return blow
}
test('cold iron hardly moves and hot iron keeps its volume', () => {
  const q = R.fresh(), v = volume(q); assert.equal(R.strike(q, 'draw', 20).kind, 'cold'); assert.ok(Math.abs(q.a[8] - R.SIDE) < 1e-6)
  heat(q, false); const w = volume(q); assert.ok(Math.abs(w / v - 1) < 0.01, 'nothing burnt'); for (let i = 0; i < 9; i++) R.strike(q, 'draw', 12 + i * 3, i % 2 === 1)
  assert.ok(Math.abs(volume(q) / w - 1) < 1e-6); assert.ok(R.lengthOf(q) > 205, 'it grew longer'); assert.ok(q.a[8] < 11)
})
test('one heat takes ten seconds or so and lasts for twenty blows or so', () => {
  const q = R.fresh(), s = heat(q, false); assert.ok(s > 5 && s < 16, `${s}`)
  let n = 0; while (R.softness(R.heatAt(q, 30, false)) > 0.45 && n < 60) { for (let t = 0; t < 0.7; t += DT) R.pass(q, 'anvil', { dt: DT }); n++ } assert.ok(n >= 14 && n <= 40, `${n}`)
})
test('left in a white fire the iron burns; it can come back from every other heat', () => {
  const q = R.fresh(); let fire = 0.3; for (let t = 0; t < 40; t += DT) { fire = R.kindle(fire, true, DT); R.pass(q, 'fire', { dt: DT, fire }) }
  assert.ok(q.burnt[0] > 0.25 && q.a[0] < R.SIDE); assert.equal(R.judge(q, { heats: 1, blows: 0, cold: 0 })[0], 'point.burnt')
  const p = R.fresh(); fire = 0.3; for (let t = 0; t < 60; t += DT) { fire = R.kindle(fire, false, DT); R.pass(p, 'fire', { dt: DT, fire }) } assert.ok(R.hottest(p) < 950 && p.burnt[0] === 0, 'without the bellows it only grows red')
})
test('struck on one side only it grows flat', () => { const q = R.fresh(); heat(q, false); for (let i = 0; i < 20; i++) R.strike(q, 'draw', 10 + (i % 5) * 7); assert.ok(q.b[5] / q.a[5] > 1.8) })
test('a hook made in a plain way is a good hook, in a number of blows one likes to give', () => {
  const q = R.fresh(), n: R.Tally = { heats: 0, blows: 0, cold: 0 }
  const a = work(q, 'draw', n, (i) => [5, 13, 22, 31, 40, 49, 8, 17, 26][(i >> 1) % 9], true), b = work(q, 'bend', n, (i) => [26, 38, 50, 62, 74, 86][i % 6]), c = work(q, 'flatten', n, (i) => [6, 18, 30][i % 3]), d = work(q, 'punch', n, () => 17)
  for (let t = 0; t < 4; t += DT) R.pass(q, 'water', { dt: DT })
  const found = R.judge(q, n); assert.deepEqual(found, ['point.fine', 'curve.round', 'plate.broad', 'hole.middle', 'heats.few', 'cold.none'], `${found} ${a} ${b} ${c} ${d} heats ${n.heats} width ${R.plateWidth(q)} long ${R.lengthOf(q)} slices ${q.l.length} thin ${Math.min(...q.a)}`)
  if (process.env.SHOW) console.log({ a, b, c, d, n, long: R.lengthOf(q), slices: q.l.length, tip: q.a.slice(0, 40).map((v) => +v.toFixed(1)) })
  assert.ok(a <= 50 && b <= 16 && c >= 6 && c <= 16 && d >= 3 && d <= 6, `${a} ${b} ${c} ${d}`); assert.ok(R.holds(q) && R.hottest(q) < 60 && R.marks(found) === 100)
})
test('bent at one place only it gets a corner, and too little bent it holds nothing', () => {
  const q = R.fresh(); for (let i = 0; i < 7; i++) { heat(q, false); R.strike(q, 'bend', 40) } assert.equal(R.judge(q, { heats: 1, blows: 1, cold: 0 })[1], 'curve.kink'); assert.ok(!R.holds(R.fresh()))
  for (let i = 0; i < 40; i++) { heat(q, false); R.strike(q, 'bend', 30 + i) } assert.ok(R.turnOf(q) <= R.TURN + 1e-6)
})
test('the punch comes through only from the other side', () => {
  const q = R.fresh(); for (let i = 0; i < 9; i++) { heat(q, true); R.strike(q, 'punch', 17) } assert.equal(q.hole!.depth, R.HALF); assert.equal(R.strike(q, 'punch', 17).kind, 'over'); R.turnOver(q); assert.ok(!R.canTurnOver(q)); heat(q, true); for (let i = 0; i < 9; i++) R.strike(q, 'punch', 17); assert.equal(q.hole!.depth, 1)
  const early = R.fresh(); R.strike(early, 'punch', 17); R.turnOver(early); assert.ok(!early.hole!.over, 'not before the punch feels the anvil')
})
test('a hook that cannot hold the lantern stays under fifty', () => { assert.equal(R.marks(['point.fine', 'curve.open', 'plate.broad', 'hole.middle', 'heats.few', 'cold.none']), 49); assert.equal(R.judge(R.fresh(), { heats: 1, blows: 0, cold: 0 })[1], 'curve.open') })
test('the drawing beside the game shows a good hook', () => { const f = R.judge(R.model(), { heats: 3, blows: 40, cold: 0 }); assert.equal(R.marks(f), 100, `${f}`) })
test('nothing in it ever becomes a broken number', () => {
  const q = R.fresh(); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 1500; i++) { const step = R.STEPS[Math.floor(rnd() * 4)]; if (rnd() < 0.3) for (let k = 0; k < 40; k++) R.pass(q, rnd() < 0.7 ? 'fire' : 'air', { dt: 0.05, fire: rnd(), far: R.farEnd(step) }); R.strike(q, step, rnd() * R.lengthOf(q), rnd() < 0.5) }
  for (const k of ['l', 'a', 'b', 'bend', 't', 'scale', 'burnt'] as const) for (const v of q[k]) assert.ok(Number.isFinite(v) && v >= 0, k); assert.ok(R.hottest(q) < 1600)
})
test('the anvil can be walked to, and has a station, words and a source for each step', async () => {
  const part = P.openOf({ rooms: P.PLAN.rooms, finished: ['fire'] }), plan = lay(P.layoutOf(part, P.gongOf(part))), s = P.EVERY_STATION.find((q) => q.id === 'game-strike')!
  assert.equal(P.STATIONS.includes(s), P.ZONES.some((z) => z.id === 'fire'), 'it opens with its room')
  assert.equal(plan.zoneAt(s.x, s.z, s.y), s.zone); const p = before([], s, s.r + 1.2, 1.1, plan); assert.ok(p, 'nowhere to stand'); assert.ok(p[4] === s.y && Math.hypot(p[0] - s.x, p[1] - s.z) < 2.6, `${p}`)
  const { GAME_WORDS, sayIn } = await import('../../src/metal/games/words'); for (const k of [...R.STEPS, 'black', 'dull', 'red', 'orange', 'yellow', 'white', 'how.fire', ...R.STEPS.map((t) => `how.${t}`)]) assert.ok(`strike.${k}` in GAME_WORDS, k)
  const some = sayIn('hi', { 'strike.hit': 'मारो' }); assert.equal(some('strike.hit'), 'मारो'); assert.equal(some('strike.count', { n: 2, all: 6 }), 'Step 2 of 6'); assert.equal(sayIn('hi', null).lang, 'en')
  const { toneOf } = R; assert.ok(toneOf(0, 'draw').long > 3 * toneOf(1, 'draw').long && toneOf(0, 'draw').ring > toneOf(1, 'draw').ring && toneOf(1, 'draw').thud > toneOf(0, 'draw').thud)
})
test('every place to play stands clear of the others, can be walked to, and is hidden until its game is joined', async () => {
  const part = P.openOf({ rooms: P.PLAN.rooms, finished: ['fire'] }), plan = lay(P.layoutOf(part, P.gongOf(part))), all = P.EVERY_STATION.filter((q) => q.kind === 'game'), joined = readFileSync('src/metal/games/Panel.tsx', 'utf8')
  const rooms = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')), things = (rooms.rooms ?? rooms).fire.blocked, facts = JSON.parse(readFileSync('src/metal/i18n/labels/facts.json', 'utf8')), works = P.PLAN.stands.filter((q) => q.level === 'fire'); assert.ok(things.length > 100)
  assert.equal(all.length, 8)
  for (const s of all) {
    assert.equal(plan.zoneAt(s.x, s.z, s.y), s.zone, s.id); const p = before(things, s, s.r + 1.2, 1.1, plan); assert.ok(p && p[4] === s.y && Math.hypot(p[0] - s.x, p[1] - s.z) < s.r + 1.25, `${s.id} ${p}`)
    for (let k = 0; k < 12; k++) assert.ok(plan.walkable(p[0] + 0.5 * Math.sin((k * Math.PI) / 6), p[1] + 0.5 * Math.cos((k * Math.PI) / 6), s.y, things), `${s.id}: somebody must be able to pass`)
    for (const q of works) assert.ok(Math.hypot(q.x - s.x, q.z - s.z) > 1.5 && !q.sacred && !facts[PIECES.find((w) => w.slot === q.id)?.id ?? '']?.sacred, `${s.id} ${q.id}`)
    assert.equal(!s.waits, joined.includes(`'${s.id}': lazy(`), `${s.id}: joined in Panel.tsx and shown, or neither`); if (s.waits) assert.ok(!P.STATIONS.includes(s))
    for (const o of all) if (o !== s) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) > o.r + s.r + 1.5, `${s.id} ${o.id}`)
  }
})
test('the skin of the bar follows the iron: no broken point, and the hook curls round', async () => {
  const { Bar } = await import('../../src/metal/games/strike/bar'), q = R.fresh(), b = new Bar(), n: R.Tally = { heats: 0, blows: 0, cold: 0 }
  work(q, 'draw', n, (i) => [5, 13, 22, 31, 40, 49, 8, 17, 26][(i >> 1) % 9], true); work(q, 'bend', n, (i) => [26, 38, 50, 62, 74, 86][i % 6]); b.shape(q); const p = b.geometry.attributes.position.array, N = b.geometry.attributes.normal.array, used = (q.l.length + 4) * 60
  for (let i = 0; i < used; i++) assert.ok(Number.isFinite(p[i]) && Math.abs(p[i]) < 0.4 && Number.isFinite(N[i])); const tip = b.at(0), low = Math.min(...b.spots.map((s) => s.y)); assert.ok(low < -0.02 && tip.x < Math.max(...b.spots.map((s) => s.x)) - 0.01, 'the point comes back'); assert.equal(b.geometry.drawRange.count, (q.l.length + 3) * 20 * 6)
})
test('each language of the game has every line, with the same places to fill', async () => {
  const { GAME_WORDS, OTHERS } = await import('../../src/metal/games/words'), holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(' ')
  for (const [lang, get] of Object.entries(OTHERS)) { const { words } = await get(); assert.deepEqual(Object.keys(words), Object.keys(GAME_WORDS), lang); for (const [k, v] of Object.entries(GAME_WORDS)) { const own = words[k as keyof typeof GAME_WORDS]!; assert.ok(own.trim() && own !== v, `${lang} ${k}`); assert.equal(holes(own), holes(v), `${lang} ${k}`) } }
})
