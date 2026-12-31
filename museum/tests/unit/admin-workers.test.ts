/** The admin's two kinds of worker, for tiles and for scans, are started by the same file of the build (src/admin/pipeline/ownWorkers.ts). */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { ownAddress } from '../../src/admin/pipeline/ownWorkers'

const START = 'https://museum.example.org/_next/static/chunks/turbopack-worker-1.js', kind = (...files: string[]) => `${START}#params=${encodeURIComponent(JSON.stringify([files, '', '/_next/']))}`
const before = (a: string | URL) => String(a).split('#')[0]

test('each kind of worker has an address of its own before the “#”, always the same one, and is told the same', () => {
  const tiles = kind('/a.js', '/b.js'), scan = kind('/c.js', '/b.js'); assert.equal(before(tiles), before(scan), 'as the build makes them')
  assert.notEqual(before(ownAddress(tiles)), before(ownAddress(scan))); assert.equal(ownAddress(tiles), ownAddress(new URL(tiles))); assert.equal(String(ownAddress(tiles)).split('#')[1], tiles.split('#')[1])
  const deployed = tiles.replace('.js#', '.js?dpl=1#'); assert.match(String(ownAddress(deployed)), /\.js\?dpl=1&w=\w+#params=/)
})
test('any other worker keeps its address', () => { for (const a of ['/helpers/skin.js', 'blob:https://museum.example.org/1-2', START]) assert.equal(ownAddress(a), a) })
test('whatever starts a worker of the build in the admin asks for that first', () => {
  const l = (fs.readdirSync('src/admin', { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => [f, fs.readFileSync(`src/admin/${f}`, 'utf8')]).filter(([, t]) => /new Worker\(new URL\(/.test(t))
  assert.ok(l.length >= 2); for (const [f, t] of l) assert.match(t, /^import '\.\/ownWorkers'$/m, f)
})
