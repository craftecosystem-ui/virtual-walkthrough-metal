import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { LATEST, openWhenHere, REST } from '../../src/metal/engine/opening'
import { Patience } from '../../src/metal/engine/without'

/** A museum behind the home page, one step a second. `comes`: when the great Bell is here; `stops`: when nothing more of it comes. */
const page = (comes: number, o: { linked?: boolean; stops?: number; gone?: number } = {}) => {
  let t = 0, opened = -1, next: (() => void) | null = null; const told: number[] = [], limit = new Patience(LATEST), stops = o.stops ?? comes, share = () => Math.min(1, Math.min(t, stops) / Math.max(1, Math.min(comes, 600000)))
  openWhenHere({ linked: !!o.linked, here: () => t >= comes, share, ended: (k) => limit.ended(true, 'bell', k, Math.min(t, stops), t), alive: () => t < (o.gone ?? Infinity), tell: (p) => told.push(p), open: () => { assert.equal(opened, -1, 'it opens once'); opened = t }, next: (f) => { next = f } })
  while (next && t < 400000) { const f: () => void = next; next = null; t += 1000; f() } return { opened, told }
}
test('the home page opens in the very step in which the great Bell is here, and its bar moves until then', () => {
  const q = page(9000); assert.equal(q.opened, 9000); assert.ok(q.told.length > 5 && q.told.every((p, i) => p >= REST && p < 1 && (i === 0 || p >= q.told[i - 1]))); assert.ok(q.told[q.told.length - 1] > q.told[0]); assert.equal(page(0).opened, 0, 'at once when it is here')
})
test('who comes by a link to a place waits for no film', () => { const q = page(60000, { linked: true }); assert.equal(q.opened, 0); assert.equal(q.told.length, 0) })
test('nobody waits longer than twenty seconds for it, whether more of it comes or nothing', () => {
  for (const stops of [5000, 1e9]) { const q = page(1e9, { stops }); assert.ok(q.opened > LATEST - 1000 && q.opened <= LATEST + 1000, `${q.opened}`) }
})
test('the door that opens without the great Bell leads to no film, by neither button', () => {
  const s = readFileSync(new URL('../../src/metal/ui/session.ts', import.meta.url), 'utf8'), of = (name: string) => s.slice(s.indexOf(`export function ${name}(`)).split('\n}')[0]
  assert.match(of('enter'), /!e\.house\.airHere\) return cut\(\(\) => \{ walk\(\); goRoom\('link'\) \}\)/); assert.match(of('playFilm').split('\n')[0], /phase === 'ready' && !e\.house\.airHere\) return enter\(\{ arrival: false \}\).*cut\(/)
})
test('a museum that was left opens nothing', () => { assert.equal(page(9000, { gone: 4000 }).opened, -1) })
test('the page asks for its next picture as a browser allows it: not as a member of something else, which ends in "Illegal invocation"', () => {
  const s = readFileSync(new URL('../../src/metal/ui/session.ts', import.meta.url), 'utf8'), l = s.split('\n').find((q) => q.includes('openWhenHere({'))!, next = /next: (.*?) \}\)/.exec(l)![1]
  const was = globalThis.requestAnimationFrame; let asked = 0; globalThis.requestAnimationFrame = function (this: unknown) { if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation'); asked++; return 1 } as typeof was
  try { const o = { next: new Function(`return (${next})`)() as (f: () => void) => void }; o.next(() => {}); assert.equal(asked, 1) } finally { globalThis.requestAnimationFrame = was }
})
