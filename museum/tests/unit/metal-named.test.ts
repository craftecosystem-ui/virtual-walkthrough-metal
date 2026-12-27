import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

test('the floor of the Crown gleams only of the lamps that are named at a place, on Low as well', () => {
  const s = fs.readFileSync('src/metal/engine/metal.ts', 'utf8'), h = fs.readFileSync('src/metal/engine/house.ts', 'utf8'), added = JSON.parse(fs.readFileSync('scripts/rooms/added.json', 'utf8'))
  assert.equal(added.crown.polished.named, true); assert.ok(added.crown.polished.skins.includes('floor'))
  assert.match(s, /#ifndef NAMED\s+if\(s3>1e-4\)[^\n]+\n#endif/); assert.match(s, /#ifndef NAMED\s+vec3 h=\(vP-uNearLow\)[^\n]+\n#endif/); assert.match(h, /s\.info\.polished\?\.named/)
  const open = [...s.matchAll(/^#(if\w*|endif)/gm)].reduce((n, m) => n + (m[1] === 'endif' ? -1 : 1), 0); assert.equal(open, 0)
})
