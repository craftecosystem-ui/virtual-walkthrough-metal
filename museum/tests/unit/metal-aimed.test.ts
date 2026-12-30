import { describe, expect, it } from 'vitest'
import { within } from '../../src/metal/ui/aimed'

describe('a press on the button that moved', () => {
  const stood = { x: 1295, y: 384, r: 44 }
  it('counts near every edge of where it stood', () => { for (const [x, y] of [[0, 0], [35, 0], [-35, 0], [0, 35], [0, -35]]) expect(within(stood, 1295 + x, 384 + y)).toBe(true) })
  it('does not count outside, nor where no button stood', () => { expect(within(stood, 1295 + 45, 384)).toBe(false); expect(within(stood, 1295 + 35, 384 + 35)).toBe(false); expect(within(null, 1295, 384)).toBe(false) })
})
