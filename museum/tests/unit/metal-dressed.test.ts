import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { parted } from '../../src/metal/world/shell'

const outer = Object.entries(JSON.parse(fs.readFileSync('scripts/rooms/added.json', 'utf8')) as Record<string, { outer?: { of: string; wears: string; walls?: { of: string[]; wears: string }; tone?: number[] } }>).flatMap(([id, r]) => (r.outer ? [[id, r.outer] as const] : []))
test("the wall of Bronze is a closed shell from afar and one layer near by: both wear the outside skin, or it hangs there black", () => {
  const b = Object.fromEntries(outer).bronze; assert.equal(b.of, 'wall'); assert.deepEqual(b.walls?.of, ['wall']); assert.equal(b.walls?.wears, b.wears)
})
test('Copper keeps its own colour outside: its tone never holds back red more than blue', () => {
  const [r, , b] = Object.fromEntries(outer).copper.tone!; assert.ok(r > b)
})
test('of a closed shell only the side that looks out is dressed', () => {
  const at = [[5, 4, 0], [5, 6, 0], [4.8, 5, 1], [4, 4, 0], [4, 6, 0], [3.8, 5, 1]], p = { getX: (i: number) => at[i][0], getY: (i: number) => at[i][1], getZ: (i: number) => at[i][2] }
  const hull = { axis: [0, 0] as [number, number], profile: [[4.5, 0], [4.5, 10]] as [number, number][] }, out = (index: number[]) => parted(p, index, hull).open
  const one = out([0, 1, 2]), other = out([0, 2, 1]); assert.equal(one.length + other.length, 3, 'one side of the outer face looks out, the other does not')
  assert.deepEqual([...out([3, 4, 5]), ...out([3, 5, 4])], [], 'the face within the wall is never dressed')
})
