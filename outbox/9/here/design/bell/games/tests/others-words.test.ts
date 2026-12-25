import assert from 'node:assert/strict'
import { test } from 'node:test'
import words from '../others.en.json'
test('each of the six designed games has its first line, its end and its way back', () => {
  const back = { pour: 'pour.again', raise: 'raise.cracked', chase: 'chase.torn', thread: 'thread.take', silver: 'silver.shallow', wire: 'wire.snapped' }
  for (const [g, b] of Object.entries(back)) for (const k of [`${g}.how`, `${g}.end`, b]) assert.ok((words as Record<string, string>)[k]?.trim(), k)
  assert.ok(!('pour.nothing' in words))
})
