import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { counted } from '../../app/number'
import { NATURE, PIECES } from '../../src/metal/world/collection'

test('the works made by people and the natural pieces are counted apart, and together they are all', () => {
  const all = counted(PIECES); assert.equal(all.works + all.nature, PIECES.length); assert.equal(all.nature, NATURE.length); assert.deepEqual(counted([{ id: NATURE[0]! }, { id: 'any' }]), { works: 1, nature: 1 })
})
test('whatever its label calls made by nature is in the list, and nothing else', () => {
  assert.deepEqual(PIECES.filter((p) => /nature made (this|these)|was not made by anybody|nobody made this|as nature made it/i.test(`${p.title}. ${p.text}`)).map((p) => p.id).sort(), [...NATURE].sort())
})
test('no page types the number of works, and none counts by itself', () => {
  for (const f of ['app/page.tsx', 'app/guide/page.tsx']) { const s = fs.readFileSync(f, 'utf8'); assert.match(s, /counted\(/, f); assert.doesNotMatch(s, /n: works\.length|works: pieces\.length|num\(works\.length\)/, f) }
  const words = ['src/site.ts', 'src/metal/i18n/en.ts', 'app/landing/words.ts', ...fs.readdirSync('app/landing/home').map((n) => `app/landing/home/${n}`)]; for (const f of words) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /\b[0-9]{3} (scanned )?(works|scans|pieces)/, f)
})
