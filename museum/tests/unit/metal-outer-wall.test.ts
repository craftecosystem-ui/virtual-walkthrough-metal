import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { layersOf } from '../../src/metal/world/shell'
import { type Bell, faces, seenThrough } from './metal-outer-wall'

interface Room extends Partial<Bell> { glb: string; mid?: string; far?: string }
const index = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, Room>; skins: Record<string, { twoSided?: boolean; cut?: number }> }
const both = Object.keys(index.skins ?? {}).filter((k) => index.skins[k].twoSided ?? !!index.skins[k].cut)
/** In square metres, for one skin from one side: the edges of plates and cloths that lie over one another stay below it, a recess or a dome does not. */
const MOST = 0.7
/** The boss in the middle of the Gold Bell's top, in the skin of its loose grains, which no outer face may be made for: it lies in a hollow under the hanger, two metres wide, and only a bird would see it. */
const ONLY_FROM_ABOVE: Record<string, string[]> = { gold: ['grains'] }

const wall = (y: number, r: number, turn: number, half: number): number[] => { const at = (t: number, up: number) => [Math.cos(t) * r, up, Math.sin(t) * r], a = at(turn, y), b = at(turn + half, y), c = at(turn + half, y + 1), d = at(turn, y + 1); return [...a, ...b, ...c, ...a, ...c, ...d] }
test('a skin that the outer wall does not name is found, and a named one is whole', () => {
  const at: number[] = [], skin: number[] = []; for (let y = 3; y < 9; y++) for (let k = 0; k < 24; k++) { const w = wall(y, 9, (k * Math.PI) / 12, Math.PI / 12); at.push(...w); const n = y === 5 && k < 3 ? 1 : 0; skin.push(n, n) }
  const f = { at: Float32Array.from(at), skin: Uint16Array.from(skin), names: ['plain', 'recess'] }, hull: Bell['hull'] = { axis: [0, 0], profile: [[9, 0], [9, 12]] }
  const one = seenThrough(f, { hull, outer: { of: 'shell', walls: { of: ['plain'] } } }); assert.deepEqual([...one.keys()], ['recess']); assert.ok(one.get('recess')!.most > 4, `${one.get('recess')!.most}`)
  assert.equal(seenThrough(f, { hull, outer: { of: 'shell', walls: { of: ['plain', 'recess'] } } }).size, 0)
})

const packed = Object.entries(index.rooms).filter(([, r]) => r.outer && 'of' in r.outer && r.hull && existsSync(path.join('public', r.glb)))
test('no bell is open to the eye where its wall is closed: every skin of the wall has a face outside', { skip: packed.length ? false : 'not checked: the packed files are not here' }, async () => {
  const wrong: string[] = []
  for (const [id, r] of packed) for (const f of new Set([r.glb, r.mid, r.far].filter((x): x is string => !!x)))
    for (const [skin, { most, from, at }] of seenThrough(await faces(path.join('public', f)), r as Bell, { both, layers: layersOf(id) })) if (most > MOST && !(from[1] >= 55 && ONLY_FROM_ABOVE[id]?.includes(skin))) wrong.push(`${id} ${path.basename(f)}: ${most.toFixed(1)} m2 of “${skin}” near ${at} are open, seen from ${from[0]} degrees round and ${from[1]} up; name the skin in outer.walls.of of scripts/rooms/added.json`)
  assert.deepEqual(wrong, [])
})
