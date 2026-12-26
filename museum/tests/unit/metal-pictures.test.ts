/** Every room has a seal of its own, and every picture the pages name is there. */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { it } from 'node:test'
import { SEALS } from '../../src/metal/ui/passport'
import { MOTIF } from '../../src/metal/ui/seals'
import { NAMES } from '../../src/metal/world/base'
import { EVERY_STATION } from '../../src/metal/world/plan'

it('has a seal for every room and every station, and none left from another museum', () => {
  assert.deepEqual(Object.keys(MOTIF).sort(), [...Object.keys(NAMES), ...EVERY_STATION.map((s) => s.id)].sort())
  for (const s of SEALS) assert.ok(MOTIF[s.id], s.id)
  for (const [id, m] of Object.entries(MOTIF)) assert.doesNotMatch(`${m!.f}${m!.s}`, /NaN|undefined|Infinity/, id)
})
it('names no picture, letter or sound that is not there', () => {
  const read = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? read(path.join(dir, e.name)) : /\.(tsx?|css)$/.test(e.name) ? [path.join(dir, e.name)] : []))
  const gone = new Set<string>()
  for (const f of [...read('app'), ...read('src')]) for (const [, p] of fs.readFileSync(f, 'utf8').matchAll(/['"`(](\/(?:brand|map|film|fonts|helpers|sound|basis)\/[\w./-]+\.\w+)['"`)]/g)) if (!fs.existsSync(`public${p}`)) gone.add(`${p} in ${f}`)
  assert.deepEqual([...gone], [])
})
