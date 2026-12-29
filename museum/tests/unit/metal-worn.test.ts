import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { between } from '../../src/metal/engine/storeys'
import { ROOM_FS } from '../../src/metal/engine/metal'
import { FADE, Worn, WORN_AT, type Shown } from '../../src/metal/engine/worn'

// The floor of the gong was blue-grey for whoever came into the Round, and turned red before his eyes when the full form of the storey had come: until then the gong had mirrored a panorama of its own.
const STOPS = [0, 8.6, 15.4, 20.8].map((y) => ({ y })), DT = 1 / 30, name = (y: number) => `s${y}`
const parts = (s: Shown<string>) => { const m = new Map<string, number>(); m.set(s.from, 1 - s.mix); m.set(s.to, (s.to === s.from ? 1 - s.mix : 0) + s.mix); return m }
const jump = (a: Map<string, number>, b: Map<string, number>) => Math.max(...[...new Set([...a.keys(), ...b.keys()])].map((k) => Math.abs((a.get(k) ?? 0) - (b.get(k) ?? 0))))
const at = (w: Worn<string>, y: number, here: ReadonlySet<string>, unseen = false) => { const [a, b, k] = between(STOPS, y); return parts(w.step(name(a.y), name(b.y), k * k * (3 - 2 * k), (t) => here.has(t), 'own', unseen, DT)) }
const all = new Set(STOPS.map((s) => name(s.y)))

test('from the first sight on the gong mirrors the storey it lies at and nothing else, whatever else comes', () => {
  for (const { y } of STOPS) { const w = new Worn<string>(), here = new Set([name(y)]); for (let i = 0; i < 200; i++) { if (i === 60) for (const s of all) here.add(s); assert.deepEqual([...at(w, y, here)], [[name(y), 1]]) } }
})
test('a panorama that comes late takes a second to come in, and never jumps', () => {
  const w = new Worn<string>(), here = new Set<string>(); let was = at(w, 0, here); assert.deepEqual([...was], [['own', 1]]); here.add('s0'); let n = 0
  while ((was.get('s0') ?? 0) < 1 && n < 999) { const now = at(w, 0, here); assert.ok(jump(was, now) <= DT / FADE + 1e-9); was = now; n++ } assert.ok(Math.abs(n * DT - FADE) < 0.1, `${n * DT} s`)
  const dark = new Worn<string>(); at(dark, 0, new Set()); assert.deepEqual([...at(dark, 0, here, true)], [['s0', 1]], 'at once where nobody sees it')
})
test('on every ride, up and down and turned round on the way, no step is greater than that, and it ends with the storey it comes to', () => {
  for (const late of [0, 40, 400]) for (const way of [[0, 20.8], [20.8, 0], [8.6, 15.4, 8.6], [0, 12, 0], [15.4, 8.6, 20.8, 0]]) {
    const w = new Worn<string>(), here = new Set([name(way[0])]); let y = way[0], was = at(w, y, here), i = 0
    for (const to of way.slice(1)) while (Math.abs(to - y) > 1e-9) { y += Math.sign(to - y) * Math.min(3.2 * DT, Math.abs(to - y)); if (i++ === late) for (const s of all) here.add(s); const now = at(w, y, here); assert.ok(jump(was, now) <= DT / FADE + 1e-9, `${way} at ${y}`); assert.ok(!now.get('own'), 'its own panorama never comes back'); was = now }
    for (const s of all) here.add(s); for (let k = 0; k < 100; k++) { const now = at(w, y, here); assert.ok(jump(was, now) <= DT / FADE + 1e-9); was = now } assert.deepEqual([...was], [[name(way.at(-1)!), 1]], `${way}`)
  }
})
test('the house shows no gong before that panorama is here, takes it whatever form of the storey is here, and mirrors it alike in every size', () => {
  const h = readFileSync('src/metal/engine/house.ts', 'utf8'), rooms = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')).rooms as Record<string, { captures?: { at: number[] }[] }>
  assert.match(h, /\|\| \(s\.id === GONG && this\.unmirrored\)/); assert.match(h, /this\.pictures\.take\(of, 'cap'\)/); assert.ok(h.includes('p.want = asked ? Math.min(p.want, WORN_AT) : WORN_AT; p.gate = Math.min(p.gate, WORN_AT)')); assert.ok(WORN_AT <= 3)
  assert.ok(rooms['shaft-mouth'].captures!.some((c) => c.at[1] > 0 && c.at[1] < 2)); assert.ok(h.includes('set(lacks(from), lacks(to))'))
  for (const part of ['#define STEP1(l) max((l)-uLods.x,0.)', '#define STEP2(l) max((l)-uLods.y,0.)', '#define STEP1(l) (l)', 'textureLod(uCap,soft(vP,N),STEP1(7.))', 'STEP2(7.*sqrt(']) assert.ok(ROOM_FS.includes(part), part)
})
