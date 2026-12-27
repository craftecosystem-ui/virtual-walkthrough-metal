import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import zlib from 'node:zlib'
import { Document, NodeIO } from '@gltf-transform/core'
import { ESLint } from 'eslint'
import { Box3, Vector3 } from 'three'
import { poised } from '../../scripts/rooms/stands.mjs'
import { holdOf, isTurn } from '../../src/metal/engine/keys/pose'
import { sees } from '../../scripts/rooms/sees'
import { NAMED, cellsIn, WORDS, namesFrom, namesOf, seenIn, type Beam, type Named } from '../../src/metal/engine/beams'
import { namesOfRoom } from '../../scripts/rooms/names-of'
import { isApart } from '../../scripts/rooms/apart.mjs'

/** The lamps a cell names, each with the bits of its corners, read as the shader reads them. */
const known = ({ who }: Named, c: number) => Array.from({ length: NAMED }, (_, m) => [(who[c * WORDS + Math.floor(m / 3)] >>> (10 * (m % 3))) & 1023, (who[c * WORDS + 8 + (m >> 2)] >>> (8 * (m & 3))) & 255]).filter(([n]) => n !== 1023)

test('no script of the packer uses a name that it does not have', async () => {
  const found = await new ESLint({ overrideConfig: { rules: { 'no-undef': 'error' } } }).lintFiles(['scripts/rooms/*.mjs', 'scripts/deploy/*.mjs', 'scripts/pieces/*.mjs', 'scripts/plan/*.mjs'])
  assert.ok(found.some((f) => f.filePath.endsWith('pack.mjs'))); assert.deepEqual(found.flatMap((f) => f.messages.filter((m) => m.ruleId === 'no-undef' || m.fatal).map((m) => `${path.basename(f.filePath)}:${m.line} ${m.message}`)), [])
})
test('the lamps of a small room are named for its cells, and a lamp behind a wall is not', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'names-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const doc = new Document(), buffer = doc.createBuffer(), wall = doc.createMaterial('wall'), floor = [-4, 0, -4, 4, 0, 4, 4, 0, -4, -4, 0, -4, -4, 0, 4, 4, 0, 4], between = [0, 0, -4, 0, 3, -4, 0, 3, 4, 0, 0, -4, 0, 3, 4, 0, 0, 4]
  const place = doc.createAccessor().setType('VEC3').setArray(Float32Array.from([...floor, ...between])).setBuffer(buffer)
  doc.createScene().addChild(doc.createNode('room').setMesh(doc.createMesh().addPrimitive(doc.createPrimitive().setAttribute('POSITION', place).setMaterial(wall)))); await new NodeIO().write(path.join(dir, 'room.glb'), doc)
  const lamp = (x: number) => ({ at: [x, 2.5, 0], to: [x, 0, 0], power: [50, 50, 50], size: [0.3, 0.3] }) as unknown as Beam, r = await namesOfRoom(dir, [lamp(-2), lamp(2)], { min: [-4, 0, -4], max: [4, 3, 4] }, { wall: {} })
  const open = await namesOfRoom(dir, [lamp(-2), lamp(2)], { min: [-4, 0, -4], max: [4, 3, 4] }, { wall: {} }, { room: 'until:next' }), shut = await namesOfRoom(dir, [lamp(-2), lamp(2)], { min: [-4, 0, -4], max: [4, 3, 4] }, { wall: {} }, { room: 'gate:next' }); assert.equal(open.told.triangles, 0); assert.equal(shut.told.triangles, r.told.triangles); assert.deepEqual(shut.named.who, r.named.who)
  const file = zlib.gunzipSync(r.file), back = namesFrom(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer)
  assert.ok(back); assert.deepEqual(back.cells, r.named.cells); assert.deepEqual(back.who, r.named.who); assert.deepEqual(back.more, r.named.more); assert.ok(seenIn(back)!.some((l) => l.length === 1)); const [X, Y, Z] = back.cells, at = (x: number) => known(back, Math.floor(Z / 2) * X * Y + x).map(([n]) => n)
  assert.equal(at(Math.floor(X / 4))[0], 0); assert.equal(at(Math.floor((X * 3) / 4))[0], 1); const far = Math.floor(Z / 2) * X * Y; assert.ok(known(back, far + 1).every(([n, by]) => n === 0 || by === 0)); assert.ok(seenIn(back)!.length === X * Y * Z)
})
test('no lamp ends at the wall of a cell: at a corner all cells that meet there and face it give it the same share', () => {
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, lamps = Array.from({ length: 160 }, () => ({ at: [rnd() * 6, 1 + rnd() * 2, rnd() * 6], to: [rnd() * 6, 0, rnd() * 6], power: [20 + rnd() * 80, 50, 50], cone: 40 + rnd() * 60, blend: 0.5 })) as unknown as Beam[]
  const sees = (lamp: number, cell: number) => (lamp * 7 + cell * 13) % 5 > 0, named = namesOf(lamps, new Box3(new Vector3(0, 0, 0), new Vector3(6, 3, 6)), sees), [X, Y, Z] = named.cells; let whole = 0, ends = 0
  for (let k = 1; k < Z; k++) for (let j = 1; j < Y; j++) for (let l = 1; l < X; l++) {
    const cells = Array.from({ length: 8 }, (_, q) => ((k - (q & 4 ? 1 : 0)) * Y + j - (q & 2 ? 1 : 0)) * X + l - (q & 1 ? 1 : 0)), round = cells.map((c, q) => new Map(known(named, c).map(([n, by]) => [n, (by >> q) & 1])))
    for (const n of new Set(round.flatMap((m) => [...m.keys()]))) { const all = round.flatMap((m) => m.get(n) ?? []); assert.equal(new Set(all).size, 1, `lamp ${n} at the corner ${l}, ${j}, ${k}: ${all}`); if (all[0]) whole++; else ends++ }
  }
  assert.ok(whole > 100 && ends > 100)
})
test('every room whose bake tells its lamps shows each with a highlight of its own, unless its room.json says no', () => {
  assert.equal(isApart({ beams: [{}] }), true); assert.equal(isApart({ beams: [{}], apart: true }), true); assert.equal(isApart({ beams: [{}], apart: false }), false); assert.equal(isApart({ beams: [] }), false); assert.equal(isApart({}), false); assert.equal(isApart({ apart: true }), false)
  const pack = fs.readFileSync('scripts/rooms/pack.mjs', 'utf8'), rule = pack.indexOf('room.apart = isApart(room)'); assert.ok(rule > pack.indexOf("'added.json'") && rule < pack.indexOf('if (room.apart'))
  const added = JSON.parse(fs.readFileSync('scripts/rooms/added.json', 'utf8')) as Record<string, { apart?: boolean }>; assert.deepEqual(Object.keys(added).filter((k) => added[k].apart !== undefined), [])
})
test('the shadows of the lamps on a skin may lie in a picture that is not square: its height goes with it, and the engine reads it', () => {
  const pack = fs.readFileSync('scripts/rooms/pack.mjs', 'utf8'), house = fs.readFileSync('src/metal/engine/house.ts', 'utf8'); assert.ok(pack.includes('size: m.w, tall: m.h, layers')); assert.ok(house.includes('q.size, q.tall ?? q.size, q.layers'))
})
test('stands without a block are named for one bake only: with a new bake they must be looked at again', () => {
  const added = JSON.parse(fs.readFileSync('scripts/rooms/added.json', 'utf8')) as Record<string, { unbuilt?: { bake: string; stands: string[] } }>, rooms = JSON.parse(fs.readFileSync('scripts/deploy/sources.json', 'utf8')).rooms as Record<string, { bake: string }>
  for (const [id, { unbuilt }] of Object.entries(added)) if (unbuilt) { assert.equal(unbuilt.bake, rooms[id].bake, id); assert.equal(new Set(unbuilt.stands).size, unbuilt.stands.length) }
})

