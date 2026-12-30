/** What goes to the store beside the rooms and works, packed for the way, and that nothing else can be done there (scripts/deploy/near.mjs). */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { askew, here, refused, TYPES, unlike } from '../../scripts/deploy/near.mjs'
import { Homes } from '../../src/metal/engine/direct'

const r = here(), h = new Homes({ files: 'https://s/metal/files', works: 'https://s/metal/works/0123456789ab', near: 'https://s/metal/near/x' })
const at = 's3://b/metal/near/0123456789ab', once = '--no-overwrite'

test('what the museum asks for there is what is sent, file for file', () => {
  assert.ok(r.glbs.length > 100 && r.files.size > 40); assert.match(r.name, /^[0-9a-f]{12}$/)
  for (const f of r.glbs) assert.equal(h.first(`/${f}`)?.url, `https://s/metal/near/x/${f}`)
  for (const f of r.files.keys()) { assert.ok(f.split('.').at(-1)! in TYPES, f); if (f !== 'market/table.bin') assert.equal(h.first(`/${f}`)?.url, `https://s/metal/near/x/${f}`) }
  for (const k of ['world', 'film', 'sound']) for (const e of fs.readdirSync(`public/${k}`, { recursive: true, withFileTypes: true })) if (e.isFile()) { const u = `/${`${e.parentPath}/${e.name}`.replaceAll('\\', '/').slice(7)}`; assert.equal(h.first(u) !== null, r.files.has(u.slice(1)), u) }
  assert.ok(r.files.has('market/table.bin')); assert.match(fs.readFileSync('src/metal/engine/stall.ts', 'utf8'), /bytes\(new URL\('\.\.\/market\/table\.bin'/)
})
test('nothing but a copy of new files into the folder of a release is let through', () => {
  assert.equal(refused(['cp', 'x', at, '--recursive', once]), ''); assert.equal(refused(['cp', 'x', `${at}/complete.json`, once]), '')
  for (const a of [['rm', at], ['mv', 'x', at, once], ['sync', 'x', at, '--delete'], ['cp', 's3://b/x', at, once], ['cp', 'x', at], ['cp', 'x', at, once, '--acl', 'public-read'], ['cp', 'x', 's3://b/near/0123456789ab', once], ['cp', 'x', 's3://b/stone/near/0123456789ab', once], ['cp', 'x', 's3://b/metal/files/rooms', once], ['cp', 'x', 's3://b/metal/works/0123456789ab', once], ['cp', 'x', 's3://b/metal/near', once], ['cp', 'x', `${at}/../../../clay`, once], ['cp', 'x', `${at}/rooms`, once]]) assert.notEqual(refused(a), '', a.join(' '))
})
test('a release that is closed must hold what this checkout has', () => {
  const told: Record<string, { sha: string }> = Object.fromEntries([...r.sums, ...r.glbs.map((f): [string, string] => [f, f.split('.').at(-2)!])].map(([f, sha]) => [f, { sha }])); assert.deepEqual(unlike(told, r), [])
  const [f] = r.sums.keys(), g = r.glbs[0]; assert.deepEqual(unlike({ ...told, [f]: { sha: 'x' } }, r), [f]); assert.deepEqual(unlike({ ...told, [g]: { sha: 'x' } }, r), [g]); assert.deepEqual(unlike({ ...told, more: { sha: 'x' } }, r), ['more']); const less = { ...told }; delete less[g]; assert.deepEqual(unlike(less, r), [g])
})
test('a file that a browser may not read, does not know or does not keep is found out', () => {
  const head = (o: Record<string, string>, status = 200) => new Response(null, { status, headers: { 'content-type': 'model/gltf-binary', 'content-encoding': 'br', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=31536000, immutable', ...o } })
  assert.deepEqual(askew('a.glb', head({}), true), []); assert.equal(askew('a.glb', head({}), false).length, 1); assert.equal(askew('a.glb', head({ 'content-type': 'text/html' }), true).length, 1); assert.equal(askew('a.glb', head({ 'access-control-allow-origin': 'x' }), true).length, 1); assert.equal(askew('a.glb', head({ 'cache-control': 'no-store' }), true).length, 1); assert.equal(askew('a.glb', head({}, 403), true).length, 1)
})
