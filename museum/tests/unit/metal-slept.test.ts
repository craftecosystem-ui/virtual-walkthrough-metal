import assert from 'node:assert/strict'
import { test } from 'node:test'
import { within } from '../../src/metal/engine/again'

const asleep = (ms: number) => { const t = Date.now(); while (Date.now() - t < ms); }

test('a file that was being read while the page stood still is not given up, and one that never ends is', async () => {
  const file = new Promise<string>((ok) => setTimeout(() => setTimeout(() => ok('read'), 30), 60)), got = within(50, file, 'a file'); asleep(700); assert.equal(await got, 'read')
  await assert.rejects(within(50, new Promise(() => {}), 'a file'), /took longer than 0.05 seconds/)
  const never = within(50, new Promise(() => {}), 'a file'); asleep(700); await assert.rejects(never, /took longer/)
})
test('a page that stood still for only a little longer than the wait does not lose a file that is already here', async () => {
  const file = new Promise<string>((ok) => setTimeout(() => setTimeout(() => ok('read'), 30), 400)), got = within(500, file, 'a file'); asleep(800); assert.equal(await got, 'read')
})
