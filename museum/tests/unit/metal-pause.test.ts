import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { Door, LONG, Pause, PAUSE, Spare } from '../../src/metal/engine/pause'

/** `own`: ms the engine needs for a picture; `card`: ms the card goes on with it, before which no new picture is asked for. Gives when each picture began and when it was wholly done. */
function under(own: number, card: number, long: number): [number, number][] {
  const b = new Pause(), l: [number, number][] = []; let t = 0; while (t < long) { if (b.due(t)) { const from = t; t += own; b.drew(t); t += card; l.push([from, t]) } else t += 16 } return l
}
test('under the cover a machine rests a whole second after each picture, and a slow one four times as long as the picture took, at most twenty seconds', () => {
  for (const [own, card] of [[20, 5], [3000, 0], [200, 4000], [2500, 2500]] as const) { const l = under(own, card, 90000), pause = Math.max(PAUSE, Math.min(20000, 4 * (own + card))); assert.ok(l.length > 2); assert.equal(l[0][0], 0); for (let i = 1; i < l.length; i++) { const rest = l[i][0] - l[i - 1][1]; assert.ok(rest >= pause - 64 && rest < pause + 100, `${own} ${card}: ${rest}`) } }
})
test('when the cover falls anew the first picture comes at once', () => { const b = new Pause(); assert.ok(b.due(0)); b.drew(900); b.up(); assert.ok(!b.due(1500)); b.up(); assert.ok(b.due(6000)) })
test('the engine tells the end of each picture under the cover, and of no other', () => {
  const s = fs.readFileSync('src/metal/engine/engine.ts', 'utf8'), draw = s.indexOf('else draw(c, null)'), told = s.indexOf('if (under) this.rest.drew(performance.now())'); assert.ok(draw > 0 && told > draw); assert.equal(s.split('this.rest.drew(').length, 2); assert.ok(s.includes('if (!under) this.rest.up(); const next = this.shown.next(') && s.includes('this.across, under, under && this.rest.due(t0)); if (next !== \'draw\') {'))
})
test('a wait in which nothing was drawn for the eye is no slow picture: after it the museum goes on at once, and a truly slow picture after it still makes it pause', () => {
  const s = new Spare(); s.drew(0); assert.equal(s.holds(12000, true), true, 'so it was: the wait counted as a picture'); const b = new Spare(); b.drew(0); b.up(); b.up(); assert.equal(b.holds(12000, true), false)
  b.drew(12000); assert.equal(b.holds(12016, true), false, 'a quick one after it'); b.drew(12016); assert.equal(b.holds(12016 + 4 * LONG, true), true, 'a slow one'); assert.equal(b.holds(12016 + 4 * LONG + 2 * LONG - 1, true), true); assert.equal(b.holds(12016 + 4 * LONG + 2 * LONG, true), false)
  const half = new Spare(); half.drew(0); assert.equal(half.holds(900, true), true); half.up(); assert.equal(half.holds(901, true), false, 'in the middle of a pause too')
})
test('the engine says so under the cover and in a hold, in a film, while it is paused and when the page comes back from the background', () => {
  const s = fs.readFileSync('src/metal/engine/engine.ts', 'utf8'); assert.ok(s.includes('this.spare.drew(now) } else if (step === undefined) this.spare.up()')); assert.match(s, /if \(this\.paused && step === undefined\) \{[^}]*this\.spare\.up\(\); return \}/)
  assert.ok(s.includes('private away = () => this.spare.up()')); for (const k of ['add', 'remove']) assert.ok(s.includes(`document.${k}EventListener('visibilitychange', this.away)`), k)
})
test('behind the opening page a quick card goes on drawing, and a slow one draws one picture at a time and rests four times as long', () => {
  const run = (card: number, long: number) => { let t = 0, end = 0, at = -1, n = 0; const d = new Door({ mark: () => { at = end }, get busy() { return t < at } }); for (; t < long; t += 16) if (end - t <= 2 * card /* a browser asks for no more pictures than that ahead */ && !d.holds(t)) { n++; end = Math.max(end, t) + card; d.drew(t) } return n }
  assert.ok(run(12, 10000) >= 620, 'all sixty a second'); assert.ok(run(30, 3000) > 100, 'one that is always a little behind is no slow one'); const n = run(3000, 90000); assert.ok(n >= 3 && n < 60, `${n} pictures`)
  let t = 0, busy = false; const d = new Door({ mark: () => { busy = true }, get busy() { return busy } }); d.drew(0); t = 5000; assert.equal(d.holds(t), true); busy = false; assert.equal(d.holds(6000), true, 'it rests'); assert.equal(d.holds(6000 + 19000), true); assert.equal(d.holds(26001), false); d.drew(26001); busy = false; assert.equal(d.holds(32000), true); d.up(); assert.equal(d.holds(32001), false, 'whoever goes in sees every picture')
  const s = fs.readFileSync('src/metal/engine/engine.ts', 'utf8'); assert.ok(s.includes("s.phase === 'ready' && this.seenOnce") && s.includes('if (!door) this.door.up(); else if (this.door.holds(t0))') && s.includes('if (door) this.door.drew(t0)'))
})
