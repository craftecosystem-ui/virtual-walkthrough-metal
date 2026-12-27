import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
// @ts-expect-error a plain script
import { between, dates, DOC, rows, table } from '../../scripts/deploy/table.mjs'

test('docs/ROOMS.md names the archives and the sums that the next packing takes', { skip: !fs.existsSync(DOC) && 'only the folder museum is here' }, () => {
  const was = between(fs.readFileSync(DOC, 'utf8'))[1], known = dates(was), now = table(rows(), (zip: string) => known.get(zip) ?? 'not told')
  assert.deepEqual(was.split('\n'), now.split('\n'), 'node scripts/deploy/table.mjs write'); assert.ok(!/not told|not in the release/.test(was))
})
test('on GitHub the site is tested together with that document', { skip: !process.env.GITHUB_ACTIONS || process.env.GITHUB_WORKFLOW !== 'site' }, () => assert.ok(fs.existsSync(DOC)))
