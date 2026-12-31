import assert from 'node:assert/strict'
import { test } from 'node:test'
import vm from 'node:vm'
import { unasked } from '../../scripts/look/unasked.mjs'

type Heard = (what: string, more: string) => void
type Win = { __museum?: unknown; lose: (connected: boolean) => void }
/** A page as far as the watch needs one: each document has a window of its own, with a prototype and one listener. */
const page = () => {
  let heard: Heard = () => {}, before = ''; const on: Record<string, (e: Error) => void> = {}, said: string[] = [], seen = { wrong: 0 }
  const p = { exposeFunction: async (_: string, f: Heard) => { heard = f }, evaluateOnNewDocument: async (f: () => void) => { before = String(f) }, on: (k: string, f: (e: Error) => void) => { on[k] = f }, goto: async (_: string) => {}, reload: async () => {} }
  const document = (): Win => vm.runInNewContext(`class Window {}; const window = new Window(); let hear; window.__begun = begun; const addEventListener = (_, f) => { hear = f }; (${before})(); window.lose = (c) => hear({ target: { isConnected: c }, statusMessage: '' }); window`, { begun: (a: string, b: string) => heard(a, b), performance: { now: () => 1000 } })
  return { p, on, said, seen, document, watch: () => unasked(p as never, 'market', () => { seen.wrong++ }, (s) => said.push(s)) }
}
const museum = { store: { getState: () => ({ tier: 'medium' }) } }

test('one museum to an opened page is right, also when a look opens several pages', async () => {
  const t = page(); await t.watch(); await t.p.goto('a'); const w = t.document(); assert.equal(w.__museum, undefined); w.__museum = museum; assert.equal(w.__museum, museum); assert.equal('__museum' in w, true)
  await t.p.goto('b'); t.document().__museum = museum; await t.p.reload(); t.document().__museum = museum; assert.equal(t.seen.wrong, 0); assert.deepEqual(t.said, [])
})
test('a second museum is wrong: in the same page, put over the first, and after the page loaded itself anew', async () => {
  const t = page(); await t.watch(); await t.p.goto('a'); const w = t.document(); w.__museum = museum
  delete w.__museum; assert.equal(w.__museum, undefined); w.__museum = museum; assert.equal(t.seen.wrong, 1)
  w.__museum = museum; assert.equal(t.seen.wrong, 2); t.document().__museum = museum; assert.equal(t.seen.wrong, 3); assert.match(t.said[2], /WRONG market: the museum began again unasked: quality medium/)
})
test('lost graphics and a broken tab are wrong; a canvas that was already taken away does not count', async () => {
  const t = page(); await t.watch(); await t.p.goto('a'); const w = t.document(); w.__museum = museum; w.lose(false); assert.equal(t.seen.wrong, 0)
  w.lose(true); assert.equal(t.seen.wrong, 1); t.on.error(new Error('Page crashed!')); assert.equal(t.seen.wrong, 2); assert.match(t.said.join('\n'), /the graphics were lost[\s\S]*the tab broke/)
})
test('every look that walks through the museum listens', async () => {
  const fs = await import('node:fs'); for (const f of fs.readdirSync('scripts/look').filter((n) => n.endsWith('.mjs'))) {
    const s = fs.readFileSync(`scripts/look/${f}`, 'utf8'); if (!/newPage\(/.test(s) || !/\/gallery\?/.test(s) || !/__museum/.test(s)) continue
    assert.match(s, /await unasked\(/, `${f} would not notice a museum that begins again by itself`)
  }
})
test('an error of the page makes every look red: none only writes it down', async () => {
  const fs = await import('node:fs'); let heard = 0
  for (const f of fs.readdirSync('scripts/look').filter((n) => n.endsWith('.mjs'))) {
    const s = fs.readFileSync(`scripts/look/${f}`, 'utf8'); for (const [, does] of s.matchAll(/\.on\('pageerror', \(\w+\) => (.{40})/g)) { heard++
      assert.match(does, /^(\{ )?(process\.exitCode = 1|bad = true|(bad|wrong)\+\+|faults\.push\(|errors\.(add|push)\(|red\(|(must|say)\(false|say\()/, `${f}: ${does}`)
      if (/^say\((?!false)/.test(does)) assert.match(s, /say = \(\w+\) => \{ wrong\+\+/, `${f}: what it says is counted`)
      assert.match(s, /process\.exitCode = |process\.exit\((?:bad|wrong)/, `${f}: what is counted reaches the end`) }
  }
  assert.ok(heard >= 30, `${heard} listeners read`); assert.match(fs.readFileSync('scripts/look/time.mjs', 'utf8'), /return wrong \? 1 : slow/, 'the verdict on the times does not wipe it out')
})
