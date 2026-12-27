import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

test('no look takes its picture between two rooms that come one after the other', () => {
  assert.match(fs.readFileSync('src/metal/engine/engine.ts', 'utf8'), /get settled\(\) \{ return [^}]*this\.house\.idle && this\.house\.entire && this\.works\.idle && this\.whole && !this\.house\.bare\(/)
  for (const f of ['views', 'beside', 'width', 'times', 'home']) { const s = fs.readFileSync(`scripts/look/${f}.mjs`, 'utf8'); assert.match(s, /e\??\.settled/, f); assert.doesNotMatch(s, /house\.idle && e\.works\.idle/, f) }
})
