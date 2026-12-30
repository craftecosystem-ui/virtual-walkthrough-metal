import assert from 'node:assert/strict'
import { test } from 'node:test'
import { within } from '../../src/metal/ui/aimed'

const stood = { x: 1295, y: 384, r: 44 }
test('a press near every edge of where the button stood counts', () => { for (const [x, y] of [[0, 0], [35, 0], [-35, 0], [0, 35], [0, -35]]) assert.equal(within(stood, stood.x + x, stood.y + y), true) })
test('a press outside it does not, nor one where no button stood', () => { for (const [x, y] of [[45, 0], [35, 35]]) assert.equal(within(stood, stood.x + x, stood.y + y), false); assert.equal(within(null, stood.x, stood.y), false) })
