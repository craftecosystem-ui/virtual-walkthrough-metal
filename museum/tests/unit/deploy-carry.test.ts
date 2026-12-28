import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { after } from 'node:test'
import { codeOf, codePrint, NARROW, readBy, sameRooms } from '../../scripts/deploy/carry.mjs'

const HERE = path.resolve(import.meta.dirname, '../..'), hold = fs.mkdtempSync(path.join(os.tmpdir(), 'carry-'))
after(() => fs.rmSync(hold, { recursive: true, force: true }))
/** The packer and its lists, copied once. */
const copy = path.join(hold, 'museum'), keep = (f: string) => { fs.mkdirSync(path.dirname(path.join(copy, f)), { recursive: true }); fs.copyFileSync(path.join(HERE, f), path.join(copy, f)) }
for (const f of [...codeOf(HERE), 'package-lock.json', 'src/metal/world/collection.json', 'src/metal/world/beside.json', 'src/metal/world/rests.json', 'src/metal/content/dims.json', 'scripts/deploy/sources.json', ...['added', 'captures', 'waiting'].map((k) => `scripts/rooms/${k}.json`), ...['held', 'refused'].map((k) => `scripts/pieces/${k}.json`)]) keep(f)
for (const k of ['beams', 'stands', 'skins']) for (const f of fs.readdirSync(path.join(HERE, 'scripts/rooms', k))) if (f.endsWith('.json')) keep(`scripts/rooms/${k}/${f}`)
/** Which rooms are the same when one file is another one. */
const with_ = (f: string, by: (text: string) => string) => { const at = path.join(copy, f), was = fs.readFileSync(at, 'utf8'), now = by(was); assert.notEqual(now, was, `${f} is changed`); fs.writeFileSync(at, now); try { return sameRooms(copy, HERE, rooms) } finally { fs.writeFileSync(at, was) } }
const json = (by: (v: never) => void) => (t: string) => { const v = JSON.parse(t); by(v as never); return JSON.stringify(v) }
const rooms = Object.keys(JSON.parse(fs.readFileSync(path.join(HERE, 'scripts/deploy/sources.json'), 'utf8')).rooms), but = (...ids: string[]) => rooms.filter((r) => !ids.includes(r))

test('the packer is compared with all that it imports, and the lists apart from it', () => {
  const l = codeOf(HERE); for (const f of ['scripts/rooms/pack.mjs', 'scripts/rooms/names.mjs', 'scripts/rooms/kit.mjs', 'scripts/deploy/rooms.mjs', 'src/metal/engine/beams.ts', 'src/metal/world/plan.ts']) assert.ok(l.includes(f), f)
})
test('nothing changed: every room is the same, whatever the line ends', () => assert.deepEqual(with_('scripts/rooms/names.mjs', (t) => (t.includes('\r\n') ? t.replace(/\r\n/g, '\n') : t.replace(/\n/g, '\r\n'))), rooms))
const zip = (id: string) => json((v: { rooms: Record<string, { zip: string }> }) => { v.rooms[id].zip = '0'.repeat(64) })
test('another archive, or another list of lamps: that room alone is packed again', () => {
  assert.deepEqual(with_('scripts/deploy/sources.json', zip('iron')), but('iron'))
  const f = fs.readdirSync(path.join(HERE, 'scripts/rooms/beams')).find((x) => x.startsWith('round-'))!; assert.deepEqual(with_(`scripts/rooms/beams/${f}`, json((v: unknown[]) => { v.pop() })), but('round'))
})
test('a room that shows the outside at its rim is packed again with it', () => {
  const rim = Object.entries(JSON.parse(fs.readFileSync(path.join(HERE, 'scripts/rooms/added.json'), 'utf8')) as Record<string, { rim?: unknown }>).filter(([, v]) => v.rim).map(([k]) => k)
  assert.ok(rim.length); assert.deepEqual(with_('scripts/deploy/sources.json', zip('outside')), but('outside', ...rim))
})
test('a stand moved, a work gone: its room is packed again', () => {
  assert.deepEqual(with_('src/metal/world/drawn.json', json((v: { stands: { id: string; x: number }[] }) => { v.stands.find((s) => s.id === 'round-11')!.x += 0.1 })), but('round'))
  assert.deepEqual(with_('src/metal/world/collection.json', json((v: { slot: string }[]) => { v.splice(v.findIndex((w) => w.slot.startsWith('iron-')), 1) })), but('iron'))
})
test('another packer, other packages, another plan of the walls: every room is packed again', () => {
  assert.deepEqual(with_('scripts/rooms/names.mjs', (t) => `${t}\n// x`), []); assert.deepEqual(with_('package-lock.json', (t) => `${t} `), [])
  assert.deepEqual(with_('src/metal/world/drawn.json', json((v: { profile: unknown[] }) => { v.profile.pop() })), [])
})
test('a storey that opens changes no packed room', () => { assert.deepEqual(with_('src/metal/world/drawn.json', json((v: { finished?: string[] }) => { v.finished = ['x'] })), rooms); assert.equal(codePrint(copy), codePrint(HERE)); assert.equal(readBy(HERE, 'nothing'), undefined) })
test('the change of the light of the flights and the outside reaches these seventeen and no other room, and only from the packer before it to the one after it', () => {
  const [n] = NARROW, f = 'scripts/rooms/pack.mjs', at = path.join(copy, f), now = fs.readFileSync(at, 'utf8'), flights = rooms.filter((r) => n.reaches.test(r)); assert.equal(flights.length, 17)
  const was = now.replace(/ {2}\/\/ the other shapes of a flight[^\n]*\n {2}if \(room\.alone[^\n]*\n/, ''); assert.notEqual(was, now)
  try {
    fs.writeFileSync(at, was); assert.equal(codePrint(copy), n.was); assert.equal(codePrint(HERE), n.now); assert.deepEqual(sameRooms(copy, HERE, rooms), but(...flights)); assert.deepEqual(sameRooms(HERE, copy, rooms), [])
    fs.writeFileSync(at, `${was}\n// x`); assert.deepEqual(sameRooms(copy, HERE, rooms), [])
  } finally { fs.writeFileSync(at, now) }
})
