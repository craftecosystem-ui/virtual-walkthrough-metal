import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

test('a panel opens over an open work and leads back to it: a tap beside closes the panel first, then the work', () => {
  const out = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', 'tests/unit/panel/over.mjs'], { encoding: 'utf8', timeout: 120000, env: { ...process.env, NODE_OPTIONS: '' } })) as Record<string, unknown>
  assert.deepEqual(Object.keys(out), ['menu', 'passport', 'works', 'book'])
  // gives way to a work that opens; stays over it; back to the work; the tap that folded the row does nothing more; the next closes the work
  for (const [sheet, steps] of Object.entries(out)) assert.deepEqual(steps, [[null, 'a'], [sheet, 'a'], [null, 'a'], [null, 'a'], [null, null]], sheet)
  assert.match(readFileSync('src/metal/ui/StoneApp.tsx', 'utf8'), /\{inside && !page\.station && <Drawers /)
  assert.match(readFileSync('src/metal/ui/Hud.tsx', 'utf8'), /'dialog\[open\], \.ui-drawer, /, 'Escape closes the panel before it folds the row')
})
