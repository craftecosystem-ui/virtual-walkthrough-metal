import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

const read = (f: string) => JSON.parse(fs.readFileSync(new URL(`../../src/metal/i18n/labels/${f}.json`, import.meta.url), 'utf8')), facts: Record<string, { size: [string, number][] }> = read('facts')
test('every measure of a label has its words in all three languages', () => {
  for (const l of ['en', 'hi', 'bn']) { const { words } = read(l); assert.deepEqual(Object.entries(facts).flatMap(([id, f]) => (f.size ?? []).filter(([k]) => !words[`size.${k}`]?.includes('{n}')).map(([k]) => `${id}: ${k}`)), [], l) }
})