test('a cell knows a lamp whose cone only brushes a corner of it, though neither its middle nor the place nearest to the axis is lit', () => {
  const lamp: Beam = { at: [0.5, 0.2, 0.5], to: [2.5, 0.2, 0.5], power: [10, 10, 10], size: [0.12, 0.12], spread: 90 }, box = new Box3(new Vector3(0, 0, 0), new Vector3(4, 2, 1)), { low, size, cells } = cellsIn(box), [X, Y, Z] = cells
  const y = 1.24, walls = new Float32Array([0, y, 0, 4, y, 0, 4, y, 1, 0, y, 0, 4, y, 1, 0, y, 1]), s = sees(walls, [lamp], low, size, cells); let rim = 0
  for (let c = 0; c < X * Y * Z; c++) {
    const at = [c % X, Math.floor(c / X) % Y, Math.floor(c / X / Y)], from = at.map((v, k) => low.getComponent(k) + (v / cells[k]) * size.getComponent(k)), to = at.map((v, k) => low.getComponent(k) + ((v + 1) / cells[k]) * size.getComponent(k)); if (y < from[1] || y > to[1] || to[2] < 0 || from[2] > 1 || to[0] > 4 || from[0] < 0) continue
    const z = Math.min(Math.max(0.5, from[2]), to[2]), lit = (x: number) => x - 0.5 > Math.hypot(y - 0.2, z - 0.5); if (!lit(to[0])) assert.equal(s.seen(0, c, true), false); else if (lit(to[0] - 0.12)) { assert.equal(s.seen(0, c, true), true); if (!lit(from[0])) rim++ }
  }
  assert.ok(rim > 0)
})
test('the large tunjo is turned to the lamp and leans back, until a bake has it turned itself', () => {
  const { enlarged } = (JSON.parse(fs.readFileSync('scripts/rooms/added.json', 'utf8')) as Record<string, { enlarged: Record<string, { built: number; turn: number; back: number }> }>).thread, stand = (turn: number) => ({ 'thread-14': { turn: 75, large: { file: '29da1ea9', at: [0, 1.4, 0], turn, scale: 7, pose: undefined as number[][] | undefined } } })
  const now = poised(stand(75), enlarged)['thread-14'], up = new Vector3(0, 1, 0).applyMatrix4(holdOf({ pose: now.large.pose })!); assert.equal(now.turn, 75); assert.equal(now.large.turn, 85); assert.ok(isTurn(now.large.pose)); assert.ok(up.distanceTo(new Vector3(0, 1, 0).applyAxisAngle(new Vector3(1, 0, 0), (-5 * Math.PI) / 180)) < 1e-9)
  assert.deepEqual(poised(stand(85), enlarged), stand(85)); assert.deepEqual(poised(stand(75), undefined), stand(75))
})
