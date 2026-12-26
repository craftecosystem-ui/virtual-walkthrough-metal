/** Every work of the museum can be opened and saved again, and nothing of its record is lost by it. */
import assert from 'node:assert/strict'
import { it } from 'node:test'
import { normalizePiece } from '../../src/metal/content/check'
import { PIECES } from '../../src/metal/world/collection'

it('keeps the whole record of every work', () => {
  const out: string[] = []
  for (const p of PIECES) {
    try {
      const n = normalizePiece({ ...p, kind: 'stone-piece' }) as unknown as Record<string, unknown>
      for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== '' && v !== false && k !== 'kind' && JSON.stringify(n[k]) !== JSON.stringify(typeof v === 'string' ? v.trim() : v)) out.push(`${p.id}: ${k} ${JSON.stringify(v)} -> ${JSON.stringify(n[k])}`)
    } catch (e) { out.push(`${p.id}: ${(e as Error).message}`) }
  }
  assert.deepEqual(out, [])
})
