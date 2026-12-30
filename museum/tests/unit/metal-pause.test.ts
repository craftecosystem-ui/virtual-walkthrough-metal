import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { Pause, PAUSE } from '../../src/metal/engine/pause'

/** `own`: ms the engine needs for a picture; `card`: ms the card goes on with it, before which no new picture is asked for. Gives when each picture began and when it was wholly done. */
function under(own: number, card: number, long: number): [number, number][] {
  const b = new Pause(), l: [number, number][] = []; let t = 0; while (t < long) { if (b.due(t)) { const from = t; t += own; b.drew(t); t += card; l.push([from, t]) } else t += 16 } return l
}
test('under the cover a slow machine rests a whole second after each picture, however long that took', () => {
  for (const [own, card] of [[20, 5], [3000, 0], [200, 4000], [2500, 2500]] as const) { const l = under(own, card, 40000); assert.ok(l.length > 2); assert.equal(l[0][0], 0); for (let i = 1; i < l.length; i++) { const rest = l[i][0] - l[i - 1][1]; assert.ok(rest >= PAUSE && rest < PAUSE + 40, `${own} ${card}: ${rest}`) } }
})
test('when the cover falls anew the first picture comes at once', () => { const b = new Pause(); assert.ok(b.due(0)); b.drew(900); b.up(); assert.ok(!b.due(1500)); b.up(); assert.ok(b.due(5000)) })
test('the engine tells the end of each picture under the cover, and of no other', () => {
  const s = fs.readFileSync('src/metal/engine/engine.ts', 'utf8'), draw = s.indexOf('else draw(c, null)'), told = s.indexOf('if (under) this.rest.drew(performance.now())'); assert.ok(draw > 0 && told > draw); assert.equal(s.split('this.rest.drew(').length, 2); assert.ok(s.includes('if (!under) this.rest.up(); const next = this.shown.next(') && s.includes('this.across, under, under && this.rest.due(t0)); if (next !== \'draw\') {'))
})
